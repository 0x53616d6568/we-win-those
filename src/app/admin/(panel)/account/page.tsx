import { requireUser } from "@/lib/auth";
import { ROLE_LABEL, ROLE_PERMS, type Role } from "@/lib/perms";
import { ActionForm, Field, Submit } from "@/components/admin/ActionForm";
import { PageHead, fmtDateTime } from "@/components/admin/ui";
import { changeOwnPassword } from "../../actions/system";

export const dynamic = "force-dynamic";
export const metadata = { title: "حسابي" };

export default async function AccountPage() {
  const user = await requireUser();
  const role = user.role as Role;
  return (
    <>
      <PageHead title="حسابي" />
      <section className="a-card">
        <dl className="a-dl">
          <dt>الاسم</dt><dd>{user.name}</dd>
          <dt>البريد الإلكتروني</dt><dd className="a-mono">{user.email}</dd>
          <dt>الدور</dt><dd>{ROLE_LABEL[role] ?? user.role} <span className="a-mono a-mute">{(ROLE_PERMS[role] ?? []).join(" · ")}</span></dd>
          <dt>آخر دخول</dt><dd>{fmtDateTime(user.lastLoginAt)}</dd>
        </dl>
      </section>
      <section className="a-card" aria-labelledby="pw-h">
        <h2 id="pw-h" className="a-h2 mb-1">تغيير كلمة السرّ</h2>
        <p className="a-hint mb-3">بعد التغيير تُغلق كل جلساتك وتعود إلى صفحة الدخول.</p>
        <ActionForm action={changeOwnPassword} className="grid max-w-md gap-3">
          <Field name="currentPassword" label="كلمة السرّ الحالية" type="password" ltr required autoComplete="current-password" />
          <Field name="newPassword" label="كلمة السرّ الجديدة" type="password" ltr required autoComplete="new-password" minLength={12} hint="12 حرفاً على الأقل، من ثلاثة أصناف (حروف صغيرة، كبيرة، أرقام، رموز)." />
          <Field name="newPasswordAgain" label="تأكيد كلمة السرّ الجديدة" type="password" ltr required autoComplete="new-password" minLength={12} />
          <div><Submit>تغيير كلمة السرّ</Submit></div>
        </ActionForm>
      </section>
    </>
  );
}
