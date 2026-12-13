import { asc } from "drizzle-orm";
import { db } from "@/db";
import { regions } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { MonumentForm } from "@/components/admin/MonumentForm";
import { PageHead } from "@/components/admin/ui";
import { pickerOptions } from "../_options";

export const dynamic = "force-dynamic";
export const metadata = { title: "نصب جديد" };

export default async function NewMonumentPage() {
  await requireUser("records.write");
  const [regionRows, options] = await Promise.all([db.select().from(regions).orderBy(asc(regions.nameAr)), pickerOptions()]);
  return (
    <>
      <PageHead title="نصب تذكاري جديد" sub="يُولَّد رمز QR خاص بالنصب عند الإنشاء ولا يتغيّر بعد ذلك." />
      <MonumentForm regions={regionRows} options={options} linked={[]} />
    </>
  );
}
