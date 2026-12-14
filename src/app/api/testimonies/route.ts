import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { encryptContact, testimonyContext } from "@/lib/contact-crypto";
import { db } from "@/db";
import { martyrs, testimonies } from "@/db/schema";
import { hashIp, randomCode } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate";
import { logAudit } from "@/lib/audit";
import { notifyFamily, notifyStaff } from "@/lib/notify";
import { saveUpload, UploadError, type UploadKind } from "@/lib/uploads";
import { KINDS, RELATIONS, SCOPES, cleanBody, cleanLine, limits, needsBody } from "@/lib/testimony-rules";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const Fields = z.object({
  martyrId: z.string().trim().max(32).regex(/^[A-Za-z0-9-]*$/).default(""),
  martyrNameHint: z.string().max(limits.hint.max).default(""),
  kind: z.enum(KINDS),
  title: z.string().max(limits.title.max).default(""),
  body: z.string().max(limits.body.max).default(""),
  authorName: z.string().max(limits.authorName.max),
  relation: z.enum(RELATIONS),
  contact: z.string().max(limits.contact.max),
  consent: z.literal("yes"),
  scope: z.enum(SCOPES),
  locale: z.enum(["ar", "fr", "en"]).default("ar"),
  recorded: z.string().max(1).default(""),
  website: z.string().max(200).default(""),
});

const RELATION_AR: Record<z.infer<typeof Fields>["relation"], string> = {
  mother: "الأم", father: "الأب", sibling: "الأخ أو الأخت", spouse: "الزوج أو الزوجة",
  child: "الابن أو الابنة", relative: "قريب", friend: "صديق", other: "صلة أخرى",
};

const ALLOW: Record<z.infer<typeof Fields>["kind"], UploadKind[]> = {
  text: [], photo: ["image"], audio: ["audio"], video: ["video"], document: ["pdf", "image"],
};

const fail = (code: string, status = 400) => NextResponse.json({ ok: false, error: code }, { status });

/** A browser form post from our own pages always carries an Origin equal to the host it was served from. */
function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").split(",")[0].trim();
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Family testimony submission (multipart). Stored as "proposed": nothing is public before staff review. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail("origin", 403);

  const ip = (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "local").trim();
  const ipHash = hashIp(ip);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("invalid");
  }
  // Each field has one value, including consent and publication scope.
  const raw: Record<string, string> = Object.create(null);
  const seen = new Set<string>();
  for (const [key, value] of form.entries()) {
    if (seen.has(key)) return fail("invalid");
    seen.add(key);
    if (typeof value === "string") raw[key] = value;
    else if (key !== "file") return fail("invalid");
  }
  const parsed = Fields.safeParse(raw);
  if (!parsed.success) return fail("invalid");
  const f = parsed.data;
  if (f.website.trim() !== "") return NextResponse.json({ ok: true, trackingCode: randomCode(10) }); // honeypot

  const title = cleanLine("title", f.title);
  const body = cleanBody(f.body);
  const hint = cleanLine("hint", f.martyrNameHint);
  const authorName = cleanLine("authorName", f.authorName);
  const contact = cleanLine("contact", f.contact);
  if (authorName.length < limits.authorName.min || contact.length < limits.contact.min) return fail("invalid");
  if (needsBody(f.kind) && body.length < limits.body.min) return fail("invalid");

  const file = form.get("file");
  const hasFile = file instanceof File && file.size > 0;
  if (f.kind === "text" ? file !== null : !hasFile) return fail("invalid");

  let martyrId: number | null = null;
  if (f.martyrId) {
    const [m] = await db
      .select({ id: martyrs.id })
      .from(martyrs)
      .where(and(eq(martyrs.publicId, f.martyrId), eq(martyrs.status, "published")))
      .limit(1);
    if (!m) return fail("invalid");
    martyrId = m.id;
  } else if (hint.length < limits.hint.min) {
    return fail("invalid");
  }

  if (!(await rateLimit(`testimony:${ipHash}`, 5, 86_400))) return fail("rate", 429);

  let filePath = "", fileMime = "";
  if (f.kind !== "text" && hasFile) {
    try {
      const saved = await saveUpload(file as File, { allow: ALLOW[f.kind], prefix: "t", expectAudio: f.kind === "audio" });
      filePath = saved.path;
      fileMime = saved.mime;
    } catch (e) {
      if (e instanceof UploadError) return fail(e.code, e.code === "scanner_unavailable" ? 503 : e.code === "too_large" ? 413 : 400);
      console.error("[testimony upload]", e);
      return fail("server", 500);
    }
  }

  const trackingCode = randomCode(10);
  const [row] = await db
    .insert(testimonies)
    .values({
      mailLocale: f.locale, trackingCode, martyrId, martyrNameHint: hint, authorName, relation: RELATION_AR[f.relation],
      contact: encryptContact(contact, testimonyContext(trackingCode)),
      kind: f.kind, title, body, filePath, fileMime,
      videoStatus: f.kind === "video" ? "queued" : "none",
      consentScope: f.scope, consentAt: new Date(), consentVersion: "v1", status: "proposed",
    })
    .returning({ id: testimonies.id });

  await logAudit({
    action: "testimony.submitted", entity: "testimony", entityId: row.id, ipHash,
    summary: `شهادة جديدة مقترحة (${f.kind})`,
    details: { kind: f.kind, scope: f.scope, consentVersion: "v1", martyr: f.martyrId || null, hasFile: !!filePath },
  });
  await notifyStaff("reviewer", "testimony.new", "شهادة جديدة في انتظار المراجعة", "/admin/testimonies");
  await notifyFamily(contact, f.locale, "received", trackingCode);
  return NextResponse.json({ ok: true, trackingCode }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
