import { makeT, type Dict } from "./make";

const dict = {
  title: { ar: "شمعة ذكرى", fr: "Bougie du souvenir", en: "Memorial candle" },
  lede: { ar: "أشعل شمعة لروح شهيد، أو لأرواح الشهداء جميعاً. كل شمعة تزيد نوره على الخريطة يوماً كاملاً.", fr: "Allumez une bougie pour un martyr, ou pour tous les martyrs. Chaque bougie ravive sa lumière sur la carte pendant un jour.", en: "Light a candle for one martyr, or for all of them. Each candle brightens their light on the map for a day." },
  total: { ar: "{n} شمعة أُشعلت حتى الآن", fr: "{n} bougies allumées à ce jour", en: "{n} candles lit so far" },
  light: { ar: "أشعل شمعة", fr: "Allumer une bougie", en: "Light a candle" },
  lit: { ar: "أُشعلت الشمعة. شكراً لوفائك.", fr: "La bougie est allumée. Merci pour votre fidélité.", en: "The candle is lit. Thank you for remembering." },
  litPending: { ar: "أُشعلت الشمعة. ستظهر رسالتك بعد المراجعة.", fr: "La bougie est allumée. Votre message apparaîtra après relecture.", en: "The candle is lit. Your message will appear after review." },
  already: { ar: "سبق أن أشعلت شمعة هنا اليوم. نورها ما زال قائماً.", fr: "Vous avez déjà allumé une bougie ici aujourd'hui. Sa lumière demeure.", en: "You have already lit a candle here today. Its light remains." },
  tooMany: { ar: "بلغت الحدّ اليومي للشموع. عد غداً.", fr: "Vous avez atteint la limite quotidienne. Revenez demain.", en: "You have reached today's limit. Please come back tomorrow." },
  invalid: { ar: "تعذّر إشعال الشمعة. تحقّق من الحقول.", fr: "Impossible d'allumer la bougie. Vérifiez les champs.", en: "The candle could not be lit. Please check the fields." },
  notFound: { ar: "الملف غير موجود.", fr: "Dossier introuvable.", en: "Record not found." },
  count: { ar: "{n} شمعة", fr: "{n} bougies", en: "{n} candles" },
  addMessage: { ar: "أضف اسمك ورسالة (اختياري)", fr: "Ajouter votre nom et un message (facultatif)", en: "Add your name and a message (optional)" },
  name: { ar: "الاسم", fr: "Nom", en: "Name" },
  message: { ar: "الرسالة", fr: "Message", en: "Message" },
  messageHint: { ar: "280 حرفاً على الأكثر. تظهر الرسالة بعد مراجعتها من مؤسسة فداء.", fr: "280 caractères au plus. Le message apparaît après relecture par la Fondation Fidaa.", en: "280 characters at most. The message appears after review by the Fidaa Foundation." },
  forWhom: { ar: "لمن تشعل الشمعة؟", fr: "Pour qui allumez-vous la bougie ?", en: "For whom are you lighting the candle?" },
  forAll: { ar: "لأرواح الشهداء جميعاً", fr: "Pour tous les martyrs", en: "For all the martyrs" },
  forOne: { ar: "لشهيد بعينه", fr: "Pour un martyr en particulier", en: "For one martyr" },
  searchName: { ar: "ابحث بالاسم", fr: "Rechercher par nom", en: "Search by name" },
  searchHint: { ar: "اكتب حرفين على الأقل، بالعربية أو بالفرنسية.", fr: "Saisissez au moins deux lettres, en arabe ou en français.", en: "Type at least two letters, in Arabic or French." },
  noResult: { ar: "لا نتائج.", fr: "Aucun résultat.", en: "No results." },
  selected: { ar: "المختار", fr: "Sélectionné", en: "Selected" },
  remove: { ar: "إزالة", fr: "Retirer", en: "Remove" },
  wallTitle: { ar: "سجلّ الرسائل", fr: "Registre des messages", en: "Book of messages" },
  wallEmpty: { ar: "لا توجد رسائل منشورة بعد.", fr: "Aucun message publié pour le moment.", en: "No messages published yet." },
  wallFor: { ar: "إلى {name}", fr: "À {name}", en: "To {name}" },
  wallForAll: { ar: "إلى الشهداء جميعاً", fr: "À tous les martyrs", en: "To all the martyrs" },
  visitor: { ar: "زائر", fr: "Visiteur", en: "Visitor" },
  moderated: { ar: "هذا السجلّ مراقَب: لا تُنشر أيّ رسالة قبل مراجعتها.", fr: "Ce registre est modéré : aucun message n'est publié avant relecture.", en: "This book is moderated: no message is published before review." },
  photoAlt: { ar: "شموع مضاءة في الليل", fr: "Bougies allumées dans la nuit", en: "Candles lit at night" },
} satisfies Dict;

export const tCandle = makeT(dict);
export type CandleKey = keyof typeof dict;
