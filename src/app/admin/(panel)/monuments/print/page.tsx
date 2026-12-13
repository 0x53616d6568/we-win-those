import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { monuments } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { qrSvg, qrTarget } from "@/lib/qr";
import { PageHead } from "@/components/admin/ui";
import { PrintButton } from "@/components/admin/PrintButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "لوحات QR للطباعة" };

/** HTML print sheet: the browser shapes Arabic correctly, so these plaques carry the Arabic name. */
export default async function PrintPlaquesPage() {
  await requireUser("records.write");
  const rows = await db.select().from(monuments).where(eq(monuments.status, "published")).orderBy(asc(monuments.nameAr));
  const plaques = await Promise.all(rows.map(async (mo) => ({ mo, svg: await qrSvg(mo.qrCode) })));
  return (
    <>
      <PageHead title="لوحات QR للطباعة" sub={`${rows.length} لوحة للنصب المنشورة. اطبع على ورق A4 (لوحتان في السطر) ثم غلّفها بالبلاستيك قبل تثبيتها قرب النصب.`}>
        <PrintButton />
        <Link className="a-btn" href="/admin/monuments">رجوع</Link>
      </PageHead>
      <div className="a-plaques">
        {plaques.map(({ mo, svg }) => (
          <article className="a-plaque" key={mo.id}>
            <div role="img" aria-label={`رمز QR للنصب ${mo.nameAr}`} dangerouslySetInnerHTML={{ __html: svg }} />
            <h2>{mo.nameAr}</h2>
            {mo.nameFr && <p className="a-ltr" style={{ textAlign: "center" }}>{mo.nameFr}</p>}
            <p className="a-plaque-brand">أثر</p>
            <p>امسح الرمز لقراءة قصة النصب وأسماء شهدائه</p>
            <p className="a-ltr" style={{ textAlign: "center", fontSize: "0.7rem" }}>{qrTarget(mo.qrCode)}</p>
          </article>
        ))}
      </div>
      {!rows.length && <p className="a-empty">لا يوجد نصب منشور.</p>}
    </>
  );
}
