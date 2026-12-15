import { makeT, type Dict } from "./make";

const dict = {
  title: { ar: "إحصائيات", fr: "Statistiques", en: "Statistics" },
  lede: { ar: "أرقام السجل كما هي اليوم. وراء كل رقم اسم وعائلة.", fr: "Les chiffres du registre à ce jour. Derrière chaque chiffre, un nom et une famille.", en: "The figures of the register as of today. Behind every figure, a name and a family." },
  totMartyrs: { ar: "ملفات الشهداء", fr: "Dossiers de martyrs", en: "Martyr records" },
  totMonuments: { ar: "النصب التذكارية", fr: "Mémoriaux", en: "Memorials" },
  totTestimonies: { ar: "الشهادات المنشورة", fr: "Témoignages publiés", en: "Published testimonies" },
  totCandles: { ar: "شموع الذكرى", fr: "Bougies du souvenir", en: "Memorial candles" },
  byRegion: { ar: "التوزيع حسب الجهة", fr: "Répartition par gouvernorat", en: "Distribution by governorate" },
  byDay: { ar: "التوزيع حسب التاريخ: 17 ديسمبر 2010 – 14 جانفي 2011", fr: "Répartition par date : 17 décembre 2010 – 14 janvier 2011", en: "Distribution by date: 17 December 2010 – 14 January 2011" },
  byAge: { ar: "التوزيع حسب السنّ", fr: "Répartition par âge", en: "Distribution by age" },
  colRegion: { ar: "الجهة", fr: "Gouvernorat", en: "Governorate" },
  colDay: { ar: "اليوم", fr: "Jour", en: "Day" },
  colAge: { ar: "الفئة العمرية", fr: "Tranche d'âge", en: "Age band" },
  colCount: { ar: "العدد", fr: "Nombre", en: "Count" },
  showTable: { ar: "عرض الجدول", fr: "Afficher le tableau", en: "Show the table" },
  years: { ar: "{band} سنة", fr: "{band} ans", en: "{band} years" },
  masked: { ar: "محجوب", fr: "masqué", en: "masked" },
  kAnon: { ar: "حمايةً للخصوصية، لا يُعرض عدد أي فئة عمرية تضمّ أقل من {k} أشخاص.", fr: "Pour protéger la vie privée, l'effectif d'une tranche d'âge de moins de {k} personnes n'est pas affiché.", en: "To protect privacy, the count of any age band with fewer than {k} people is not shown." },
  peak: { ar: "أعلى يوم: {date} ({n})", fr: "Jour le plus élevé : {date} ({n})", en: "Highest day: {date} ({n})" },
  after: { ar: "بعد 14 جانفي 2011: {n}", fr: "Après le 14 janvier 2011 : {n}", en: "After 14 January 2011: {n}" },
  openData: { ar: "البيانات المفتوحة والواجهة البرمجية للباحثين", fr: "Données ouvertes et API pour les chercheurs", en: "Open data and API for researchers" },
  noData: { ar: "لا توجد بيانات بعد.", fr: "Pas encore de données.", en: "No data yet." },
} satisfies Dict;

export const tStats = makeT(dict);
