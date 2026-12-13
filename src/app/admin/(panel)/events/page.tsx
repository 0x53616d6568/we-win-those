import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { events, regions } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { EventForm } from "@/components/admin/EventForm";
import { DemoBadge, PageHead, one } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "الخط الزمني" };

export default async function EventsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser("records.write");
  const sp = await searchParams;
  const [rows, regionRows] = await Promise.all([
    db.select({ e: events, regionAr: regions.nameAr }).from(events).leftJoin(regions, eq(regions.id, events.regionId)).orderBy(asc(events.date), asc(events.id)),
    db.select().from(regions).orderBy(asc(regions.nameAr)),
  ]);
  return (
    <>
      <PageHead title="الخط الزمني لأحداث الثورة" sub="المحطّات التي تظهر في الخط الزمني التفاعلي وتُربط بالجهات. صياغة محايدة وموثّقة، دون أسماء أشخاص." />
      {one(sp.saved) && <p role="status" className="a-alert a-alert-ok mb-3">تمّت إضافة الحدث.</p>}
      {one(sp.deleted) && <p role="status" className="a-alert a-alert-ok mb-3">تمّ حذف الحدث.</p>}
      <div className="a-table-wrap">
        <table className="a-table">
          <caption className="sr-only">أحداث الخط الزمني</caption>
          <thead><tr><th scope="col">التاريخ</th><th scope="col">العنوان</th><th scope="col">الجهة</th><th scope="col"><span className="sr-only">إجراءات</span></th></tr></thead>
          <tbody>
            {rows.map(({ e, regionAr }) => (
              <tr key={e.id}>
                <td className="a-mono">{e.date}</td>
                <td>{e.titleAr} <DemoBadge show={e.isDemo} /><div className="a-mute a-ltr text-xs">{e.titleFr}</div></td>
                <td>{regionAr ?? "وطني"}</td>
                <td><Link className="a-btn a-btn-sm" href={`/admin/events/${e.id}`}>تعديل</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="a-empty">لا توجد أحداث بعد.</p>}
      </div>
      <section className="a-card mt-6" aria-labelledby="new-h">
        <h2 id="new-h" className="a-h2 mb-3">إضافة حدث</h2>
        <EventForm regions={regionRows} />
      </section>
    </>
  );
}
