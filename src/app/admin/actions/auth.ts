"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { login, logout } from "@/lib/auth";
import type { FormState } from "@/components/admin/form-state";

const schema = z.object({ email: z.string().trim().email().max(200), password: z.string().min(1).max(200) });

export async function loginAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const parsed = schema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  const email = typeof fd.get("email") === "string" ? String(fd.get("email")) : "";
  // one generic message whether the account exists or not
  const generic: FormState = { error: "البريد الإلكتروني أو كلمة السرّ غير صحيحة.", values: { email } };
  if (!parsed.success) return generic;
  const res = await login(parsed.data.email, parsed.data.password);
  if (!res.ok) {
    if (res.reason === "locked") {
      return { error: "تمّ إيقاف المحاولات مؤقتاً بعد عدّة محاولات فاشلة. أعد المحاولة بعد 15 دقيقة.", values: { email } };
    }
    return generic;
  }
  redirect("/admin");
}

export async function logoutAction(): Promise<void> {
  await logout();
  redirect("/admin/login");
}
