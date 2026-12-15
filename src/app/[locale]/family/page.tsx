import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n";
import { getPublishedMartyrName } from "@/lib/data";
import { familyEnabled, familyFetch } from "@/lib/family-api";
import { familyAction } from "./actions";
import { FamilySecurityForm } from "./security";

type Access = { status: string; member: { displayName: string; memorialPublicId?: string; requiresReference?: boolean } | null;
  request: { reference: string; reviewerNote?: string; memorialPublicId?: string } | null };
type Memory = { id: string; body: string; sharedAt?: string; media?: string };

const labels = {
  mother: ["الأم", "Mère", "Mother"], father: ["الأب", "Père", "Father"],
  sibling: ["أخ أو أخت", "Frère ou sœur", "Sibling"], spouse: ["الزوج أو الزوجة", "Conjoint", "Spouse"],
  child: ["ابن أو ابنة", "Enfant", "Child"], relative: ["قريب آخر", "Autre proche", "Other relative"],
} as const;
const stateLabels: Record<string, [string, string, string]> = {
  pending_review: ["طلبك قيد المراجعة", "Demande en cours d’examen", "Your request is under review"],
  needs_information: ["نحتاج إلى توضيح", "Précisions demandées", "More information requested"],
  approved: ["تم التحقق من عضويتك", "Adhésion vérifiée", "Your membership is verified"],
  rejected: ["لم يُقبل الطلب", "Demande refusée", "Request declined"],
  suspended: ["العضوية موقوفة", "Adhésion suspendue", "Membership suspended"],
  revoked: ["انتهت العضوية", "Adhésion révoquée", "Membership revoked"],
};
const field = "block w-full rounded-md border border-current px-3 py-2";
const button = "rounded-md bg-red-900 px-5 py-3 text-white";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function FamilyPage({ params, searchParams }: {
  params: Promise<{ locale: string }>; searchParams: Promise<{ status?: string; view?: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale) || !familyEnabled) notFound();
  const { status, view } = await searchParams;
  const t = (...labels: readonly [string, string, string]) => labels[locale === "ar" ? 0 : locale === "fr" ? 1 : 2];
  const path = "/" + locale + "/family";
  const action = familyAction.bind(null, locale);
  const response = await familyFetch("/access");
  const access: Access | null = response.ok ? (await response.json()).data : null;
  const awaitingReference = access?.status === "pending_review" && access.member?.requiresReference;
  const canRequest = access && !access.member?.requiresReference && ((!access.request && ["pending_review","not_started"].includes(access.status)) ||
    access.status === "needs_information");
  const approved = access?.status === "approved";
  const memorialId = approved ? access.member?.memorialPublicId : undefined;
  const [memories, archiveName, budgetResponse] = await Promise.all([
    approved ? familyFetch("/memories") : null,
    memorialId ? getPublishedMartyrName(memorialId) : null,
    approved ? familyFetch("/memories/upload-budget") : null,
  ]);
  const remaining: number | undefined = budgetResponse?.ok ? (await budgetResponse.json()).data.remainingBytes : undefined;
  const remainingMb = typeof remaining === "number" ? new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(remaining / 1_000_000) : null;
  const martyrName = archiveName && (locale === "ar" ? archiveName.ar || archiveName.fr : archiveName.fr || archiveName.ar);
  const familySpace = t("مساحة العائلات", "Espace familles", "Family space");
  const entries: Memory[] = memories?.ok ? (await memories.json()).data : [];
  const recover = view === "recover";
  return <section className="mx-auto max-w-xl space-y-5 p-6 text-lg">
    {access?.member ? <header className="rounded-xl border border-line bg-panel px-6 py-7 text-ink sm:px-8 sm:py-9">
      <p className="text-sm font-semibold text-mute">{familySpace}</p>
      <h1 className="display mt-2 break-words text-3xl leading-snug sm:text-4xl">
        {t("مرحبًا بك، ", "Bienvenue, ", "Welcome, ")}<bdi>{access.member.displayName}</bdi>
      </h1>
      {martyrName && memorialId && <div className="mt-6 border-s-2 border-flame ps-4">
        <p className="text-xl leading-relaxed">
          {t("رحم الله شهيدنا ", "Que notre martyr ", "May our martyr ")}<strong><bdi>{martyrName}</bdi></strong>{t(".", " repose en paix.", " rest in peace.")}
        </p>
        <Link className="mt-3 inline-flex min-h-11 items-center underline" href={`/${locale}/m/${encodeURIComponent(memorialId)}`}>
          {t("زيارة صفحة الذكرى", "Voir le mémorial", "Visit the memorial")}
        </Link>
      </div>}
    </header> : <h1 className="text-3xl font-bold">{familySpace}</h1>}
    {status === "recovered" && <p role="status">{t("تم تغيير كلمة المرور. سجّل الدخول من جديد.", "Mot de passe modifié. Reconnectez-vous.", "Password changed. Sign in again.")}</p>}
    {status === "upload-limit" && <p role="alert">{t("بلغت حدّ الرفع لهذه الساعات الأربع والعشرين. جرّب لاحقًا أو اختر ملفًا أصغر.",
      "Le fichier dépasse votre quota sur 24 heures. Réessayez plus tard ou choisissez un fichier plus petit.",
      "This file exceeds your 24-hour upload budget. Try later or choose a smaller file.")}</p>}
    {status === "failed" && <p role="alert">{t("تعذّر تنفيذ الطلب. تحقّق من البيانات وحاول مجدداً.", "Vérifiez les informations et réessayez.", "Check your details and try again.")}</p>}
    {!access && <p>{t("الخدمة غير متاحة حالياً.", "Service indisponible.", "The service is currently unavailable.")}</p>}
    {access?.status === "not_authenticated" && <>
      {recover ? <form action={action} className="grid gap-4">
        <input type="hidden" name="intent" value="recover"/>
        <p>{t("اطلب من مؤسسة فداء رمز الاسترجاع بعد التحقق من هويتك.", "Demandez un code à la Fondation après vérification de votre identité.", "Ask the Foundation for a recovery code after they verify your identity.")}</p>
        <label>{t("رمز الاسترجاع", "Code de récupération", "Assisted recovery code")} <input className={field} name="code" required maxLength={32} autoComplete="off" dir="ltr"/></label>
        <label>{t("كلمة المرور الجديدة", "Nouveau mot de passe", "New password")} <input className={field} name="password" type="password" required minLength={15} maxLength={128} autoComplete="new-password"/></label>
        <button className={button}>{t("تغيير كلمة المرور", "Changer le mot de passe", "Change password")}</button>
      </form> : <p>{t("لإنشاء حساب عائلي أو تسجيل الدخول، استخدم تطبيق أثر على الهاتف.",
        "Utilisez l’application mobile Athar pour créer un compte familial ou vous connecter.",
        "Use the Athar mobile app to create a family account or sign in.")}</p>}
      <p><Link className="underline" href={recover ? path : path + "?view=recover"}>{recover
        ? t("العودة إلى مساحة العائلات", "Retour à l’espace familles", "Back to the family space")
        : t("مساعدة لاسترجاع الحساب", "Aide pour récupérer le compte", "Help recovering your account")}</Link></p>
    </>}
    {access?.member && <>
      {awaitingReference && <p>{t("أدخل رمز العائلة في تطبيق أثر على هاتفك.", "Saisissez le code familial dans l’application mobile Athar.", "Enter your family code in the Athar mobile app.")}</p>}
      {!approved && !awaitingReference && !canRequest && stateLabels[access.status] && <p>{t(stateLabels[access.status][0], stateLabels[access.status][1], stateLabels[access.status][2])}</p>}
      {access.request && <p dir="ltr">{access.request.reference}</p>}
      {access.request?.reviewerNote && <p>{access.request.reviewerNote}</p>}
      {canRequest && <form action={action} className="grid gap-4">
        <input type="hidden" name="intent" value={access.status === "needs_information" ? "information" : "request"}/>
        <label>{t("صلة القرابة", "Lien de parenté", "Relationship")} <select className={field} name="relationship" required defaultValue="">
          <option value="" disabled>{t("اختر", "Choisir", "Choose")}</option>
          {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{t(label[0], label[1], label[2])}</option>)}
        </select></label>
        <label>{t("معرّف الملف إن كنت تعرفه", "Référence du dossier si connue", "Memorial ID if known")}
          <input className={field} name="memorial" maxLength={32} dir="ltr" defaultValue={access.request?.memorialPublicId ?? ""}/></label>
        <label>{t("اسم الشهيد وتوضيح مختصر", "Nom du martyr et courte précision", "Martyr’s name and a short explanation")}
          <textarea className={field} required name="note" maxLength={1000}/></label>
        <button className={button}>{t("إرسال الطلب", "Envoyer la demande", "Send request")}</button>
      </form>}
      {access.status === "approved" && <section className="space-y-4">
        <h2 className="text-2xl">{t("ذكرياتي الخاصة", "Mes souvenirs privés", "My private memories")}</h2>
        <form action={action} className="grid gap-3">
          <input type="hidden" name="intent" value="memory"/>
          <label>{t("اكتب ذكرى", "Écrire un souvenir", "Write a memory")} <textarea className={field} name="body" maxLength={2000} required/></label>
          <button className={button}>{t("حفظ", "Enregistrer", "Save")}</button>
        </form>
        <form action={action} className="grid gap-3">
          <input type="hidden" name="intent" value="media"/>
          <label>{t("نوع الملف", "Type de fichier", "File type")} <select className={field} name="kind">
            <option value="photo">{t("صورة", "Photo", "Photo")}</option>
            <option value="voice">{t("تسجيل صوتي", "Enregistrement audio", "Voice recording")}</option>
            <option value="video">{t("فيديو", "Vidéo", "Video")}</option>
          </select></label>
          <p>{t("الحدّ الإجمالي 150 ميغابايت لكلّ 24 ساعة.", "Quota total de 150 Mo sur 24 heures.", "150 MB total in any 24 hours.")}
            {remainingMb !== null && " " + t(`متبقٍّ ${remainingMb} ميغابايت.`, `${remainingMb} Mo disponibles.`, `${remainingMb} MB remaining.`)}</p>
          <p className="text-sm text-mute">{t("الصورة أو التسجيل الصوتي حتى 6 ميبيبايت. الفيديو حتى 18 ميغابايت ودقيقتين.",
            "Photo ou audio jusqu’à 6 Mio. Vidéo jusqu’à 18 Mo et deux minutes.", "Photo or audio up to 6 MiB. Video up to 18 MB and two minutes.")}</p>
          <label>{t("ملف خاص", "Fichier privé", "Private file")}
            <input className={field} type="file" name="media" accept="image/jpeg,image/png,image/webp,audio/*,video/mp4,video/quicktime,.m4a,.mov" required/></label>
          <button className={button}>{t("رفع ملف خاص", "Ajouter un fichier privé", "Upload private file")}</button>
        </form>
        {entries.map(entry => <article className="space-y-3 border-b py-4" key={entry.id}>
          <p className="whitespace-pre-wrap">{entry.body}</p>
          {entry.media === "image/webp" && <img className="max-h-96 rounded" src={path + "/media/" + entry.id} alt={t("صورة خاصة", "Photo privée", "Private photo")}/>}
          {entry.media === "audio/mpeg" && <audio controls preload="none" src={path + "/media/" + entry.id}/>}
          {entry.media === "video/mp4" && <video controls playsInline preload="none" className="max-h-96 w-full rounded" src={path + "/media/" + entry.id}/>}
          <form action={action}>
            <input type="hidden" name="intent" value={entry.sharedAt ? "unshare" : "share"}/><input type="hidden" name="id" value={entry.id}/>
            {!entry.sharedAt && <label className="block"><input type="checkbox" required/> {t("أوافق على إتاحة هذه الذكرى لمراجعي مؤسسة فداء.", "J’autorise les responsables de la Fondation à consulter ce souvenir.", "I agree to let Foundation reviewers see this memory.")}</label>}
            <button className="underline">{entry.sharedAt ? t("إيقاف المشاركة مع المؤسسة", "Arrêter le partage", "Stop sharing with the Foundation") : t("مشاركة مع المؤسسة", "Partager avec la Fondation", "Share with the Foundation")}</button>
          </form>
          <form action={action}>
            <input type="hidden" name="intent" value="delete-memory"/><input type="hidden" name="id" value={entry.id}/>
            <button className="underline" type="submit">{t("حذف الذكرى", "Supprimer le souvenir", "Delete memory")}</button>
          </form>
        </article>)}
      </section>}
      <FamilySecurityForm locale={locale}/>
      <form action={action}><input type="hidden" name="intent" value="revoke-sessions"/>
        <button className="underline">{t("خروج الأجهزة الأخرى", "Déconnecter les autres appareils", "Sign out other devices")}</button></form>
      <form action={action}><input type="hidden" name="intent" value="logout"/>
        <button className="underline">{t("خروج", "Se déconnecter", "Sign out")}</button></form>
    </>}
  </section>;
}
