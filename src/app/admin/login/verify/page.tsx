import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { challengeInfo } from "@/lib/auth";
import { authenticator } from "@/lib/mfa";
import { ActionForm, Field, Submit } from "@/components/admin/ActionForm";
import { verifyAction } from "../../actions/auth";

export const dynamic = "force-dynamic";

export default async function VerifyPage() {
  const pending = await challengeInfo();
  if (!pending) redirect("/admin/login");
  const { email, setup } = pending;
  const qr = setup && await QRCode.toDataURL(authenticator(email, setup.secret).toString(), { width: 220 });
  return (
    <main className="a-login">
      <div className="a-login-card">
        <h1 className="a-h1">التحقّق بخطوتين</h1>
        <p className="a-sub mb-4">أكمل التحقّق خلال خمس دقائق.</p>
        <div className="a-card grid gap-3">
          {setup && qr && <>
            <p>امسح الرمز بتطبيق المصادقة أو أدخل المفتاح يدوياً.</p>
            <Image unoptimized className="mx-auto" src={qr} alt="رمز إعداد المصادقة" width={220} height={220} />
            <code dir="ltr" className="break-all">{setup.secret}</code>
            <p>احفظ رموز الاسترداد في مكان آمن قبل المتابعة. لن تظهر مجدداً بعد التفعيل، وكل رمز صالح لمرّة واحدة.</p>
            <div dir="ltr" className="flex flex-wrap gap-2 text-sm">
              {setup.codes.map(code => <code key={code}>{code}</code>)}
            </div>
          </>}
          <ActionForm action={verifyAction} className="grid gap-3">
            <Field name="code" label={setup ? "رمز التطبيق من ستة أرقام" : "رمز التطبيق أو رمز استرداد"} required ltr autoComplete="one-time-code" />
            <Submit>تأكيد الدخول</Submit>
          </ActionForm>
          <Link className="a-link" href="/admin/login">العودة لتسجيل الدخول</Link>
        </div>
      </div>
    </main>
  );
}
