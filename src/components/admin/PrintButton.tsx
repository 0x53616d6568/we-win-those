"use client";
export function PrintButton() {
  return <button type="button" className="a-btn a-btn-primary" onClick={() => window.print()}>طباعة</button>;
}
