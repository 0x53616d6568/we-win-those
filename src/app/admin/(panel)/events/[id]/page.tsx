import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { events, regions } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { EventForm } from "@/components/admin/EventForm";
import { DemoBadge, PageHead } from "@/components/admin/ui";
import { deleteEvent } from "../../../actions/system";

export const dynamic = "force-dynamic";
export const metadata = { title: "تعديل حدث" };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser("records.write");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [e] = await db.select().from(events).where(eq(events.id, id)).limit(1);
  if (!e) notFound();
  const regionRows = await db.select().from(regions).orderBy(asc(regions.nameAr));
  return (
    <>
      <PageHead title="تعديل حدث" sub={<><span className="a-mono">{e.date}</span> <DemoBadge show={e.isDemo} /></>} />
      <div className="a-card"><EventForm event={e} regions={regionRows} /></div>
      <section className="a-card mt-6" aria-labelledby="del-h">
        <h2 id="del-h" className="a-h2 mb-2">حذف الحدث</h2>
        <form action={deleteEvent} className="a-actions">
          <input type="hidden" name="id" value={e.id} />
          <label className="flex items-center gap-2"><input type="checkbox" name="sure" required /> أؤكّد حذف هذا الحدث من الخط الزمني</label>
          <button className="a-btn a-btn-danger" type="submit">حذف</button>
        </form>
      </section>
    </>
  );
}
