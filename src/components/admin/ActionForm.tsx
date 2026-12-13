"use client";
import { createContext, useActionState, useContext, useId, useState, type ReactNode } from "react";
import type { FormAction, FormState } from "./form-state";

const Ctx = createContext<{ state: FormState; pending: boolean }>({ state: {}, pending: false });

/** A <form> bound to a server action, announcing its error / success message to assistive tech. */
export function ActionForm({ action, children, className }: { action: FormAction; children: ReactNode; className?: string }) {
  const [state, formAction, pending] = useActionState(action, {} as FormState);
  return (
    <form action={formAction} className={className} noValidate={false}>
      <div aria-live="polite">
        {state.error && <p role="alert" className="a-alert a-alert-err mb-3">{state.error}</p>}
        {state.ok && <p role="status" className="a-alert a-alert-ok mb-3">{state.ok}</p>}
      </div>
      <Ctx.Provider value={{ state, pending }}>{children}</Ctx.Provider>
    </form>
  );
}

type FieldProps = {
  name: string;
  label: string;
  type?: string;
  defaultValue?: string | number | null;
  required?: boolean;
  hint?: string;
  textarea?: boolean;
  rows?: number;
  ltr?: boolean;
  span?: boolean;
  autoComplete?: string;
  placeholder?: string;
  step?: string;
  minLength?: number;
  maxLength?: number;
  options?: { value: string; label: string }[]; // renders a <select>
  accept?: string;
};

export function Field(p: FieldProps) {
  const { state } = useContext(Ctx);
  const id = useId();
  const err = state.fields?.[p.name];
  const value = state.values?.[p.name] ?? (p.defaultValue == null ? "" : String(p.defaultValue));
  const describedBy = [p.hint ? `${id}-h` : "", err ? `${id}-e` : ""].filter(Boolean).join(" ") || undefined;
  const common = {
    id,
    name: p.name,
    required: p.required,
    "aria-invalid": err ? true : undefined,
    "aria-describedby": describedBy,
    className: `a-input${p.ltr ? " a-ltr" : ""}`,
    dir: p.ltr ? ("ltr" as const) : undefined,
  };
  // the key makes React re-apply defaultValue after a failed submit (React resets uncontrolled forms)
  const key = `${p.name}:${value}`;
  return (
    <div className={`a-field${p.span ? " a-span" : ""}`}>
      <label htmlFor={id} className="a-label">
        {p.label}
        {p.required && <span className="a-req" aria-hidden>*</span>}
      </label>
      {p.options ? (
        <select key={key} {...common} defaultValue={value}>
          {p.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : p.textarea ? (
        <textarea key={key} {...common} rows={p.rows ?? 5} defaultValue={value} maxLength={p.maxLength} placeholder={p.placeholder} />
      ) : p.type === "file" ? (
        <input {...common} type="file" accept={p.accept} />
      ) : (
        <input
          key={key} {...common} type={p.type ?? "text"} defaultValue={p.type === "password" ? undefined : value}
          autoComplete={p.autoComplete} placeholder={p.placeholder} step={p.step} minLength={p.minLength} maxLength={p.maxLength}
        />
      )}
      {p.hint && <span id={`${id}-h`} className="a-hint">{p.hint}</span>}
      {err && <span id={`${id}-e`} className="a-field-error">{err}</span>}
    </div>
  );
}

export function Submit({ children, className = "a-btn a-btn-primary" }: { children: ReactNode; className?: string }) {
  const { pending } = useContext(Ctx);
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending || undefined}>
      {pending ? "جارٍ التنفيذ…" : children}
    </button>
  );
}

/**
 * Destructive actions: the button stays disabled until the exact word is typed.
 * The server action checks the same word again; this is only the guard rail.
 */
export function ConfirmField({ expected, label }: { expected: string; label?: string }) {
  const { pending } = useContext(Ctx);
  const [v, setV] = useState("");
  const id = useId();
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="a-field">
        <label htmlFor={id} className="a-label">
          {label ?? "للتأكيد، اكتب:"} <span className="a-mono">{expected}</span>
        </label>
        <input id={id} name="confirm" className="a-input a-ltr" dir="ltr" autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} />
      </div>
      <button type="submit" className="a-btn a-btn-danger" disabled={pending || v.trim() !== expected}>
        حذف نهائي
      </button>
    </div>
  );
}
