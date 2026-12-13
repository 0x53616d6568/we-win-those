import { makeT, type Dict } from "./make";

const dict = {
  title: { ar: "خريطة الذاكرة", fr: "Carte de la mémoire", en: "Memory map" },
  lede: { ar: "توزيع الشهداء حسب أماكن الاستشهاد، مع طبقة مستقلّة للنصب التذكارية.", fr: "Répartition des martyrs selon le lieu du martyre, avec une couche séparée pour les mémoriaux.", en: "Martyrs by place of martyrdom, with a separate layer for memorials." },
  layers: { ar: "الطبقات", fr: "Couches", en: "Layers" },
  layerMartyrs: { ar: "الشهداء", fr: "Martyrs", en: "Martyrs" },
  layerMonuments: { ar: "النصب التذكارية", fr: "Mémoriaux", en: "Memorials" },
  region: { ar: "الجهة", fr: "Gouvernorat", en: "Governorate" },
  allRegions: { ar: "كلّ الجهات", fr: "Tous les gouvernorats", en: "All governorates" },
  from: { ar: "من تاريخ", fr: "Du", en: "From" },
  to: { ar: "إلى تاريخ", fr: "Au", en: "To" },
  reset: { ar: "إلغاء التصفية", fr: "Réinitialiser", en: "Reset filters" },
  placeFilter: { ar: "مكان الاستشهاد أو اسم النصب", fr: "Lieu du martyre ou nom du mémorial", en: "Place of martyrdom or memorial name" },
  placeFilterPh: { ar: "مثال: سيدي بوزيد", fr: "Exemple : Sidi Bouzid", en: "Example: Sidi Bouzid" },
  viewLabel: { ar: "طريقة العرض", fr: "Mode d'affichage", en: "Display mode" },
  viewList: { ar: "قائمة", fr: "Liste", en: "List" },
  viewMap: { ar: "خريطة", fr: "Carte", en: "Map" },
  listHint: { ar: "القائمة تعرض المحتوى نفسه، ويمكن تصفّحها بلوحة المفاتيح وحدها.", fr: "La liste présente le même contenu et se parcourt au clavier seul.", en: "The list shows the same content and works with the keyboard alone." },
  coordsNote: { ar: "المواقع تقريبية: بعض النقاط تشير إلى المدينة أو المنطقة، لا إلى موقع محدّد بدقّة.", fr: "Les positions sont approximatives : certains points désignent la ville ou la zone, pas un lieu précis.", en: "Locations are approximate: some points refer to the town or area, not a precise site." },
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
