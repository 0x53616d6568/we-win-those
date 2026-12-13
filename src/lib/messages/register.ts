import { makeT, type Dict } from "./make";

const dict = {
  title: { ar: "سجل الشهداء", fr: "Registre des martyrs", en: "Register of martyrs" },
  lede: { ar: "ابحث بالاسم، بالجهة، بالتاريخ أو بمكان الاستشهاد.", fr: "Cherchez par nom, gouvernorat, date ou lieu du martyre.", en: "Search by name, governorate, date or place of martyrdom." },
  name: { ar: "الاسم", fr: "Nom", en: "Name" },
  namePh: { ar: "مثال: وسيم أو Wassim", fr: "Exemple : Wassim ou وسيم", en: "Example: Wassim or وسيم" },
  nameHint: { ar: "تُطابَق الكتابة العربية والفرنسية، مع اختلاف التشكيل والهمزات: «وسيم» و«Wassim» و«Wessim» تعطي النتيجة نفسها.", fr: "Les graphies arabe et française sont rapprochées, quels que soient les voyelles et les hamzas : « وسيم », « Wassim » et « Wessim » donnent le même résultat.", en: "Arabic and French spellings are matched, whatever the vowels and hamzas: “وسيم”, “Wassim” and “Wessim” give the same result." },
  region: { ar: "الجهة", fr: "Gouvernorat", en: "Governorate" },
  allRegions: { ar: "كلّ الجهات", fr: "Tous les gouvernorats", en: "All governorates" },
  from: { ar: "من تاريخ", fr: "Du", en: "From" },
  to: { ar: "إلى تاريخ", fr: "Au", en: "To" },
  place: { ar: "مكان الاستشهاد", fr: "Lieu du martyre", en: "Place of martyrdom" },
  placePh: { ar: "مثال: تالة", fr: "Exemple : Thala", en: "Example: Thala" },
  sort: { ar: "الترتيب", fr: "Tri", en: "Sort" },
  sortRelevance: { ar: "الأقرب للبحث", fr: "Pertinence", en: "Relevance" },
  sortName: { ar: "الاسم", fr: "Nom", en: "Name" },
  sortDate: { ar: "التاريخ: من الأقدم", fr: "Date : la plus ancienne", en: "Date: oldest first" },
  sortDateDesc: { ar: "التاريخ: من الأحدث", fr: "Date : la plus récente", en: "Date: newest first" },
  submit: { ar: "بحث", fr: "Rechercher", en: "Search" },
  reset: { ar: "مسح البحث", fr: "Effacer", en: "Clear" },
  count: { ar: "{n} نتيجة", fr: "{n} résultats", en: "{n} results" },
  results: { ar: "النتائج", fr: "Résultats", en: "Results" },
  noneTitle: { ar: "لا توجد نتيجة مطابقة", fr: "Aucun résultat", en: "No matching result" },
  noneBody: { ar: "جرّب كتابة الاسم بطريقة أخرى، أو اكتفِ باللقب، أو وسّع المدى الزمني، أو احذف أحد عوامل التصفية.", fr: "Essayez une autre graphie du nom, le nom de famille seul, une période plus large, ou retirez un filtre.", en: "Try another spelling, the family name alone, a wider date range, or remove a filter." },
  pagination: { ar: "صفحات النتائج", fr: "Pages de résultats", en: "Result pages" },
  page: { ar: "الصفحة {n}", fr: "Page {n}", en: "Page {n}" },
  prev: { ar: "السابقة", fr: "Précédente", en: "Previous" },
  next: { ar: "التالية", fr: "Suivante", en: "Next" },
  suggestions: { ar: "اقتراحات", fr: "Suggestions", en: "Suggestions" },
  suggestCount: { ar: "{n} اقتراحات متاحة", fr: "{n} suggestions disponibles", en: "{n} suggestions available" },
} satisfies Dict;

export const tRegister = makeT(dict);
