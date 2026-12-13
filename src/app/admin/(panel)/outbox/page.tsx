import { desc, eq, sql } from "drizzle-orm";
import { decryptContact, notificationContext } from "@/lib/contact-crypto";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { PageHead, Pager, fmtDateTime, one } from "@/components/admin/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "الإشعارات المرسلة" };

const STATUS: Record<string, string> = {
  gmail_queued: "في انتظار Gmail", accepted: "قبله خادم Gmail",
  stored: "محفوظ فقط", queued: "في الانتظار", captured: "وصل إلى Mailpit", failed: "فشل الإرسال",
};
const PAGE = 40;
const KIND: Record<string, string> = {
  "testimony.received": "استلام شهادة", "testimony.in_review": "قيد المراجعة", "testimony.published": "نشر", "testimony.rejected": "رفض",
  "consent.withdrawn": "سحب موافقة",
};

/** Read-only journal of the messages recorded for families (notifications with an empty role). */
export default async function OutboxPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser("review");
  const page = Math.max(1, Number(one((await searchParams).page)) || 1);
  const [rows, [{ total }]] = await Promise.all([
    db.select().from(notifications).where(eq(notifications.role, "")).orderBy(desc(notifications.createdAt)).limit(PAGE).offset((page - 1) * PAGE),
    db.select({ total: sql<number>`count(*)::int` }).from(notifications).where(eq(notifications.role, "")),
  ]);
  return (
    <>
      <PageHead title="الإشعارات المرسلة للعائلات" sub="كل إشعار (استلام، نشر، رفض) يُسجَّل هنا حتى لا يضيع أيّ منها. للاطّلاع فقط." />
      <p className="a-alert a-alert-info mb-3">رسائل Mailpit محلية فقط. قبول Gmail للرسالة لا يضمن وصولها إلى صندوق الوارد. تُحفظ أرقام الهاتف دون إرسال.</p>
      <div className="a-table-wrap">
        <table className="a-table">
          <caption className="sr-only">الإشعارات المسجَّلة للعائلات</caption>
          <thead><tr><th scope="col">التاريخ</th><th scope="col">النوع</th><th scope="col">المرسل إليه</th><th scope="col">نص الإشعار</th><th scope="col">حالة البريد</th></tr></thead>
          <tbody>
            {rows.map((n) => (
              <tr key={n.id}>
                <td>{fmtDateTime(n.createdAt)}</td>
                <td><span className="a-badge a-badge-mute">{KIND[n.kind] ?? n.kind}</span></td>
                <td className="a-ltr">{decryptContact(n.recipient, notificationContext(n.link, n.kind))}</td>
                <td style={{ maxWidth: "32rem", overflowWrap: "anywhere" }}>{n.message}</td>
                <td>{STATUS[n.mailStatus]} ({n.mailAttempts})</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="a-empty">لا توجد إشعارات مسجَّلة بعد.</p>}
      </div>
      <Pager page={page} pages={Math.max(1, Math.ceil(total / PAGE))} total={total} hrefFor={(p) => `/admin/outbox?page=${p}`} />
    </>
  );
}
