import { requireUser } from "@/lib/auth";
import { familyTemplate } from "@/lib/family-import";

export async function GET() {
  await requireUser("family.accounts");
  return new Response(new Uint8Array(await familyTemplate()), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": 'attachment; filename="athar-families.xlsx"',
    "Cache-Control": "private, no-store",
  } });
}
