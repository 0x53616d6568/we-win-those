/**
 * One header menu open at a time. Each menu (language, accessibility, the
 * navigation disclosures) announces itself when it opens; every other menu
 * listening closes, so panels never stack on top of each other.
 */
const EVENT = "athar:menu-open";

export function announceMenuOpen(owner: string) {
  window.dispatchEvent(new CustomEvent<string>(EVENT, { detail: owner }));
}

/** Calls `close` whenever a different menu opens. Returns the unsubscribe function. */
export function onOtherMenuOpen(owner: string, close: () => void): () => void {
  const handler = (event: Event) => {
    if ((event as CustomEvent<string>).detail !== owner) close();
  };
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}
