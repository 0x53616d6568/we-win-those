import { makeT, type Dict } from "./make";

const dict = {
  title: { ar: "النصب التذكارية", fr: "Mémoriaux", en: "Memorials" },
  lede: { ar: "أماكن الذاكرة في الجهات: لكل نصب صفحته، وقصته، وأسماء من يخلّدهم.", fr: "Les lieux de mémoire dans les régions : chaque mémorial a sa page, son histoire et les noms qu'il honore.", en: "Places of memory across the regions: each memorial has its page, its story and the names it honours." },
  filterRegion: { ar: "الجهة", fr: "Gouvernorat", en: "Governorate" },
  filterApply: { ar: "تصفية", fr: "Filtrer", en: "Filter" },
  count: { ar: "{n} نصباً تذكارياً", fr: "{n} mémoriaux", en: "{n} memorials" },
  martyrCount: { ar: "{n} من الشهداء", fr: "{n} martyrs", en: "{n} martyrs" },
  none: { ar: "لا توجد نصب تذكارية مسجّلة في هذه الجهة بعد.", fr: "Aucun mémorial enregistré dans ce gouvernorat pour le moment.", en: "No memorial is recorded in this governorate yet." },
  eyebrow: { ar: "نصب تذكاري", fr: "Mémorial", en: "Memorial" },
  youAreHere: { ar: "أنت الآن أمام هذا النصب", fr: "Vous êtes devant ce mémorial", en: "You are standing before this memorial" },
  namesTitle: { ar: "الشهداء الذين يخلّدهم هذا النصب", fr: "Les martyrs honorés par ce mémorial", en: "The martyrs this memorial honours" },
  noNames: { ar: "لم تُربط أسماء بهذا النصب بعد.", fr: "Aucun nom n'est encore rattaché à ce mémorial.", en: "No names are linked to this memorial yet." },
  storyTitle: { ar: "قصة النصب", fr: "L'histoire du mémorial", en: "The story of the memorial" },
  whereTitle: { ar: "الموقع", fr: "Emplacement", en: "Location" },
  address: { ar: "العنوان", fr: "Adresse", en: "Address" },
  coords: { ar: "الإحداثيات", fr: "Coordonnées", en: "Coordinates" },
  directions: { ar: "الاتجاهات على خريطة OpenStreetMap", fr: "Itinéraire sur OpenStreetMap", en: "Directions on OpenStreetMap" },
  startWalk: { ar: "ابدأ السير في الذاكرة من هنا", fr: "Commencer la marche de la mémoire ici", en: "Start the memory walk from here" },
  allMonuments: { ar: "كل النصب التذكارية", fr: "Tous les mémoriaux", en: "All memorials" },
  photoAlt: { ar: "صورة {name}", fr: "Photo : {name}", en: "Photo: {name}" },
  demoPhoto: { ar: "صورة مولّدة لأغراض العرض", fr: "Image générée à des fins de démonstration", en: "Generated image, for demonstration only" },
} satisfies Dict;

export const tMonuments = makeT(dict);
