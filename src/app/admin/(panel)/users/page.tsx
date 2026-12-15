import { asc } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ROLE_LABEL, ROLE_PERMS, type Perm, type Role } from "@/lib/perms";
import { ActionForm, Field, Submit } from "@/components/admin/ActionForm";
import { PageHead, fmtDateTime } from "@/components/admin/ui";
import { createUser, resetUserPassword, updateUser } from "../../actions/system";

export const dynamic = "force-dynamic";
export const metadata = { title: "المستخدمون والصلاحيات" };

const ROLES: Role[] = ["admin", "editor", "reviewer"];
const PERM_LABEL: Record<Perm, string> = {
  "records.write": "تحرير ملفات الشهداء والنصب والخط الزمني",
  review: "مراجعة الشهادات ورسائل الشموع",
  "users.manage": "إدارة المستخدمين والصلاحيات",
  "audit.read": "الاطّلاع على سجل التدقيق",
  import: "استيراد المعطيات وحذف البيانات التجريبية",
  "family.accounts": "رفع قوائم العائلات وإدارة حسابات مؤسسيها",
  "stats.read": "الاطّلاع على الإحصائيات الداخلية",
};
const roleOptions = ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }));
const PW_HINT = "12 حرفاً على الأقل، من ثلاثة أصناف (حروف صغيرة، كبيرة، أرقام، رموز).";

export default async function UsersPage() {
  const me = await requireUser("users.manage");
  const rows = await db.select().from(users).orderBy(asc(users.id));
  return (
    <>
      <PageHead title="المستخدمون والصلاحيات" sub="كل حساب شخصي ومسؤول عن عملياته: لا حسابات مشتركة. كل تغيير هنا يُقيَّد في سجل التدقيق." />
      <div className="a-table-wrap">
        <table className="a-table">
          <caption className="sr-only">حسابات فضاء الإدارة</caption>
          <thead><tr><th scope="col">الحساب</th><th scope="col">آخر دخول</th><th scope="col">الدور والحالة</th><th scope="col">كلمة السرّ</th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td>
                  <strong>{u.name}</strong> {u.id === me.id && <span className="a-badge a-badge-demo">أنت</span>}
                  {!u.active && <span className="a-badge a-badge-err ms-1">معطَّل</span>}
                  <div className="a-mono a-mute">{u.email}</div>
                </td>
                <td>{fmtDateTime(u.lastLoginAt)}</td>
                <td>
                  <ActionForm action={updateUser} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="id" value={u.id} />
                    <Field name="role" label="الدور" options={roleOptions} defaultValue={u.role} />
                    <Field name="active" label="الحالة" options={[{ value: "1", label: "نشط" }, { value: "0", label: "معطَّل" }]} defaultValue={u.active ? "1" : "0"} />
                    <Submit className="a-btn a-btn-sm">حفظ</Submit>
                  </ActionForm>
                </td>
                <td>
                  <details className="a-details">
                    <summary>إعادة تعيين كلمة السرّ</summary>
                    <ActionForm action={resetUserPassword} className="mt-2 grid max-w-xs gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <Field name="password" label="كلمة السرّ الجديدة" type="password" ltr required autoComplete="new-password" minLength={12} hint={PW_HINT} />
                      <Submit className="a-btn a-btn-sm">تعيين وإغلاق الجلسات</Submit>
                    </ActionForm>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="a-card mt-6" aria-labelledby="new-h">
        <h2 id="new-h" className="a-h2 mb-3">حساب جديد</h2>
        <ActionForm action={createUser}>
          <div className="a-form-grid">
            <Field name="name" label="الاسم واللقب" required maxLength={120} />
            <Field name="email" label="البريد الإلكتروني" type="email" ltr required autoComplete="off" />
            <Field name="role" label="الدور" options={roleOptions} defaultValue="reviewer" />
            <Field name="password" label="كلمة السرّ الأولى" type="password" ltr required autoComplete="new-password" minLength={12} hint={PW_HINT} />
          </div>
          <div className="mt-3"><Submit>إنشاء الحساب</Submit></div>
        </ActionForm>
      </section>

      <section className="a-card mt-6" aria-labelledby="mx-h">
        <h2 id="mx-h" className="a-h2 mb-1">مصفوفة الصلاحيات</h2>
        <p className="a-hint mb-3">للاطّلاع فقط: الصلاحيات معرَّفة في الشيفرة (src/lib/perms.ts) ويُتحقَّق منها في الخادم عند كل صفحة وكل عملية.</p>
        <div className="a-table-wrap">
          <table className="a-table">
            <caption className="sr-only">الصلاحيات حسب الدور</caption>
            <thead><tr><th scope="col">الصلاحية</th>{ROLES.map((r) => <th scope="col" key={r}>{ROLE_LABEL[r]}</th>)}</tr></thead>
            <tbody>
              {(Object.keys(PERM_LABEL) as Perm[]).map((p) => (
                <tr key={p}>
                  <th scope="row" style={{ textAlign: "start", fontWeight: 400 }}>{PERM_LABEL[p]} <span className="a-mono a-mute">{p}</span></th>
                  {ROLES.map((r) => <td key={r}>{ROLE_PERMS[r].includes(p) ? <span className="a-badge a-badge-ok">نعم</span> : <span className="a-mute">لا</span>}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
