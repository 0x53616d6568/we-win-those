import JSZip from "jszip";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { monuments } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { can } from "@/lib/perms";
import { isQrFormat, qrFile, qrTarget } from "@/lib/qr";

export const dynamic = "force-dynamic";

/** One ZIP with the QR code of every published memorial: /admin/monuments/qr-all?format=png|svg|pdf */
export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!can(user.role, "records.write")) return new Response("Forbidden", { status: 403 });
  const format = new URL(req.url).searchParams.get("format") ?? "png";
  if (!isQrFormat(format)) return new Response("format must be png, svg or pdf", { status: 400 });

  const rows = await db.select().from(monuments).where(eq(monuments.status, "published")).orderBy(asc(monuments.slug));
  const zip = new JSZip();
  const index = ["slug,name_ar,name_fr,qr_code,url"];
  for (const mo of rows) {
    const { body } = await qrFile(format, mo);
    zip.file(`${mo.slug}.${format}`, body);
    index.push([mo.slug, mo.nameAr, mo.nameFr, mo.qrCode, qrTarget(mo.qrCode)].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","));
  }
  zip.file("index.csv", "﻿" + index.join("\r\n") + "\r\n");
  const out = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
  await logAudit({ actor: user, action: "monument.qr_export", entity: "monument", summary: `تحميل رموز QR دفعة واحدة (${format.toUpperCase()}): ${rows.length} نصباً`, details: { format, count: rows.length } });
  return new Response(new Uint8Array(out), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="athar-qr-${format}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
