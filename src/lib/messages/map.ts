import { makeT, type Dict } from "./make";

const dict = {
  title: { ar: "الخريطة التفاعلية", fr: "Carte interactive", en: "Interactive map" },
  lede: { ar: "توزيع الشهداء حسب أماكن الاستشهاد، مع طبقة مستقلّة للنصب التذكارية.", fr: "Répartition des martyrs selon le lieu du martyre, avec une couche séparée pour les mémoriaux.", en: "Martyrs by place of martyrdom, with a separate layer for memorials." },
  layers: { ar: "الطبقات", fr: "Couches", en: "Layers" },
  layerMartyrs: { ar: "الشهداء", fr: "Martyrs", en: "Martyrs" },
  layerMonuments: { ar: "النصب التذكارية", fr: "Mémoriaux", en: "Memorials" },
  region: { ar: "الجهة", fr: "Gouvernorat", en: "Governorate" },
  allRegions: { ar: "كلّ الجهات", fr: "Tous les gouvernorats", en: "All governorates" },
  from: { ar: "من تاريخ", fr: "Du", en: "From" },
  to: { ar: "إلى تاريخ", fr: "Au", en: "To" },
  reset: { ar: "إلغاء التصفية", fr: "Réinitialiser", en: "Reset filters" },
  mapLabel: { ar: "خريطة تفاعلية. القائمة أسفل الخريطة تعرض المحتوى نفسه نصّاً.", fr: "Carte interactive. La liste sous la carte présente le même contenu en texte.", en: "Interactive map. The list below the map gives the same content as text." },
  shown: { ar: "المعروض على الخريطة", fr: "Affiché sur la carte", en: "Shown on the map" },
  martyrsCount: { ar: "{n} شهيداً", fr: "{n} martyrs", en: "{n} martyrs" },
  monumentsCount: { ar: "{n} نصباً تذكارياً", fr: "{n} mémoriaux", en: "{n} memorials" },
  first: { ar: "أوّل {n} في القائمة. استعمل السجل لعرض الكلّ.", fr: "Les {n} premiers. Utilisez le registre pour tout afficher.", en: "First {n} listed. Use the register to see all." },
  openRecord: { ar: "فتح الملف التوثيقي", fr: "Ouvrir le dossier", en: "Open the record" },
  openMonument: { ar: "صفحة النصب", fr: "Page du mémorial", en: "Memorial page" },
  linked: { ar: "{n} شهيداً مرتبطاً به", fr: "{n} martyrs associés", en: "{n} related martyrs" },
  none: { ar: "لا شيء يطابق التصفية الحالية.", fr: "Rien ne correspond aux filtres actuels.", en: "Nothing matches the current filters." },
  loading: { ar: "جارٍ تحميل الخريطة…", fr: "Chargement de la carte…", en: "Loading the map…" },
  register: { ar: "السجل", fr: "Registre", en: "Register" },
} satisfies Dict;

export const tMap = makeT(dict);
