export type FamilyIssue =
  | "name_missing" | "contact_missing" | "duplicate_in_file" | "account_exists" | "phone_missing" | "phone_invalid"
  | "email_missing" | "email_invalid" | "memorial_missing" | "memorial_shared";
export const ISSUE_LABEL: Record<FamilyIssue, string> = {
  name_missing: "الاسم ناقص أو طويل جداً",
  contact_missing: "لا هاتف ولا بريد صالح",
  duplicate_in_file: "هاتف أو بريد مكرّر في الملف",
  account_exists: "يوجد حساب بهذا الهاتف أو البريد",
  phone_missing: "الهاتف ناقص",
  phone_invalid: "رقم الهاتف غير صالح",
  email_missing: "البريد ناقص",
  email_invalid: "البريد غير صالح",
  memorial_missing: "لم يُحدَّد الشهيد: لا يمكن إنشاء العائلة قبل ربطه",
  memorial_shared: "شخص آخر مرتبط بالشهيد نفسه: تُنشأ عائلة واحدة وينضمّ إليها الآخر",
};
