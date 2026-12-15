import type { Locale } from "@/lib/i18n";
import { makeT, type Dict } from "./make";

const dict = {
  record: { ar: "ملف توثيقي", fr: "Dossier documentaire", en: "Documentary record" },
  facts: { ar: "المعطيات", fr: "Repères", en: "Facts" },
  father: { ar: "اسم الأب", fr: "Nom du père", en: "Father's name" },
  officialNumber: { ar: "الترتيب بالقائمة الرسمية", fr: "Rang sur la liste officielle", en: "Rank on the official list" },
  birth: { ar: "تاريخ ومكان الميلاد", fr: "Date et lieu de naissance", en: "Date and place of birth" },
  death: { ar: "تاريخ ومكان الاستشهاد", fr: "Date et lieu du martyre", en: "Date and place of martyrdom" },
  region: { ar: "الجهة", fr: "Gouvernorat", en: "Governorate" },
  age: { ar: "السنّ", fr: "Âge", en: "Age" },
  ageValue: { ar: "{n} سنة", fr: "{n} ans", en: "{n} years" },
  bio: { ar: "السيرة", fr: "Biographie", en: "Biography" },
  noBio: { ar: "لم تُنشر السيرة بعد.", fr: "La biographie n'est pas encore publiée.", en: "The biography has not been published yet." },
  gallery: { ar: "صور ووثائق", fr: "Photos et documents", en: "Photographs and documents" },
  document: { ar: "وثيقة", fr: "Document", en: "Document" },
  photoOf: { ar: "صورة من ملف {name}", fr: "Photographie du dossier de {name}", en: "Photograph from the record of {name}" },
  testimonies: { ar: "شهادات العائلة", fr: "Témoignages de la famille", en: "Family testimonies" },
  noTestimonies: { ar: "لا توجد شهادات منشورة بعد.", fr: "Aucun témoignage publié pour l'instant.", en: "No testimony has been published yet." },
  transcript: { ar: "النصّ المرافق", fr: "Texte d'accompagnement", en: "Accompanying text" },
  shareTestimony: { ar: "شارك شهادة عنه", fr: "Partager un témoignage à son sujet", en: "Share a testimony about this person" },
  memorials: { ar: "النصب التذكارية المرتبطة", fr: "Mémoriaux associés", en: "Related memorials" },
  candle: { ar: "شمعة ذكرى", fr: "Bougie du souvenir", en: "Memorial candle" },
  candleBody: { ar: "أشعل شمعة: يزداد نوره سطوعاً على الخريطة ليوم كامل.", fr: "Allumez une bougie : sa lumière brillera davantage sur la carte pendant un jour.", en: "Light a candle: this light will shine brighter on the map for a day." },
  permalink: { ar: "الرابط الدائم والاستشهاد المرجعي", fr: "Lien permanent et citation", en: "Permanent link and citation" },
  permalinkBody: { ar: "هذا الرابط لا يتغيّر، ويمكن اعتماده في البحوث والمقالات.", fr: "Ce lien ne change pas et peut être cité dans les travaux de recherche.", en: "This link never changes and can be cited in research." },
  copy: { ar: "نسخ الرابط", fr: "Copier le lien", en: "Copy the link" },
  copyCitation: { ar: "نسخ الاستشهاد", fr: "Copier la citation", en: "Copy the citation" },
  copied: { ar: "تمّ النسخ", fr: "Copié", en: "Copied" },
  share: { ar: "مشاركة", fr: "Partager", en: "Share" },
  print: { ar: "طباعة الملف", fr: "Imprimer le dossier", en: "Print the record" },
  citation: { ar: "«{name}»، أثر: السجل الرقمي لذاكرة الثورة، مؤسسة فداء. {url} (اطُّلع عليه يوم {date}).", fr: "« {name} », Athar : registre numérique de la mémoire de la révolution, Fondation Fidaa. {url} (consulté le {date}).", en: "“{name}”, Athar: digital register of the memory of the revolution, Fidaa Foundation. {url} (accessed {date})." },
  fingerprint: { ar: "بصمة الملف", fr: "Empreinte du dossier", en: "Record fingerprint" },
  fingerprintBody: { ar: "بصمة رقمية (SHA-256) للمحتوى المنشور: أيّ تعديل في الملف يغيّرها، فيمكن التثبّت من أنّ ما تقرؤه هو ما نُشر.", fr: "Empreinte numérique (SHA-256) du contenu publié : toute modification du dossier la change, ce qui permet de vérifier que ce que vous lisez est bien ce qui a été publié.", en: "A digital fingerprint (SHA-256) of the published content: any change to the record changes it, so you can check that what you read is what was published." },
  backToRegister: { ar: "العودة إلى السجل", fr: "Retour au registre", en: "Back to the register" },
  breadcrumb: { ar: "مسار التنقّل", fr: "Fil d'Ariane", en: "Breadcrumb" },
  demoNote: { ar: "هذا الملف نموذج تجريبي: الاسم والسيرة توضيحيان، ولا يمثّلان شخصاً حقيقياً. لا يُنشر هذا الملف كوثيقة تاريخية.", fr: "Ce dossier est une démonstration : le nom et la biographie sont illustratifs et ne désignent aucune personne réelle. Il ne doit pas être cité comme source historique.", en: "This record is a demonstration: the name and biography are illustrative and do not describe a real person. It must not be cited as a historical source." },
  testimonyNote: { ar: "الشهادات منسوبة إلى أصحابها كما وردت، ولا تُعدّ وثائق رسمية. تُراجع قبل النشر.", fr: "Les témoignages sont attribués à leurs auteurs tels quels et ne constituent pas des documents officiels. Ils sont relus avant publication.", en: "Testimonies are attributed to their authors as given and are not official documents. They are reviewed before publication." },
  sourcesTitle: { ar: "المصادر والمنهجية", fr: "Sources et méthode", en: "Sources and method" },
  sourcesBody: { ar: "تشرح صفحة «عن أثر» كيف يُوثّق كل ملف، وما المصادر المعتمدة، وما يبقى خارج معرفتنا.", fr: "La page « À propos d'Athar » explique comment chaque dossier est documenté, quelles sources sont utilisées et ce qui reste hors de notre connaissance.", en: "The “About Athar” page explains how each record is documented, which sources are used, and what remains outside our knowledge." },
  correctBody: { ar: "إن وجدت خطأً في اسم أو تاريخ أو مكان، أو كنت من العائلة وتريد تصحيح معلومة أو سحبها، فتواصل معنا.", fr: "Si vous relevez une erreur de nom, de date ou de lieu, ou si vous êtes de la famille et souhaitez corriger ou retirer une information, écrivez-nous.", en: "If you find an error in a name, date or place, or you are family and wish to correct or withdraw information, contact us." },
  integrityTitle: { ar: "التحقق من سلامة الملف", fr: "Vérifier l'intégrité du dossier", en: "Verify the record's integrity" },
} satisfies Dict;

export const tRecord = makeT(dict);

/** Family links are stored in Arabic. The author's name is never shown: the link alone says who speaks. */
const RELATIONS: Record<string, { fr: string; en: string }> = {
  "الأم": { fr: "Mère", en: "Mother" }, "الأب": { fr: "Père", en: "Father" },
  "الأخ": { fr: "Frère", en: "Brother" }, "الأخت": { fr: "Sœur", en: "Sister" },
  "الأخ أو الأخت": { fr: "Frère ou sœur", en: "Brother or sister" },
  "الزوج أو الزوجة": { fr: "Époux ou épouse", en: "Spouse" }, "الابن أو الابنة": { fr: "Fils ou fille", en: "Son or daughter" },
  "قريب": { fr: "Parent proche", en: "Relative" }, "صديق": { fr: "Ami·e", en: "Friend" },
  "صديق الطفولة": { fr: "Ami d'enfance", en: "Childhood friend" }, "صلة أخرى": { fr: "Autre lien", en: "Other link" },
};

export const relationLabel = (relation: string, locale: Locale) =>
  locale === "ar" ? relation : RELATIONS[relation]?.[locale] ?? relation;
