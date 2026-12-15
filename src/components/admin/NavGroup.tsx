"use client";

import { useId, useRef, useState, type ReactNode } from "react";

export function NavGroup({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <div
      className="a-nav-group"
      onKeyDown={event => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        className="a-nav-title"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(value => !value)}
      >
        {label}
        <span className="a-nav-chevron" aria-hidden="true" />
      </button>
      <div id={id} hidden={!open}>{children}</div>
    </div>
  );
}
