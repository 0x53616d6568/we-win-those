"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { announceMenuOpen, onOtherMenuOpen } from "@/lib/menus";

/**
 * A native <details> menu that behaves like one: Escape closes it and returns
 * focus, clicking outside or opening another header menu closes it, and
 * following a link inside closes it.
 */
export function NavDisclosure({ children, className }: { children: ReactNode; className: string }) {
  const owner = useId();
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = () => {
      if (ref.current) ref.current.open = false;
    };
    const unsubscribe = onOtherMenuOpen(owner, close);
    const onPointer = (event: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", onPointer);
    return () => {
      unsubscribe();
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [owner]);

  return (
    <details
      ref={ref}
      className={className}
      onToggle={event => {
        if (event.currentTarget.open) announceMenuOpen(owner);
      }}
      onKeyDown={event => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.preventDefault();
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false;
        }
      }}
      onClick={event => {
        if (event.target instanceof Element && event.target.closest("a")) event.currentTarget.open = false;
      }}
    >
      {children}
    </details>
  );
}
