/**
 * Reading preferences for athar.tn — a small, local, first-class accessibility
 * layer. Nothing here is sent to a server and nothing infers anything about
 * the visitor. Preferences are mapped to documented CSS attribute hooks:
 *
 *   html[data-a11y-text="normal|lg|xl|xxl"]
 *   html[data-a11y-contrast="normal|high"]
 *   html[data-a11y-spacing="normal|comfortable"]
 *   html[data-a11y-links="normal|always"]
 *   html[data-a11y-motion="system|reduce"]
 *
 * The default interface is already accessible; these settings only let a
 * visitor make it more comfortable.
 */

export type A11yTextSize = "normal" | "large" | "larger" | "largest";
export type A11yContrast = "normal" | "high";
export type A11ySpacing = "normal" | "comfortable";
export type A11yLinks = "normal" | "always";
export type A11yMotion = "system" | "reduce";

export type A11ySettings = {
  textSize: A11yTextSize;
  contrast: A11yContrast;
  spacing: A11ySpacing;
  links: A11yLinks;
  motion: A11yMotion;
};

export const A11Y_STORAGE_KEY = "athar_a11y_v1";

/** The retired reading-tools bar stored a single boolean; migrated once, then deleted. */
const LEGACY_LARGE_TEXT_KEY = "athar-large-text";

export const A11Y_DEFAULTS: A11ySettings = {
  textSize: "normal",
  contrast: "normal",
  spacing: "normal",
  links: "normal",
  motion: "system",
};

export const TEXT_SIZE_ATTR: Record<A11yTextSize, string> = {
  normal: "normal",
  large: "lg",
  larger: "xl",
  largest: "xxl",
};

export function normalizeA11y(raw: Partial<A11ySettings> | null | undefined): A11ySettings {
  const size: A11yTextSize[] = ["normal", "large", "larger", "largest"];
  const contrast: A11yContrast[] = ["normal", "high"];
  const spacing: A11ySpacing[] = ["normal", "comfortable"];
  const links: A11yLinks[] = ["normal", "always"];
  const motion: A11yMotion[] = ["system", "reduce"];
  const pick = <T,>(list: T[], value: unknown, fallback: T): T =>
    list.includes(value as T) ? (value as T) : fallback;
  return {
    textSize: pick(size, raw?.textSize, A11Y_DEFAULTS.textSize),
    contrast: pick(contrast, raw?.contrast, A11Y_DEFAULTS.contrast),
    spacing: pick(spacing, raw?.spacing, A11Y_DEFAULTS.spacing),
    links: pick(links, raw?.links, A11Y_DEFAULTS.links),
    motion: pick(motion, raw?.motion, A11Y_DEFAULTS.motion),
  };
}

/** Apply preferences to the document root. Browser only. */
export function applyA11y(settings: A11ySettings) {
  if (typeof document === "undefined") return;
  const d = document.documentElement;
  d.dataset.a11yText = TEXT_SIZE_ATTR[settings.textSize];
  d.dataset.a11yContrast = settings.contrast;
  d.dataset.a11ySpacing = settings.spacing;
  d.dataset.a11yLinks = settings.links;
  d.dataset.a11yMotion = settings.motion;
}

/** Read saved preferences. Safe during SSR (returns defaults). */
export function readA11y(): A11ySettings {
  if (typeof window === "undefined") return A11Y_DEFAULTS;
  try {
    const raw = window.localStorage.getItem(A11Y_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<A11ySettings>) : null;
    const settings = normalizeA11y(parsed);
    if (window.localStorage.getItem(LEGACY_LARGE_TEXT_KEY) === "1") {
      window.localStorage.removeItem(LEGACY_LARGE_TEXT_KEY);
      if (!parsed?.textSize) return { ...settings, textSize: "large" };
    }
    return settings;
  } catch {
    return A11Y_DEFAULTS;
  }
}

/** Persist preferences. Browser only. */
export function saveA11y(settings: A11ySettings) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* private mode or storage disabled: preferences still apply for this visit */
  }
}

/**
 * The no-flash bootstrap inlined in the document head. It runs before paint so
 * a returning visitor never sees a flash of default-size text.
 */
export const A11Y_BOOTSTRAP_SCRIPT = `(function(){try{var s=JSON.parse(localStorage.getItem('${A11Y_STORAGE_KEY}')||'null')||{};var d=document.documentElement;var t={normal:'normal',large:'lg',larger:'xl',largest:'xxl'};var legacy=localStorage.getItem('${LEGACY_LARGE_TEXT_KEY}')==='1';if(legacy)localStorage.removeItem('${LEGACY_LARGE_TEXT_KEY}');if(t[s.textSize])d.dataset.a11yText=t[s.textSize];else if(legacy)d.dataset.a11yText='lg';if(s.contrast==='high'||s.contrast==='normal')d.dataset.a11yContrast=s.contrast;if(s.spacing==='comfortable'||s.spacing==='normal')d.dataset.a11ySpacing=s.spacing;if(s.links==='always'||s.links==='normal')d.dataset.a11yLinks=s.links;if(s.motion==='reduce'||s.motion==='system')d.dataset.a11yMotion=s.motion;}catch(e){}})();`;
