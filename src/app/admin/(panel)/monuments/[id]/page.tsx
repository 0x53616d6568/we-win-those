import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { monumentMartyrs, monuments, regions } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { qrSvg, qrTarget } from "@/lib/qr";
import { ActionForm, ConfirmField } from "@/components/admin/ActionForm";
import { MonumentForm } from "@/components/admin/MonumentForm";
import { DemoBadge, PageHead, RecordStatus, one } from "@/components/admin/ui";
import { deleteMonument, setMonumentStatus } from "../../../actions/monuments";
import { pickerOptions } from "../_options";

export const dynamic = "force-dynamic";
export const metadata = { title: "تعديل نصب" };

export default async function EditMonumentPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireUser("records.write");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [mo] = await db.select().from(monuments).where(eq(monuments.id, id)).limit(1);
  if (!mo) notFound();
  const [regionRows, options, links, svg] = await Promise.all([
    db.select().from(regions).orderBy(asc(regions.nameAr)),
    pickerOptions(),
    db.select({ martyrId: monumentMartyrs.martyrId }).from(monumentMartyrs).where(eq(monumentMartyrs.monumentId, id)),
    qrSvg(mo.qrCode),
  ]);
  const saved = one((await searchParams).saved);
  return (
    <>
      <PageHead title={mo.nameAr} sub={<><span className="a-mono">{mo.slug}</span> · <RecordStatus status={mo.status} /> <DemoBadge show={mo.isDemo} /></>}>
        {mo.status === "published" && <a className="a-btn" href={`/ar/monuments/${mo.slug}`} target="_blank" rel="noopener noreferrer">عرض الصفحة العمومية ↗</a>}
        <form action={setMonumentStatus}>
          <input type="hidden" name="id" value={mo.id} />
          <input type="hidden" name="status" value={mo.status === "published" ? "draft" : "published"} />
          <button type="submit" className={mo.status === "published" ? "a-btn" : "a-btn a-btn-ok"}>{mo.status === "published" ? "سحب النشر" : "نشر النصب"}</button>
        </form>
      </PageHead>
      {saved && <p role="status" className="a-alert a-alert-ok mb-3">تمّ إنشاء النصب ورمز QR الخاص به.</p>}

      <section className="a-card mb-4" aria-labelledby="qr-h">
        <h2 id="qr-h" className="a-h2">رمز QR للطباعة</h2>
        <div className="mt-2 flex flex-wrap items-center gap-5">
          {/* SVG produced server-side by the qrcode library from our own URL */}
          <div className="w-36 rounded-lg border border-[var(--a-line)] bg-white p-1" role="img" aria-label={`رمز QR للنصب ${mo.nameAr}`} dangerouslySetInnerHTML={{ __html: svg }} />
          <div className="grid gap-2">
            <p>يقود إلى: <span className="a-mono">{qrTarget(mo.qrCode)}</span></p>
            <p className="a-hint">الرمز ثابت: اللوحة المطبوعة تبقى صالحة حتى لو تغيّر اسم النصب أو نصّه.{mo.status !== "published" && " الصفحة لا تفتح للعموم إلا بعد النشر."}</p>
            <div className="a-actions">
              <a className="a-btn" href={`/admin/monuments/${mo.id}/qr?format=png`} download>PNG (1200 px)</a>
              <a className="a-btn" href={`/admin/monuments/${mo.id}/qr?format=svg`} download>SVG</a>
              <a className="a-btn" href={`/admin/monuments/${mo.id}/qr?format=pdf`} download>PDF (لوحة A5)</a>
            </div>
          </div>
        </div>
      </section>

      <MonumentForm monument={mo} regions={regionRows} options={options} linked={links.map((l) => l.martyrId)} />

      <section className="a-card mt-6" aria-labelledby="del-h">
        <h2 id="del-h" className="a-h2">حذف النصب</h2>
        <p className="a-sub mb-3">الحذف نهائي، ويُعطِّل رمز QR المطبوع. إن كان الهدف إخفاء الصفحة مؤقتاً، استعمل «سحب النشر».</p>
        <ActionForm action={deleteMonument}>
          <input type="hidden" name="id" value={mo.id} />
          <ConfirmField expected={mo.slug} />
        </ActionForm>
      </section>
    </>
  );
}
