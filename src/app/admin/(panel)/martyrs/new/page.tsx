import { asc } from "drizzle-orm";
import { db } from "@/db";
import { regions } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { MartyrForm } from "@/components/admin/MartyrForm";
import { PageHead } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "ملف جديد" };

export default async function NewMartyrPage() {
  await requireUser("records.write");
  const regionRows = await db.select().from(regions).orderBy(asc(regions.nameAr));
  return (
    <>
      <PageHead title="ملف توثيقي جديد" sub="يُسنَد للملف معرّف دائم (ATH-…) عند الإنشاء، وهو أساس الرابط الدائم ورمز الاستشهاد به." />
      <MartyrForm regions={regionRows} />
    </>
  );
}
