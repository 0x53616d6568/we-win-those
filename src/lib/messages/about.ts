import { makeT, type Dict } from "./make";

const dict = {
  title: { ar: "عن أثر", fr: "À propos d'Athar", en: "About Athar" },
  kicker: { ar: "المؤسسة والمنهجية", fr: "Institution et méthode", en: "Institution and method" },
  lede: {
    ar: "أثر سجلّ رقمي لذاكرة الثورة التونسية: أسماء وسير وأماكن وأيام، وشهادات عائلات. تشرح هذه الصفحة ما نعرفه، وما لا نعرفه بعد، وكيف تُصحّح المعلومة.",
    fr: "Athar est un registre numérique de la mémoire de la révolution tunisienne : des noms, des récits, des lieux et des jours, et des témoignages de familles. Cette page explique ce que nous savons, ce que nous ignorons encore, et comment une information se corrige.",
    en: "Athar is a digital register of the memory of the Tunisian revolution: names, stories, places and days, and family testimonies. This page explains what we know, what we do not yet know, and how information is corrected.",
  },
  toc: { ar: "محتوى الصفحة", fr: "Sommaire", en: "On this page" },

  statusTitle: { ar: "حالة البيانات: نسخة تجريبية", fr: "État des données : version de démonstration", en: "Data status: demonstration version" },
  statusBody: {
    ar: "كل الأشخاص والأسماء والتواريخ والسير والنصب والأرقام المعروضة في هذه النسخة محتوى توضيحي غير تاريخي. الغرض منه إظهار شكل السجل ووظائفه، لا تقديم حصيلة موثّقة.",
    fr: "Toutes les personnes, tous les noms, dates, récits, mémoriaux et chiffres de cette version sont des contenus illustratifs, non historiques. Ils montrent la forme et le fonctionnement du registre, pas un bilan documenté.",
    en: "Every person, name, date, story, memorial and figure in this version is illustrative, non-historical content. It shows the shape and behaviour of the register, not a documented account.",
  },
  statusRule: {
    ar: "لا ينبغي الاستشهاد بأيّ ملف من هذه النسخة كمصدر تاريخي. تُعلَّم الملفات التجريبية بشارة ظاهرة، وستُستبدل بالبيانات الموثّقة قبل أي إطلاق عام.",
    fr: "Aucun dossier de cette version ne doit être cité comme source historique. Les dossiers de démonstration portent un label visible et seront remplacés par des données documentées avant toute mise en ligne publique.",
    en: "No record in this version should be cited as a historical source. Demonstration records carry a visible label and will be replaced with documented data before any public launch.",
  },

  methodTitle: { ar: "منهجية التوثيق", fr: "Méthode de documentation", en: "Documentation method" },
  methodLede: {
    ar: "نتبع قاعدة واحدة: لا يُنشر ادّعاء تاريخي دون مصدر يمكن ردّه إليه. وحين يختلف المصدران، نوضّح الاختلاف بدل أن نختار أحدها بصمت.",
    fr: "Une règle gouverne le travail : aucun fait historique n'est publié sans une source identifiable. En cas de divergence entre sources, nous exposons le désaccord au lieu d'en choisir une en silence.",
    en: "One rule governs the work: no historical claim is published without an identifiable source. When sources disagree, we show the disagreement instead of silently choosing one.",
  },
  method1Title: { ar: "تحديد النطاق", fr: "Définir le périmètre", en: "Define the scope" },
  method1Body: {
    ar: "من يدخل السجل، وأيّ فترة يغطّي، وكيف تُصنَّف الحالات. تُكتب هذه القواعد قبل جمع المعطيات لا بعدها.",
    fr: "Qui entre dans le registre, quelle période est couverte, comment les cas sont classés. Ces règles s'écrivent avant la collecte, pas après.",
    en: "Who belongs in the register, which period it covers, how cases are classified. These rules are written before collecting data, not after.",
  },
  method2Title: { ar: "مصدر لكل معلومة", fr: "Une source par information", en: "A source for each fact" },
  method2Body: {
    ar: "لكل اسم وتاريخ ومكان مصدر محدّد: وثيقة رسمية، أو سجل مؤسسي، أو شهادة عائلية موثّقة. تُحفظ صيغة الاسم كما وردت في المصدر دون تصحيح صامت.",
    fr: "Chaque nom, date et lieu renvoie à une source précise : document officiel, registre institutionnel ou témoignage familial documenté. L'orthographe de la source est conservée, sans correction silencieuse.",
    en: "Each name, date and place points to a specific source: an official document, an institutional register, or a documented family testimony. The source's spelling is preserved, never silently corrected.",
  },
  method3Title: { ar: "تمييز درجة اليقين", fr: "Distinguer le degré de certitude", en: "Distinguish levels of certainty" },
  method3Body: {
    ar: "الملف الموثّق، والشهادة العائلية، والمعلومة قيد المراجعة، والنموذج التجريبي أربعة أشياء مختلفة. لا يرقّي أيّ إجراء آلي ملفاً إلى «موثّق».",
    fr: "Un dossier documenté, un témoignage familial, une information en cours de vérification et un exemple de démonstration sont quatre choses distinctes. Aucun traitement automatique ne promeut un dossier au statut « documenté ».",
    en: "A documented record, a family testimony, a claim under review, and a demonstration example are four different things. No automated process promotes a record to “documented”.",
  },
  method4Title: { ar: "مراجعة بشرية وأثر للتعديلات", fr: "Relecture humaine et traçabilité", en: "Human review and change history" },
  method4Body: {
    ar: "يراجع كل ادّعاء حسّاس محرّر مؤهّل، وتُحفظ نسخة من التعديلات. تُنشر حدود المعرفة نفسها، لا النتائج وحدها.",
    fr: "Chaque affirmation sensible est relue par un éditeur qualifié, et les modifications sont conservées. Nous publions aussi les limites de notre connaissance, pas seulement les résultats.",
    en: "Every sensitive claim is reviewed by a qualified editor, and changes are kept. We publish the limits of our knowledge as well as the results.",
  },

  sourcesTitle: { ar: "المصادر", fr: "Sources", en: "Sources" },
  sourcesBody: {
    ar: "ستُذكر المصادر في كل ملف على حدة، مع تاريخها وجهة إصدارها. في النسخة التجريبية الحالية لا تُنسب أي معلومة إلى مصدر تاريخي، لأن البيانات نفسها توضيحية.",
    fr: "Les sources seront indiquées dossier par dossier, avec leur date et leur émetteur. Dans la version de démonstration actuelle, aucune information n'est rattachée à une source historique, puisque les données elles-mêmes sont illustratives.",
    en: "Sources will be shown record by record, with their date and issuer. In the current demonstration version, no information is attributed to a historical source, because the data itself is illustrative.",
  },
  sourcesNote: {
    ar: "المصادر المرشّحة للاعتماد — ومنها الوثائق المؤسسية والرسمية وشهادات العائلات — تُدرَس وتُقارَن قبل الاستشهاد بها. لا يُعدّ أيّ مصدر كافياً وحده، ولا يُفترض أنه كامل أو نهائي.",
    fr: "Les sources candidates — documents institutionnels et officiels, témoignages de familles — sont étudiées et recoupées avant d'être citées. Aucune source n'est tenue pour suffisante à elle seule, ni supposée complète ou définitive.",
    en: "Candidate sources — institutional and official documents, family testimonies — are studied and cross-checked before being cited. No single source is treated as sufficient, nor assumed complete or final.",
  },

  correctionsTitle: { ar: "تصحيح معلومة", fr: "Signaler une correction", en: "Report a correction" },
  correctionsBody: {
    ar: "إن وجدت خطأً في اسم أو تاريخ أو مكان، أو كنت من العائلة وتريد تصحيح معلومة أو سحبها، فاكتب إلينا. نريد أن يكون التصحيح سهلاً وسريعاً، لا أن يكون معركة.",
    fr: "Si vous relevez une erreur de nom, de date ou de lieu, ou si vous êtes de la famille et souhaitez corriger ou retirer une information, écrivez-nous. La correction doit être simple et rapide, pas un combat.",
    en: "If you find an error in a name, date or place, or you are family and wish to correct or withdraw information, write to us. Correction should be simple and quick, not a struggle.",
  },
  correctionsCta: { ar: "طرق التواصل والمساهمة", fr: "Comment nous joindre et contribuer", en: "How to reach us and contribute" },
  correctionsPrivacy: { ar: "اقرأ سياسة الخصوصية والموافقة", fr: "Lire la politique de confidentialité et de consentement", en: "Read the privacy and consent policy" },

  accessTitle: { ar: "إمكانية الوصول", fr: "Accessibilité", en: "Accessibility" },
  accessLede: {
    ar: "الواجهة الافتراضية مصمّمة لتكون مقروءة وقابلة للاستعمال دون أي إعداد. إعدادات القراءة إضافة تمنحك مزيداً من التحكّم، لا بديلاً عن أساس سليم.",
    fr: "L'interface par défaut est conçue pour être lisible et utilisable sans réglage. Les préférences de lecture sont un complément qui vous donne plus de contrôle, pas un substitut à une base solide.",
    en: "The default interface is designed to be readable and usable without any settings. Reading preferences are an addition that gives you more control, not a substitute for a sound baseline.",
  },
  accessBody: {
    ar: "زرّ «إمكانية الوصول» ظاهر في كل صفحة. يضبط حجم النص، والتباين العالي، والتباعد المريح، وإبراز الروابط، وتقليل الحركة. التغيير يظهر فوراً ويُحفظ على جهازك وحده.",
    fr: "Le bouton « Accessibilité » est visible sur chaque page. Il règle la taille du texte, le contraste élevé, l'espacement confortable, la mise en évidence des liens et la réduction des animations. Le changement s'applique aussitôt et reste sur votre appareil.",
    en: "The “Accessibility” control is visible on every page. It sets text size, high contrast, comfortable spacing, link emphasis and reduced motion. Changes apply immediately and stay on your device.",
  },
  accessLimit: {
    ar: "نستهدف مستوى WCAG 2.2 AA، ولا نعلن مطابقة كاملة قبل اختبار يدوي بلوحة المفاتيح وقارئ شاشة وتكبير. التقارير الآلية وحدها لا تُثبت إمكانية الوصول.",
    fr: "Nous visons le niveau WCAG 2.2 AA et n'annonçons pas une conformité complète avant des tests manuels au clavier, avec lecteur d'écran et agrandissement. Les audits automatiques seuls ne prouvent pas l'accessibilité.",
    en: "We target WCAG 2.2 AA and do not claim full conformance before manual keyboard, screen-reader and zoom testing. Automated checks alone do not prove accessibility.",
  },

  contactTitle: { ar: "المؤسسة", fr: "L'institution", en: "The institution" },
  contactBody: {
    ar: "يشرف على أثر فريق تحرير وأرشفة، وتُستقبل الشهادات والتصحيحات عبر قنوات التواصل المنشورة في صفحة المساهمة.",
    fr: "Athar est porté par une équipe éditoriale et archivistique ; les témoignages et corrections sont reçus par les canaux indiqués sur la page de contribution.",
    en: "Athar is maintained by an editorial and archival team; testimonies and corrections are received through the channels listed on the contribute page.",
  },
  contactCta: { ar: "صفحة المساهمة والتواصل", fr: "Page de contribution et contact", en: "Contribute and contact" },
} satisfies Dict;

export const tAbout = makeT(dict);
