"use client";
import { useActionState } from "react";
import { issueFamilyRecovery } from "./actions";

export function RecoveryForm({ requestId }: { requestId: string }) {
  const [state, action, pending] = useActionState(issueFamilyRecovery.bind(null, requestId), {});
  return <details className="mt-4 space-y-2">
    <summary>مساعدة في استرجاع الحساب</summary>
    <form action={action} className="grid gap-2">
      <label><input type="checkbox" name="identityChecked" value="yes" required/> تحقّقت من هوية صاحب الحساب وفق إجراءات المؤسسة.</label>
      <button className="a-btn" disabled={pending}>إصدار رمز استرجاع</button>
    </form>
    {state.error && <p role="alert">تعذّر إصدار الرمز.</p>}
    {state.code && <div role="status">
      <p>سلّم الرمز لصاحب الحساب فقط. يصلح مرة واحدة خلال عشرين دقيقة.</p>
      <code dir="ltr" className="break-all">{state.code}</code>
    </div>}
  </details>;
}
