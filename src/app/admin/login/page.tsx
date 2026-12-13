import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { ActionForm, Field, Submit } from "@/components/admin/ActionForm";
import { loginAction } from "../actions/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "تسجيل الدخول" };

export default async function LoginPage() {
  if (await currentUser()) redirect("/admin");
  return (
    <main className="a-login">
      <div className="a-login-card">
        <p className="a-brand" style={{ paddingInline: 0, fontSize: "2.4rem" }}>أثر</p>
        <h1 className="a-h1">فضاء الإدارة</h1>
        <p className="a-sub mb-4">الدخول خاص بأعوان مؤسسة فداء المخوَّل لهم.</p>
        <div className="a-card">
          <ActionForm action={loginAction} className="grid gap-3">
            <Field name="email" label="البريد الإلكتروني" type="email" required ltr autoComplete="username" />
            <Field name="password" label="كلمة السرّ" type="password" required ltr autoComplete="current-password" />
            <Submit>دخول</Submit>
          </ActionForm>
        </div>
        <p className="a-hint mt-3">تُسجَّل كل محاولات الدخول في سجل التدقيق. يُوقف الدخول مؤقتاً عند تسجيل 5 محاولات فاشلة للحساب أو 20 محاولة من نفس المصدر خلال 15 دقيقة.</p>
        <p className="mt-3"><Link className="a-link" href="/">العودة إلى الموقع</Link></p>
      </div>
    </main>
  );
}
