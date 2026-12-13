import { eq } from "drizzle-orm";
import { db } from "@/db";
import { monuments } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { can } from "@/lib/perms";
import { isQrFormat, qrFile } from "@/lib/qr";

export const dynamic = "force-dynamic";

/** Printable QR code of one memorial: /admin/monuments/{id}/qr?format=png|svg|pdf */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  if (!can(user.role, "records.write")) return new Response("Forbidden", { status: 403 });
  const format = new URL(req.url).searchParams.get("format") ?? "png";
  if (!isQrFormat(format)) return new Response("format must be png, svg or pdf", { status: 400 });
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });
  const [mo] = await db.select().from(monuments).where(eq(monuments.id, id)).limit(1);
  if (!mo) return new Response("Not found", { status: 404 });
  const { body, contentType } = await qrFile(format, mo);
  const payload = typeof body === "string" ? body : new Uint8Array(body);
  return new Response(payload, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="athar-qr-${mo.slug}.${format}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
