import { requireUser } from "@/lib/auth";
import { familyFetch } from "@/lib/family-api";
import { can } from "@/lib/perms";
import { ActionForm, Field, Submit } from "@/components/admin/ActionForm";
import { PageHead } from "@/components/admin/ui";
import { cancelAccount, handCode, linkMartyr, resendCode } from "./actions";
import { FamilyImportClient } from "./import-client";

export const dynamic = "force-dynamic";
export const metadata = { title: "حسابات العائلات" };

type Account = {
  id: string; displayName: string; status: string; memorialPublicId: string | null; expiresAt: string | null; family: string | null;
  activated: boolean; hasEmail: boolean; phoneEnd: string | null; deliveries: { channel: string; status: string }[];
};
const CHANNEL: Record<string, string> = { sms: "رسالة قصيرة", email: "بريد" };
const DELIVERY: Record<string, string> = { queued: "في الانتظار", sent: "أُرسلت", failed: "فشل الإرسال", expired: "انتهت الصلاحية" };

export default async function FamilyAccounts() {
  const user = await requireUser("family.accounts");
  const res = await familyFetch("/internal/founders");
  const accounts: Account[] = res.ok ? (await res.json()).data : [];
  const now = new Date();
  return <>
    <PageHead title="حسابات العائلات" sub="أصحاب هذه الحسابات وحدهم يستطيعون إنشاء عائلة في تطبيق أثر، ثم دعوة أقاربهم برمز العائلة." />
    <section className="a-card" aria-labelledby="imp-h">
      <h2 id="imp-h" className="a-h2 mb-2">استيراد ملف</h2>
      <p className="a-sub mb-3">الأعمدة: الاسم الكامل، رقم الهاتف، البريد الإلكتروني، اسم الشهيد. يتلقّى كل شخص رمز تفعيل، ولا تُرسَل أيّ كلمة سرّ.</p>
      <FamilyImportClient />
    </section>
    <section aria-labelledby="acc-h" className="mt-8 grid gap-3">
      <h2 id="acc-h" className="a-h2">الحسابات</h2>
      {!res.ok && <p role="alert" className="a-alert a-alert-err">تعذّر الاتصال بخدمة العائلات.</p>}
      {res.ok && !accounts.length && <p className="a-mute">لا توجد حسابات بعد.</p>}
      {accounts.map((a) => {
        const closed = a.status === "revoked" || a.status === "suspended";
        const expired = !a.activated && (!a.expiresAt || new Date(a.expiresAt) < now);
        return <article key={a.id} className="a-card">
          <h3><strong>{a.displayName}</strong>{" "}
            {closed ? <span className="a-badge a-badge-err">موقوف</span>
              : a.activated ? <span className="a-badge a-badge-ok">مفعَّل</span>
              : expired ? <span className="a-badge a-badge-err">انتهى الرمز</span>
              : <span className="a-badge a-badge-warn">في انتظار التفعيل</span>}
          </h3>
          <p className="a-sub">
            {a.phoneEnd ? <>هاتف ينتهي بـ <bdi dir="ltr">{a.phoneEnd}</bdi></> : "بلا هاتف"} · {a.hasEmail ? "له بريد" : "بلا بريد"} ·{" "}
            {a.memorialPublicId ? <>الشهيد <bdi dir="ltr" className="a-mono">{a.memorialPublicId}</bdi></> : "لم يُربط بشهيد"} ·{" "}
            {a.family ? `العائلة: ${a.family}` : "لم ينشئ عائلة بعد"}
          </p>
          {a.deliveries.length > 0 && <p className="a-hint">{a.deliveries.map((d) => `${CHANNEL[d.channel] ?? d.channel}: ${DELIVERY[d.status] ?? d.status}`).join(" · ")}</p>}
          {!closed && (!a.activated || !a.family) && <details className="a-details mt-2">
            <summary>إجراءات</summary>
            <div className="mt-3 grid gap-4">
              {!a.family && <ActionForm action={linkMartyr} className="grid gap-2">
                <input type="hidden" name="memberId" value={a.id} />
                <Field name="martyr" label="معرّف ملف الشهيد" defaultValue={a.memorialPublicId} required ltr maxLength={32} />
                <Submit className="a-btn">ربط بالشهيد</Submit>
              </ActionForm>}
              {!a.activated && <>
                <ActionForm action={resendCode}>
                  <input type="hidden" name="memberId" value={a.id} />
                  <Submit className="a-btn">إرسال رمز جديد</Submit>
                </ActionForm>
                {can(user.role, "users.manage") && <ActionForm action={handCode} className="grid gap-2">
                  <input type="hidden" name="memberId" value={a.id} />
                  <label><input type="checkbox" name="identityChecked" value="yes" required /> تحقّقت من هوية صاحب الحساب، وهو حاضر أمامي.</label>
                  <Submit className="a-btn">عرض رمز لتسليمه مباشرة</Submit>
                </ActionForm>}
                <ActionForm action={cancelAccount} className="grid gap-2">
                  <input type="hidden" name="memberId" value={a.id} />
                  <label><input type="checkbox" required /> أؤكّد إلغاء هذا الحساب.</label>
                  <Submit className="a-btn a-btn-danger">إلغاء الحساب</Submit>
                </ActionForm>
              </>}
            </div>
          </details>}
        </article>;
      })}
    </section>
  </>;
}
