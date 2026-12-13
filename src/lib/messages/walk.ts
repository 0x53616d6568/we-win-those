import { makeT, type Dict } from "./make";

const dict = {
  title: { ar: "السير في الذاكرة", fr: "Marche de la mémoire", en: "Memory walk" },
  lede: { ar: "مسار زيارة ميداني يقترح عليك النصب التذكارية القريبة منك، واحداً بعد آخر.", fr: "Un parcours de visite qui vous propose les mémoriaux proches de vous, l'un après l'autre.", en: "A field visit route that suggests the memorials near you, one after another." },
  why: { ar: "لاقتراح النصب القريبة نحتاج إلى موقعك مرة واحدة. موقعك لا يغادر هاتفك: المسافات تُحسب في المتصفح ولا يُرسل شيء إلى الخادم.", fr: "Pour proposer les mémoriaux proches, nous avons besoin de votre position une seule fois. Elle ne quitte pas votre téléphone : les distances sont calculées dans le navigateur et rien n'est envoyé au serveur.", en: "To suggest nearby memorials we need your position once. It never leaves your phone: distances are computed in the browser and nothing is sent to the server." },
  locate: { ar: "استعمل موقعي", fr: "Utiliser ma position", en: "Use my position" },
  locating: { ar: "جارٍ تحديد الموقع…", fr: "Localisation en cours…", en: "Locating…" },
  denied: { ar: "تعذّر الحصول على الموقع. يمكنك اختيار جهة أو نصب للانطلاق منه.", fr: "Position indisponible. Vous pouvez choisir un gouvernorat ou un mémorial de départ.", en: "Position unavailable. You can choose a governorate or a starting memorial instead." },
  orChoose: { ar: "أو اختر نقطة الانطلاق", fr: "Ou choisissez un point de départ", en: "Or choose a starting point" },
  chooseRegion: { ar: "جهة", fr: "Gouvernorat", en: "Governorate" },
  chooseMonument: { ar: "نصب تذكاري", fr: "Mémorial", en: "Memorial" },
  choosePlaceholder: { ar: "— اختر —", fr: "— Choisir —", en: "— Choose —" },
  startFromYou: { ar: "الانطلاق من موقعك", fr: "Départ : votre position", en: "Starting from your position" },
  startFrom: { ar: "الانطلاق من: {name}", fr: "Départ : {name}", en: "Starting from: {name}" },
  routeTitle: { ar: "المسار المقترح", fr: "Parcours proposé", en: "Suggested route" },
  routeSummary: { ar: "{stops} محطات · {km} كم · نحو {time} سيراً", fr: "{stops} étapes · {km} km · environ {time} à pied", en: "{stops} stops · {km} km · about {time} on foot" },
  tooFar: { ar: "المحطات متباعدة: هذا المسار يحتاج إلى وسيلة نقل.", fr: "Les étapes sont éloignées : ce parcours nécessite un véhicule.", en: "The stops are far apart: this route needs a vehicle." },
  stop: { ar: "المحطة {n}", fr: "Étape {n}", en: "Stop {n}" },
  away: { ar: "على بعد {d}", fr: "à {d}", en: "{d} away" },
  km: { ar: "{n} كم", fr: "{n} km", en: "{n} km" },
  m: { ar: "{n} م", fr: "{n} m", en: "{n} m" },
  hours: { ar: "{h} س {m} د", fr: "{h} h {m} min", en: "{h} h {m} min" },
  minutes: { ar: "{m} دقيقة", fr: "{m} min", en: "{m} min" },
  open: { ar: "صفحة النصب", fr: "Page du mémorial", en: "Memorial page" },
  directions: { ar: "الاتجاهات", fr: "Itinéraire", en: "Directions" },
  martyrCount: { ar: "{n} من الشهداء", fr: "{n} martyrs", en: "{n} martyrs" },
  nearbyTitle: { ar: "كل النصب حسب القرب", fr: "Tous les mémoriaux par proximité", en: "All memorials by distance" },
  offlineBtn: { ar: "احتفظ بهذا المسار دون شبكة", fr: "Garder ce parcours hors ligne", en: "Keep this walk available offline" },
  offlineDone: { ar: "صفحات المسار وصوره محفوظة على هذا الجهاز.", fr: "Les pages et photos du parcours sont enregistrées sur cet appareil.", en: "The pages and photos of this walk are saved on this device." },
  offlineUnavailable: { ar: "الحفظ دون شبكة غير متاح في هذا المتصفح.", fr: "L'enregistrement hors ligne n'est pas disponible dans ce navigateur.", en: "Offline saving is not available in this browser." },
  empty: { ar: "لا توجد نصب تذكارية مسجّلة بعد.", fr: "Aucun mémorial enregistré pour le moment.", en: "No memorial is recorded yet." },
  reset: { ar: "تغيير نقطة الانطلاق", fr: "Changer le point de départ", en: "Change the starting point" },
} satisfies Dict;

export const tWalk = makeT(dict);
export type WalkKey = keyof typeof dict;
export const WALK_KEYS = Object.keys(dict) as WalkKey[];
