import { makeT, type Dict } from "./make";

const dict = {
  title: { ar: "جدار الأسماء", fr: "Le mur des noms", en: "The wall of names" },
  lede: {
    ar: "كلّ اسمٍ يدخل السجلّ يُنقش على هذا الجدار، بالخطّ الكوفي الذي حُفرت به نقوش القيروان. الأسماء مرتّبة حسب يوم الاستشهاد.",
    fr: "Chaque nom qui entre dans le registre est gravé sur ce mur, dans l'écriture coufique des inscriptions de Kairouan. Les noms suivent l'ordre des jours où ils sont tombés.",
    en: "Every name that enters the register is carved on this wall, in the Kufic script of the Kairouan inscriptions. Names follow the order of the days on which they fell.",
  },
  count: { ar: "{n} اسماً منقوشاً", fr: "{n} noms gravés", en: "{n} names carved" },
  skip: { ar: "تخطَّ الجدار", fr: "Passer le mur", en: "Skip the wall" },
  fresh: { ar: "نُقش حديثاً", fr: "Gravé récemment", en: "Newly carved" },
  recentTitle: { ar: "آخر الأسماء المنقوشة", fr: "Derniers noms gravés", en: "Most recently carved" },
  recentLede: {
    ar: "حين يُضاف اسم إلى السجلّ، يُنقش على الجدار ويظهر هنا أوّلاً.",
    fr: "Quand un nom est ajouté au registre, il est gravé sur le mur et apparaît d'abord ici.",
    en: "When a name is added to the register, it is carved on the wall and appears here first.",
  },
  openWall: { ar: "انظر الجدار كاملاً", fr: "Voir le mur en entier", en: "See the whole wall" },
  onWall: { ar: "الاسم على الجدار", fr: "Le nom sur le mur", en: "The name on the wall" },
  onWallBody: {
    ar: "هذا الاسم منقوش على جدار الأسماء مع {n} اسماً آخر.",
    fr: "Ce nom est gravé sur le mur des noms avec {n} autres.",
    en: "This name is carved on the wall of names with {n} others.",
  },
  findOnWall: { ar: "اعثر عليه في الجدار", fr: "Le retrouver sur le mur", en: "Find it on the wall" },
  hint: {
    ar: "اختر اسماً لتفتح ملفّه.",
    fr: "Choisissez un nom pour ouvrir son dossier.",
    en: "Choose a name to open its record.",
  },
  enter: { ar: "ادخل إلى جدار الأسماء", fr: "Entrer dans le mur des noms", en: "Enter the wall of names" },
  enterLede: {
    ar: "كلّ اسم في السجلّ منقوش على جدار من حجر.",
    fr: "Chaque nom du registre est gravé sur un mur de pierre.",
    en: "Every name in the register is carved on a stone wall.",
  },
  undated: { ar: "تاريخ غير موثّق", fr: "Date non documentée", en: "Date not documented" },
  demoPlaque: { ar: "قائمة رمزية – أسماء تجريبية", fr: "Liste symbolique – noms de démonstration", en: "Symbolic list – demonstration names" },
} satisfies Dict;

export const tWall = makeT(dict);
