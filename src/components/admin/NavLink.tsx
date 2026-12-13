"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, label, count }: { href: string; label: string; count?: number }) {
  const path = usePathname() ?? "";
  const active = href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`);
  return (
    <Link href={href} aria-current={active ? "page" : undefined}>
      <span>{label}</span>
      {count ? <span className="a-count" aria-label={`${count} في الانتظار`}>{count}</span> : null}
    </Link>
  );
}
