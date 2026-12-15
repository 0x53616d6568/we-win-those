import { requireUser } from "@/lib/auth";
import { familyFetch } from "@/lib/family-api";
import { reviewFamily } from "./actions";
import { RecoveryForm } from "./recovery-form";

type Review = { id: string; displayName: string; phone: string | null; reference: string; relationship: string;
  note: string; memorialPublicId: string | null; status: string };

const messages: Record<string, string> = {
  saved: "تم حفظ القرار.", invalid: "تحقّق من البيانات.", memorial: "أدخل معرّف ملف منشور.", error: "تعذّر حفظ القرار.",
};

export default async function FamilyReviews({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireUser("users.manage");
  const { status } = await searchParams;
  const response = await familyFetch("/internal/reviews", { staff: true });
  const reviews: Review[] = response.ok ? (await response.json()).data : [];
  const shared = await familyFetch("/internal/memories", { staff: true });
  const memories: { id: string; displayName: string; body: string; media?: string }[] =
    shared.ok ? (await shared.json()).data : [];
  return <>
    <h1 className="a-h1">طلبات العائلات</h1>
    {status && messages[status] && <p role="status">{messages[status]}</p>}
    {!response.ok && <p>تعذّر الاتصال بخدمة العائلات.</p>}
    {response.ok && !reviews.length && <p>لا توجد طلبات.</p>}
    {reviews.map(row => <section className="a-card mb-4" key={row.id}>
      <h2>{row.displayName}</h2>
      <p dir="ltr">{row.reference} · {row.phone}</p>
      <p>{row.relationship} · {row.status}</p>
      {row.note && <p className="whitespace-pre-wrap">{row.note}</p>}
      <form action={reviewFamily} className="grid gap-3">
        <input name="requestId" type="hidden" value={row.id}/>
        <label>معرّف ملف الشهيد <input className="a-input" name="memorialPublicId" defaultValue={row.memorialPublicId ?? ""} maxLength={32} dir="ltr"/></label>
        <label>رسالة للعائلة <textarea className="a-input" name="note" maxLength={500}/></label>
        <div className="flex flex-wrap gap-2">
          {row.status === "approved" ? <button className="a-btn" name="status" value="revoked">إلغاء العضوية</button> : <>
            <button className="a-btn a-btn-primary" name="status" value="approved">تأكيد القرابة</button>
            <button className="a-btn" name="status" value="needs_information">طلب توضيح</button>
            <button className="a-btn" name="status" value="rejected">رفض الطلب</button>
          </>}
        </div>
      </form>
      {row.status === "approved" && <RecoveryForm requestId={row.id}/>}
    </section>)}
    <h2 className="a-h1 mt-8">ذكريات شاركتها العائلات مع المؤسسة</h2>
    {!shared.ok && <p>تعذّر جلب الذكريات المشتركة.</p>}
    {shared.ok && !memories.length && <p>لا توجد ذكريات مشتركة.</p>}
    {memories.map(memory => <article className="a-card mb-4" key={memory.id}>
      <h3>{memory.displayName}</h3>
      {memory.body && <p className="whitespace-pre-wrap">{memory.body}</p>}
      {memory.media === "image/webp" && <img className="max-h-72" src={`/admin/family/media/${memory.id}`} alt="صورة شاركتها العائلة"/>}
      {memory.media === "audio/mpeg" && <audio controls preload="none" src={`/admin/family/media/${memory.id}`}/>}
      {memory.media === "video/mp4" && <video controls playsInline preload="none" className="max-h-96 w-full" src={`/admin/family/media/${memory.id}`}/>}
    </article>)}
  </>;
}
