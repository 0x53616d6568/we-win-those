/**
 * Seeds reference data (the 24 governorates) and, with --demo, a realistic but ENTIRELY FICTIONAL dataset.
 *
 *   npm run db:seed            reference data + staff accounts only
 *   npm run db:seed -- --demo  + fictional martyrs, monuments, testimonies, candles, timeline
 *
 * Fictional data: names are random combinations of common first names and family names, biographies are
 * template sentences, coordinates are approximate town centres with random offsets. Every demo row carries
 * is_demo = true so it can be removed in one command (npm run db:clear-demo) before real data is imported.
 */
import { eq, sql } from "drizzle-orm";
import { db, pool } from "@/db";
import {
  candles, events, martyrs, monumentMartyrs, monuments, regions, testimonies, users, notifications,
} from "@/db/schema";
import { buildSearchColumns } from "@/lib/names";
import { hashPassword, randomCode, sha256 } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";

const DEMO = process.argv.includes("--demo");

/* deterministic PRNG so every team member and the jury see the same demo data */
let seed = 20110114;
function rnd() {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pickOne = <T>(a: T[]): T => a[Math.floor(rnd() * a.length)];
const between = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
function weighted<T extends { w: number }>(a: T[]): T {
  let r = rnd() * a.reduce((s, x) => s + x.w, 0);
  for (const x of a) { r -= x.w; if (r <= 0) return x; }
  return a[a.length - 1];
}

const REGIONS: [string, string, string, string, number, number][] = [
  ["tunis", "تونس", "Tunis", "Tunis", 36.8065, 10.1815],
  ["ariana", "أريانة", "Ariana", "Ariana", 36.8625, 10.1956],
  ["ben-arous", "بن عروس", "Ben Arous", "Ben Arous", 36.7531, 10.2189],
  ["manouba", "منوبة", "Manouba", "Manouba", 36.8101, 10.0956],
  ["nabeul", "نابل", "Nabeul", "Nabeul", 36.4561, 10.7376],
  ["zaghouan", "زغوان", "Zaghouan", "Zaghouan", 36.4029, 10.1429],
  ["bizerte", "بنزرت", "Bizerte", "Bizerte", 37.2744, 9.8739],
  ["beja", "باجة", "Béja", "Beja", 36.7256, 9.1817],
  ["jendouba", "جندوبة", "Jendouba", "Jendouba", 36.5011, 8.7802],
  ["kef", "الكاف", "El Kef", "El Kef", 36.1742, 8.7049],
  ["siliana", "سليانة", "Siliana", "Siliana", 36.0849, 9.3708],
  ["sousse", "سوسة", "Sousse", "Sousse", 35.8256, 10.637],
  ["monastir", "المنستير", "Monastir", "Monastir", 35.7643, 10.8113],
  ["mahdia", "المهدية", "Mahdia", "Mahdia", 35.5047, 11.0622],
  ["sfax", "صفاقس", "Sfax", "Sfax", 34.7406, 10.7603],
  ["kairouan", "القيروان", "Kairouan", "Kairouan", 35.6781, 10.0963],
  ["kasserine", "القصرين", "Kasserine", "Kasserine", 35.1676, 8.8365],
  ["sidi-bouzid", "سيدي بوزيد", "Sidi Bouzid", "Sidi Bouzid", 35.0382, 9.4849],
  ["gabes", "قابس", "Gabès", "Gabes", 33.8815, 10.0982],
  ["medenine", "مدنين", "Médenine", "Medenine", 33.3549, 10.5055],
  ["tataouine", "تطاوين", "Tataouine", "Tataouine", 32.9297, 10.4518],
  ["gafsa", "قفصة", "Gafsa", "Gafsa", 34.425, 8.7842],
  ["tozeur", "توزر", "Tozeur", "Tozeur", 33.9197, 8.1335],
  ["kebili", "قبلي", "Kébili", "Kebili", 33.7044, 8.969],
];

/* phase: which part of the 29 days this place's fictional dates cluster in */
type Place = { ar: string; fr: string; region: string; lat: number; lng: number; w: number; phase: "early" | "mid" | "late" };
const PLACES: Place[] = [
  { ar: "سيدي بوزيد", fr: "Sidi Bouzid", region: "sidi-bouzid", lat: 35.0382, lng: 9.4849, w: 6, phase: "early" },
  { ar: "منزل بوزيان", fr: "Menzel Bouzaiane", region: "sidi-bouzid", lat: 34.5722, lng: 9.4167, w: 4, phase: "early" },
  { ar: "الرقاب", fr: "Regueb", region: "sidi-bouzid", lat: 34.8594, lng: 9.7861, w: 5, phase: "mid" },
  { ar: "المكناسي", fr: "Meknassy", region: "sidi-bouzid", lat: 34.6064, lng: 9.6058, w: 2, phase: "early" },
  { ar: "القصرين", fr: "Kasserine", region: "kasserine", lat: 35.1676, lng: 8.8365, w: 14, phase: "mid" },
  { ar: "تالة", fr: "Thala", region: "kasserine", lat: 35.5722, lng: 8.6703, w: 8, phase: "mid" },
  { ar: "فريانة", fr: "Feriana", region: "kasserine", lat: 34.95, lng: 8.5667, w: 2, phase: "mid" },
  { ar: "سبيطلة", fr: "Sbeitla", region: "kasserine", lat: 35.2297, lng: 9.1294, w: 2, phase: "mid" },
  { ar: "تونس العاصمة", fr: "Tunis", region: "tunis", lat: 36.8008, lng: 10.18, w: 12, phase: "late" },
  { ar: "الكرم", fr: "Le Kram", region: "tunis", lat: 36.8333, lng: 10.3167, w: 3, phase: "late" },
  { ar: "حي التضامن", fr: "Cité Ettadhamen", region: "ariana", lat: 36.8361, lng: 10.1, w: 5, phase: "late" },
  { ar: "دوار هيشر", fr: "Douar Hicher", region: "manouba", lat: 36.8253, lng: 10.0892, w: 2, phase: "late" },
  { ar: "حمام الأنف", fr: "Hammam-Lif", region: "ben-arous", lat: 36.7272, lng: 10.3417, w: 2, phase: "late" },
  { ar: "بنزرت", fr: "Bizerte", region: "bizerte", lat: 37.2744, lng: 9.8739, w: 4, phase: "late" },
  { ar: "منزل بورقيبة", fr: "Menzel Bourguiba", region: "bizerte", lat: 37.1536, lng: 9.7878, w: 2, phase: "late" },
  { ar: "الحمامات", fr: "Hammamet", region: "nabeul", lat: 36.4, lng: 10.6167, w: 3, phase: "late" },
  { ar: "نابل", fr: "Nabeul", region: "nabeul", lat: 36.4561, lng: 10.7376, w: 1, phase: "late" },
  { ar: "سوسة", fr: "Sousse", region: "sousse", lat: 35.8256, lng: 10.637, w: 3, phase: "late" },
  { ar: "المنستير", fr: "Monastir", region: "monastir", lat: 35.7643, lng: 10.8113, w: 2, phase: "late" },
  { ar: "المهدية", fr: "Mahdia", region: "mahdia", lat: 35.5047, lng: 11.0622, w: 1, phase: "late" },
  { ar: "صفاقس", fr: "Sfax", region: "sfax", lat: 34.7406, lng: 10.7603, w: 4, phase: "late" },
  { ar: "القيروان", fr: "Kairouan", region: "kairouan", lat: 35.6781, lng: 10.0963, w: 3, phase: "mid" },
  { ar: "قفصة", fr: "Gafsa", region: "gafsa", lat: 34.425, lng: 8.7842, w: 3, phase: "mid" },
  { ar: "قابس", fr: "Gabès", region: "gabes", lat: 33.8815, lng: 10.0982, w: 3, phase: "late" },
  { ar: "جرجيس", fr: "Zarzis", region: "medenine", lat: 33.5039, lng: 11.1122, w: 2, phase: "late" },
  { ar: "دوز", fr: "Douz", region: "kebili", lat: 33.4572, lng: 9.0203, w: 3, phase: "late" },
  { ar: "دقاش", fr: "Degache", region: "tozeur", lat: 33.9769, lng: 8.2103, w: 1, phase: "late" },
  { ar: "الكاف", fr: "El Kef", region: "kef", lat: 36.1742, lng: 8.7049, w: 2, phase: "mid" },
  { ar: "جندوبة", fr: "Jendouba", region: "jendouba", lat: 36.5011, lng: 8.7802, w: 1, phase: "late" },
  { ar: "باجة", fr: "Béja", region: "beja", lat: 36.7256, lng: 9.1817, w: 1, phase: "late" },
  { ar: "سليانة", fr: "Siliana", region: "siliana", lat: 36.0849, lng: 9.3708, w: 1, phase: "mid" },
  { ar: "زغوان", fr: "Zaghouan", region: "zaghouan", lat: 36.4029, lng: 10.1429, w: 1, phase: "late" },
  { ar: "تطاوين", fr: "Tataouine", region: "tataouine", lat: 32.9297, lng: 10.4518, w: 1, phase: "late" },
];

const DAYS: Record<Place["phase"], { d: string; w: number }[]> = {
  early: [
    { d: "2010-12-22", w: 1 }, { d: "2010-12-24", w: 5 }, { d: "2010-12-26", w: 1 }, { d: "2010-12-28", w: 1 },
    { d: "2010-12-31", w: 1 }, { d: "2011-01-04", w: 1 }, { d: "2011-01-07", w: 1 }, { d: "2011-01-09", w: 3 },
    { d: "2011-01-10", w: 2 }, { d: "2011-01-12", w: 1 },
  ],
  mid: [
    { d: "2011-01-06", w: 1 }, { d: "2011-01-08", w: 7 }, { d: "2011-01-09", w: 9 }, { d: "2011-01-10", w: 7 },
    { d: "2011-01-11", w: 3 }, { d: "2011-01-12", w: 2 }, { d: "2011-01-13", w: 1 },
  ],
  late: [
    { d: "2011-01-10", w: 1 }, { d: "2011-01-11", w: 3 }, { d: "2011-01-12", w: 5 }, { d: "2011-01-13", w: 8 },
    { d: "2011-01-14", w: 7 },
  ],
};

const FIRST_M: [string, string][] = [
  ["أنيس", "Anis"], ["وسيم", "Wassim"], ["هيثم", "Haythem"], ["بلال", "Bilel"], ["رمزي", "Ramzi"], ["مروان", "Marouane"],
  ["أيمن", "Aymen"], ["سفيان", "Sofiene"], ["نزار", "Nizar"], ["حمزة", "Hamza"], ["عماد", "Imed"], ["لطفي", "Lotfi"],
  ["شكري", "Chokri"], ["منير", "Mounir"], ["فتحي", "Fathi"], ["صابر", "Saber"], ["غسان", "Ghassen"], ["يوسف", "Youssef"],
  ["خليل", "Khalil"], ["زياد", "Zied"], ["ماهر", "Maher"], ["عبد القادر", "Abdelkader"], ["محمد أمين", "Mohamed Amine"],
  ["أحمد", "Ahmed"], ["رؤوف", "Raouf"], ["نبيل", "Nabil"], ["طارق", "Tarek"], ["حاتم", "Hatem"], ["قيس", "Kais"],
  ["صلاح الدين", "Slaheddine"], ["عبد الباسط", "Abdelbasset"], ["مهدي", "Mehdi"], ["أسامة", "Oussama"], ["بشير", "Bechir"],
];
const FIRST_F: [string, string][] = [
  ["منال", "Manel"], ["رجاء", "Raja"], ["سلمى", "Salma"], ["هاجر", "Hajer"], ["نجلاء", "Najla"], ["وفاء", "Wafa"],
];
const LAST: [string, string][] = [
  ["الورغمي", "Ouerghemmi"], ["بن يحيى", "Ben Yahia"], ["الزريبي", "Zribi"], ["المحمدي", "Mhamdi"], ["العكرمي", "Akermi"],
  ["الخضراوي", "Khadhraoui"], ["بن منصور", "Ben Mansour"], ["الرحموني", "Rahmouni"], ["السالمي", "Salmi"], ["القاسمي", "Gasmi"],
  ["الهمامي", "Hammami"], ["بن عمر", "Ben Amor"], ["الزيدي", "Zidi"], ["النصري", "Nasri"], ["العبيدي", "Abidi"],
  ["بن رمضان", "Ben Romdhane"], ["الدريدي", "Dridi"], ["الفرشيشي", "Ferchichi"], ["المباركي", "Mbarki"], ["بن سالم", "Ben Salem"],
  ["الجلاصي", "Jlassi"], ["الطرابلسي", "Trabelsi"], ["الشابي", "Chebbi"], ["بن علية", "Ben Alaya"], ["الغربي", "Gharbi"],
  ["السعيدي", "Saidi"], ["العيادي", "Ayadi"], ["بن خليفة", "Ben Khalifa"], ["الحاجي", "Hajji"], ["المرزوقي", "Marzougui"],
  ["البوغانمي", "Boughanmi"], ["الخميري", "Khemiri"], ["بن حسين", "Ben Hassine"], ["الماجري", "Mejri"], ["العلوي", "Aloui"],
  ["الصغيري", "Sghaier"], ["بن عبد الله", "Ben Abdallah"], ["القفصي", "Gafsi"], ["التليلي", "Tlili"], ["الرياحي", "Riahi"],
];

const JOBS: { ar: string; fr: string; en: string }[] = [
  { ar: "كان طالباً جامعياً", fr: "Il était étudiant à l'université", en: "He was a university student" },
  { ar: "كان تلميذاً في المعهد الثانوي", fr: "Il était élève au lycée", en: "He was a secondary-school pupil" },
  { ar: "كان يعمل نجّاراً", fr: "Il travaillait comme menuisier", en: "He worked as a carpenter" },
  { ar: "كان عاملاً يومياً", fr: "Il était ouvrier journalier", en: "He was a day labourer" },
  { ar: "كان يعمل في ورشة ميكانيك", fr: "Il travaillait dans un atelier de mécanique", en: "He worked in a mechanic's workshop" },
  { ar: "كان من أصحاب الشهادات العليا الباحثين عن عمل", fr: "Diplômé du supérieur, il cherchait un emploi", en: "A university graduate, he was looking for work" },
  { ar: "كان يساعد والده في الفلاحة", fr: "Il aidait son père aux travaux agricoles", en: "He helped his father on the farm" },
  { ar: "كان تقنياً في الكهرباء", fr: "Il était technicien en électricité", en: "He was an electrical technician" },
  { ar: "كان سائق سيارة أجرة", fr: "Il était chauffeur de taxi", en: "He was a taxi driver" },
  { ar: "كان معلّماً نائباً", fr: "Il était instituteur suppléant", en: "He was a substitute teacher" },
];
const TRAITS: { ar: string; fr: string; en: string }[] = [
  { ar: "عُرف بين أهل حيّه بهدوئه وحبّه لكرة القدم", fr: "Dans son quartier, on le connaissait pour son calme et sa passion du football", en: "In his neighbourhood he was known for his calm and his love of football" },
  { ar: "كان الابن الأكبر في عائلته وسنداً لإخوته", fr: "Aîné de sa famille, il était le soutien de ses frères et sœurs", en: "The eldest child, he was a support to his brothers and sisters" },
  { ar: "كان يحلم بإتمام دراسته وإعالة والدته", fr: "Il rêvait de terminer ses études et d'aider sa mère", en: "He dreamed of finishing his studies and supporting his mother" },
  { ar: "كان محبّاً للموسيقى ويعزف على العود في الأمسيات", fr: "Il aimait la musique et jouait du oud le soir", en: "He loved music and played the oud in the evenings" },
  { ar: "كان معروفاً بمساعدته لجيرانه في كل مناسبة", fr: "Il était connu pour aider ses voisins en toute occasion", en: "He was known for helping his neighbours on every occasion" },
  { ar: "كان قارئاً نهماً يستعير الكتب من المكتبة العمومية", fr: "Grand lecteur, il empruntait ses livres à la bibliothèque publique", en: "An avid reader, he borrowed books from the public library" },
];

const TESTIMONY_TEXTS: { rel: string; ar: string }[] = [
  { rel: "الأم", ar: "كان يخرج كل صباح ويقول لي: لا تخافي يا أمّي. ما زلت أحتفظ بمعطفه في مكانه. (شهادة وهميّة لأغراض العرض)" },
  { rel: "الأخ", ar: "كنّا نتقاسم الغرفة نفسها. كان يحدّثني عن بلاد أعدل، وعن عمل يحفظ الكرامة. (شهادة وهميّة لأغراض العرض)" },
  { rel: "الأخت", ar: "علّمني القراءة قبل أن أدخل المدرسة. كلّما فتحت كتاباً تذكّرت صوته. (شهادة وهميّة لأغراض العرض)" },
  { rel: "الأب", ar: "ربّيته على أن يقول الحقّ. أنا فخور به، والفقد لا يزول. (شهادة وهميّة لأغراض العرض)" },
  { rel: "صديق الطفولة", ar: "لعبنا في الحيّ نفسه ودرسنا في القسم نفسه. كان أوّل من يمدّ يده للمساعدة. (شهادة وهميّة لأغراض العرض)" },
];

const MONUMENT_DEFS: { place: string; ar: string; fr: string; en: string; addr: [ar: string, fr: string, en: string]; img: number }[] = [
  { place: "Kasserine", ar: "نصب شهداء القصرين", fr: "Mémorial des martyrs de Kasserine", en: "Kasserine Martyrs Memorial", addr: ["ساحة الشهداء، وسط المدينة", "Place des Martyrs, centre-ville", "Martyrs' Square, city centre"], img: 1 },
  { place: "Thala", ar: "نصب شهداء تالة", fr: "Mémorial des martyrs de Thala", en: "Thala Martyrs Memorial", addr: ["الشارع الرئيسي، تالة", "Rue principale, Thala", "Main street, Thala"], img: 5 },
  { place: "Sidi Bouzid", ar: "ساحة الذاكرة بسيدي بوزيد", fr: "Place de la Mémoire, Sidi Bouzid", en: "Memory Square, Sidi Bouzid", addr: ["وسط مدينة سيدي بوزيد", "Centre-ville de Sidi Bouzid", "Sidi Bouzid city centre"], img: 2 },
  { place: "Regueb", ar: "نصب شهداء الرقاب", fr: "Mémorial des martyrs de Regueb", en: "Regueb Martyrs Memorial", addr: ["ساحة البلدية، الرقاب", "Place de la Municipalité, Regueb", "Town hall square, Regueb"], img: 6 },
  { place: "Menzel Bouzaiane", ar: "نصب شهداء منزل بوزيان", fr: "Mémorial des martyrs de Menzel Bouzaiane", en: "Menzel Bouzaiane Martyrs Memorial", addr: ["مدخل المدينة، منزل بوزيان", "Entrée de la ville, Menzel Bouzaiane", "Town entrance, Menzel Bouzaiane"], img: 2 },
  { place: "Tunis", ar: "جدار الأسماء بتونس العاصمة", fr: "Mur des Noms, Tunis", en: "Wall of Names, Tunis", addr: ["حديقة عمومية، تونس العاصمة", "Jardin public, Tunis", "Public garden, Tunis"], img: 3 },
  { place: "Cité Ettadhamen", ar: "حديقة الذكرى بحي التضامن", fr: "Jardin du Souvenir, Cité Ettadhamen", en: "Garden of Remembrance, Ettadhamen", addr: ["حي التضامن", "Cité Ettadhamen", "Cité Ettadhamen"], img: 8 },
  { place: "Le Kram", ar: "نصب الوفاء بالكرم", fr: "Mémorial de la Fidélité, Le Kram", en: "Memorial of Fidelity, Le Kram", addr: ["الكورنيش، الكرم", "Corniche, Le Kram", "Seafront, Le Kram"], img: 4 },
  { place: "Bizerte", ar: "نصب شهداء بنزرت", fr: "Mémorial des martyrs de Bizerte", en: "Bizerte Martyrs Memorial", addr: ["الميناء القديم، بنزرت", "Vieux port, Bizerte", "Old port, Bizerte"], img: 4 },
  { place: "Sfax", ar: "ساحة الشهداء بصفاقس", fr: "Place des Martyrs, Sfax", en: "Martyrs' Square, Sfax", addr: ["باب الديوان، صفاقس", "Bab Diwan, Sfax", "Bab Diwan, Sfax"], img: 7 },
  { place: "Hammamet", ar: "نصب الحرية بالحمامات", fr: "Mémorial de la Liberté, Hammamet", en: "Freedom Memorial, Hammamet", addr: ["وسط مدينة الحمامات", "Centre-ville de Hammamet", "Hammamet town centre"], img: 7 },
  { place: "Douz", ar: "نصب شهداء دوز", fr: "Mémorial des martyrs de Douz", en: "Douz Martyrs Memorial", addr: ["ساحة السوق، دوز", "Place du marché, Douz", "Market square, Douz"], img: 2 },
  { place: "Kairouan", ar: "حديقة الشهداء بالقيروان", fr: "Jardin des Martyrs, Kairouan", en: "Martyrs' Garden, Kairouan", addr: ["قرب المدينة العتيقة، القيروان", "Près de la médina, Kairouan", "Near the medina, Kairouan"], img: 6 },
  { place: "Gafsa", ar: "نصب شهداء قفصة", fr: "Mémorial des martyrs de Gafsa", en: "Gafsa Martyrs Memorial", addr: ["وسط مدينة قفصة", "Centre-ville de Gafsa", "Gafsa city centre"], img: 1 },
];

/* Timeline: neutral, widely documented milestones, with no personal names.
   Flagged is_demo: the foundation validates or replaces this text before publication. */
const EVENTS: { date: string; region?: string; ar: string; fr: string; en: string }[] = [
  { date: "2010-12-17", region: "sidi-bouzid", ar: "اندلاع الاحتجاجات في سيدي بوزيد", fr: "Début des protestations à Sidi Bouzid", en: "Protests begin in Sidi Bouzid" },
  { date: "2010-12-24", region: "sidi-bouzid", ar: "اتّساع الاحتجاجات إلى منزل بوزيان وسقوط أوّل الشهداء بالرصاص", fr: "Les protestations gagnent Menzel Bouzaiane ; premiers martyrs tombés sous les balles", en: "Protests reach Menzel Bouzaiane; the first martyrs fall to gunfire" },
  { date: "2010-12-27", region: "tunis", ar: "مسيرات تضامنية في تونس العاصمة", fr: "Rassemblements de solidarité à Tunis", en: "Solidarity rallies in Tunis" },
  { date: "2010-12-31", ar: "وقفات احتجاجية للمحامين في عدّة مدن", fr: "Rassemblements d'avocats dans plusieurs villes", en: "Lawyers hold protests in several cities" },
  { date: "2011-01-03", region: "kasserine", ar: "احتجاجات التلاميذ والطلبة في تالة", fr: "Manifestations d'élèves et d'étudiants à Thala", en: "Pupils and students demonstrate in Thala" },
  { date: "2011-01-06", ar: "إضراب عام للمحامين", fr: "Grève générale des avocats", en: "General strike by lawyers" },
  { date: "2011-01-08", region: "kasserine", ar: "أيام دامية في تالة والقصرين", fr: "Journées meurtrières à Thala et Kasserine", en: "Deadly days in Thala and Kasserine" },
  { date: "2011-01-09", region: "sidi-bouzid", ar: "سقوط شهداء في الرقاب", fr: "Des martyrs tombent à Regueb", en: "Martyrs fall in Regueb" },
  { date: "2011-01-10", ar: "إغلاق المدارس والجامعات", fr: "Fermeture des écoles et des universités", en: "Schools and universities are closed" },
  { date: "2011-01-11", region: "tunis", ar: "الاحتجاجات تبلغ أحياء تونس الكبرى", fr: "Les protestations atteignent les quartiers du Grand Tunis", en: "Protests reach the districts of Greater Tunis" },
  { date: "2011-01-12", region: "sfax", ar: "إضراب عام جهوي في صفاقس وحظر تجوّل في تونس الكبرى", fr: "Grève générale régionale à Sfax ; couvre-feu dans le Grand Tunis", en: "Regional general strike in Sfax; curfew in Greater Tunis" },
  { date: "2011-01-14", region: "tunis", ar: "مظاهرة شارع الحبيب بورقيبة وسقوط النظام", fr: "Manifestation de l'avenue Habib Bourguiba et chute du régime", en: "Demonstration on Avenue Habib Bourguiba and fall of the regime" },
];

async function ensureUser(email: string, name: string, role: "admin" | "editor" | "reviewer", password: string) {
  const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (existing) return;
  await db.insert(users).values({ email, name, role, passwordHash: await hashPassword(password) });
}

async function main() {
  /* ---- reference data ---- */
  for (const [code, nameAr, nameFr, nameEn, lat, lng] of REGIONS) {
    await db.insert(regions).values({ code, nameAr, nameFr, nameEn, lat, lng }).onConflictDoNothing();
  }
  const regionRows = await db.select().from(regions);
  const regionId = (code: string) => regionRows.find((r) => r.code === code)!.id;

  /* ---- staff accounts: passwords come from the environment, never from the code ---- */
  const adminPw = process.env.SEED_ADMIN_PASSWORD;
  if (!adminPw || adminPw.length < 10) {
    console.warn("! SEED_ADMIN_PASSWORD missing or shorter than 10 characters: no staff account created.");
  } else {
    await ensureUser(process.env.SEED_ADMIN_EMAIL ?? "admin@athar.tn", "مدير المنظومة", "admin", adminPw);
    if (DEMO) {
      await ensureUser("editor@athar.tn", "محرّر (تجريبي)", "editor", adminPw);
      await ensureUser("reviewer@athar.tn", "مراجع (تجريبي)", "reviewer", adminPw);
    }
    console.log("staff accounts ready");
  }

  if (!DEMO) { await pool.end(); return; }

  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(martyrs);
  if (n > 0) { console.log("martyrs table is not empty: demo seed skipped"); await pool.end(); return; }

  /* ---- fictional martyrs ---- */
  const total = PLACES.reduce((s, p) => s + p.w, 0);
  const usedNames = new Set<string>();
  const created: { id: number; place: Place; nameAr: string }[] = [];
  let counter = 0;
  for (const place of PLACES) {
    for (let i = 0; i < place.w; i++) {
      const female = rnd() < 0.06;
      let first: [string, string], last: [string, string], key: string;
      do { first = pickOne(female ? FIRST_F : FIRST_M); last = pickOne(LAST); key = first[0] + last[0]; } while (usedNames.has(key));
      usedNames.add(key);
      const death = weighted(DAYS[place.phase]).d;
      const age = Math.round(17 + Math.pow(rnd(), 1.7) * 28);
      const birthYear = Number(death.slice(0, 4)) - age - 1;
      const birth = `${birthYear}-${String(between(1, 12)).padStart(2, "0")}-${String(between(1, 28)).padStart(2, "0")}`;
      const job = pickOne(JOBS), trait = pickOne(TRAITS);
      const she = female;
      const fix = (s: string, lang: "ar" | "fr" | "en") =>
        !she ? s
        : lang === "ar" ? s.replace(/^كان /, "كانت ").replace("عُرف", "عُرفت")
        : lang === "fr" ? s.replace(/^Il /, "Elle ").replace(/ il /g, " elle ")
        : s.replace(/^He /, "She ").replace(/ he /g, " she ").replace(/ his /g, " her ");
      counter++;
      const publicId = `ATH-${String(counter).padStart(4, "0")}`;
      const names = { firstNameAr: first[0], lastNameAr: last[0], firstNameFr: first[1], lastNameFr: last[1] };
      const bioAr = `${she ? "وُلدت" : "وُلد"} ${first[0]} ${last[0]} سنة ${birthYear} في ${place.ar}. ${fix(job.ar, "ar")}، و${fix(trait.ar, "ar").replace(/^كان(ت)? /, (m) => m)}. ${she ? "استشهدت" : "استشهد"} في ${place.ar} خلال أحداث الثورة. — سيرة وهميّة لأغراض العرض.`;
      const bioFr = `${she ? "Née" : "Né"} en ${birthYear} à ${place.fr}. ${fix(job.fr, "fr")}. ${fix(trait.fr, "fr")}. ${she ? "Tombée" : "Tombé"} à ${place.fr} pendant les événements de la révolution. — Biographie fictive, à des fins de démonstration.`;
      const bioEn = `Born in ${birthYear} in ${place.fr}. ${fix(job.en, "en")}. ${fix(trait.en, "en")}. Killed in ${place.fr} during the events of the revolution. — Fictional biography, for demonstration only.`;
      const base = {
        publicId, ...names, birthDate: birth, birthPlaceAr: place.ar, birthPlaceFr: place.fr,
        deathDate: death, deathPlaceAr: place.ar, deathPlaceFr: place.fr,
        deathLat: place.lat + (rnd() - 0.5) * 0.03, deathLng: place.lng + (rnd() - 0.5) * 0.03,
        regionId: regionId(place.region), bioAr, bioFr, bioEn,
        status: "published" as const, isDemo: true, ...buildSearchColumns(names),
      };
      const recordHash = sha256(JSON.stringify([publicId, names, birth, death, place.ar, bioAr]));
      const [row] = await db.insert(martyrs).values({ ...base, recordHash }).returning({ id: martyrs.id });
      created.push({ id: row.id, place, nameAr: `${first[0]} ${last[0]}` });
    }
  }
  console.log(`fictional martyrs: ${created.length} (expected ${total})`);

  /* ---- fictional monuments ---- */
  for (const def of MONUMENT_DEFS) {
    const place = PLACES.find((p) => p.fr === def.place)!;
    const slug = def.en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const [mo] = await db.insert(monuments).values({
      slug, qrCode: randomCodeDet(), nameAr: def.ar, nameFr: def.fr, nameEn: def.en,
      storyAr: `أُقيم هذا النصب تخليداً لذكرى شهداء ${place.ar} الذين سقطوا خلال الثورة. يجتمع عنده الأهالي كل سنة لإحياء الذكرى. — نصّ وهميّ لأغراض العرض.`,
      storyFr: `Ce mémorial a été érigé à la mémoire des martyrs de ${place.fr} tombés pendant la révolution. Les habitants s'y rassemblent chaque année. — Texte fictif, à des fins de démonstration.`,
      storyEn: `This memorial honours the martyrs of ${place.fr} who fell during the revolution. Residents gather here every year. — Fictional text, for demonstration only.`,
      addressAr: def.addr[0], addressFr: def.addr[1], addressEn: def.addr[2], regionId: regionId(place.region),
      lat: place.lat + (rnd() - 0.5) * 0.008, lng: place.lng + (rnd() - 0.5) * 0.008,
      photo: `/demo/monument-${def.img}.webp`, status: "published", isDemo: true,
    }).returning({ id: monuments.id });
    const linked = created.filter((c) => c.place.fr === def.place);
    if (linked.length) await db.insert(monumentMartyrs).values(linked.map((c) => ({ monumentId: mo.id, martyrId: c.id })));
  }

  /* ---- fictional testimonies: published ones + a review queue for the back office ---- */
  let tCount = 0;
  for (const c of created) {
    if (rnd() > 0.42) continue;
    const t = pickOne(TESTIMONY_TEXTS);
    tCount++;
    const status = tCount % 9 === 0 ? "proposed" : tCount % 13 === 0 ? "in_review" : "published";
    await db.insert(testimonies).values({
      trackingCode: randomCodeDet(), martyrId: c.id, authorName: `${pickOne(FIRST_M)[0]} (اسم وهمي)`, relation: t.rel,
      contact: "", kind: "text", title: `شهادة ${t.rel}`, body: t.ar,
      consentScope: "public", consentAt: new Date("2026-01-14T10:00:00Z"), status, isDemo: true,
    });
  }
  await db.insert(notifications).values({ role: "reviewer", kind: "testimony.new", message: "شهادات جديدة في انتظار المراجعة (بيانات تجريبية)", link: "/admin/testimonies" });

  /* ---- candles ---- */
  for (let i = 0; i < 160; i++) {
    const c = pickOne(created);
    await db.insert(candles).values({
      martyrId: c.id, name: "", message: "", status: "approved",
      createdAt: new Date(Date.now() - Math.floor(rnd() * 20 * 86_400_000)),
    });
  }
  const msgs = ["رحمكم الله، لن ننساكم.", "المجد للشهداء.", "ذكراكم باقية في قلوبنا.", "Paix à leurs âmes.", "We remember."];
  for (const m of msgs) {
    await db.insert(candles).values({ martyrId: pickOne(created).id, name: "زائر", message: m, status: "approved" });
  }
  await db.insert(candles).values({ martyrId: pickOne(created).id, name: "زائرة", message: "رسالة في انتظار المراجعة (تجريبية).", status: "pending" });

  /* ---- timeline ---- */
  for (const e of EVENTS) {
    await db.insert(events).values({
      date: e.date, titleAr: e.ar, titleFr: e.fr, titleEn: e.en,
      regionId: e.region ? regionId(e.region) : null, isDemo: true,
    });
  }

  await logAudit({ action: "seed.demo", summary: `تحميل البيانات التجريبية الوهمية: ${created.length} ملفاً`, details: { martyrs: created.length, monuments: MONUMENT_DEFS.length } });
  console.log("demo data ready (all rows flagged is_demo)");
  await pool.end();
}

/* codes drawn from the seeded PRNG so QR codes stay stable between installs */
function randomCodeDet(len = 8): string {
  const A = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let s = "";
  for (let i = 0; i < len; i++) s += A[Math.floor(rnd() * A.length)];
  return s;
}
void randomCode;

main().catch((e) => { console.error(e); process.exit(1); });
