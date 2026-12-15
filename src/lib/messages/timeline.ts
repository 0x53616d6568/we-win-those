import { makeT, type Dict } from "./make";

const dict = {
  title: { ar: "رحلة الذاكرة", fr: "Parcours de la mémoire", en: "Memory journey" },
  kicker: { ar: "2010—2011 · تسعة وعشرون يوماً", fr: "2010—2011 · vingt-neuf jours", en: "2010—2011 · twenty-nine days" },
  lede: { ar: "تسعة وعشرون يوماً، من 17 ديسمبر 2010 إلى 14 جانفي 2011: الأحداث، والشهداء الذين سقطوا في كلّ يوم.", fr: "Vingt-neuf jours, du 17 décembre 2010 au 14 janvier 2011 : les événements et les martyrs tombés chaque jour.", en: "Twenty-nine days, from 17 December 2010 to 14 January 2011: the events, and the martyrs who fell each day." },
  demoNote: { ar: "محتوى تجريبي: نصوص الأحداث تُراجعها مؤسسة فداء قبل النشر.", fr: "Contenu de démonstration : les textes des événements sont validés par la Fondation Fidaa avant publication.", en: "Demonstration content: event texts are validated by the Fidaa Foundation before publication." },
  shape: { ar: "الأيام التسعة والعشرون في نظرة", fr: "Les vingt-neuf jours en un regard", en: "The twenty-nine days at a glance" },
  dayCount: { ar: "{date}: {n} شهيداً", fr: "{date} : {n} martyrs", en: "{date}: {n} martyrs" },
  fell: { ar: "{n} شهيداً في هذا اليوم", fr: "{n} martyrs ce jour-là", en: "{n} martyrs on this day" },
  fellOne: { ar: "شهيد واحد في هذا اليوم", fr: "Un martyr ce jour-là", en: "One martyr on this day" },
  seeDay: { ar: "شهداء هذا اليوم في السجل", fr: "Les martyrs de ce jour dans le registre", en: "This day's martyrs in the register" },
  seeRegion: { ar: "شهداء {region}", fr: "Martyrs de {region}", en: "Martyrs of {region}" },
  dayN: { ar: "اليوم {n}", fr: "Jour {n}", en: "Day {n}" },
  noEvent: { ar: "لا حدث موثّق لهذا اليوم.", fr: "Aucun événement documenté ce jour-là.", en: "No documented event for this day." },
  after: { ar: "بعد 14 جانفي 2011: {n}", fr: "Après le 14 janvier 2011 : {n}", en: "After 14 January 2011: {n}" },
  total: { ar: "المجموع خلال الفترة: {n}", fr: "Total sur la période : {n}", en: "Total over the period: {n}" },
} satisfies Dict;

export const tTimeline = makeT(dict);
