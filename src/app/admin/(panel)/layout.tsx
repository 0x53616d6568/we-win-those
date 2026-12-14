import { requireUser } from "@/lib/auth";
import { can, ROLE_LABEL, type Role } from "@/lib/perms";
import { dashboardCounts } from "@/lib/admin-data";
import { NavLink } from "@/components/admin/NavLink";
import { logoutAction } from "../actions/auth";

export const dynamic = "force-dynamic";

/** Authenticated shell: the sidebar lists only what the user's role allows. */
export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const role = user.role as Role;
  const counts = can(role, "review") ? await dashboardCounts() : null;
  return (
    <div className="a-shell">
      <a href="#a-main" className="a-skip a-btn a-btn-primary">تجاوز إلى المحتوى</a>
      <aside className="a-side">
        <p className="a-brand">أثر</p>
        <p className="a-brand-sub">فضاء الإدارة · مؤسسة فداء</p>
        <nav className="a-nav" aria-label="أقسام الإدارة">
          <NavLink href="/admin" label="لوحة القيادة" />
          {can(role, "records.write") && (
            <>
              <p className="a-nav-title">الملفات</p>
              <NavLink href="/admin/martyrs" label="الشهداء" />
              <NavLink href="/admin/monuments" label="النصب التذكارية" />
              <NavLink href="/admin/events" label="الخط الزمني" />
            </>
          )}
          {can(role, "review") && (
            <>
              <p className="a-nav-title">المراجعة</p>
              <NavLink href="/admin/testimonies" label="الشهادات" count={counts?.t_proposed} />
              <NavLink href="/admin/candles" label="شموع الذكرى" count={counts?.candles_pending} />
              <NavLink href="/admin/outbox" label="الإشعارات المرسلة" />
            </>
          )}
          {(can(role, "users.manage") || can(role, "audit.read") || can(role, "import")) && <p className="a-nav-title">المنظومة</p>}
          {can(role, "users.manage") && <NavLink href="/admin/users" label="المستخدمون والصلاحيات" />}
          {can(role, "audit.read") && <NavLink href="/admin/security" label="مركز الأمن" />}
          {can(role, "audit.read") && <NavLink href="/admin/audit" label="سجل التدقيق" />}
          {can(role, "import") && <NavLink href="/admin/import" label="استيراد المعطيات" />}
          <p className="a-nav-title">الحساب</p>
          <NavLink href="/admin/account" label="حسابي" />
        </nav>
        <div className="a-user">
          <div className="grid">
            <strong>{user.name}</strong>
            <span>{ROLE_LABEL[role] ?? user.role}</span>
          </div>
          <form action={logoutAction}>
            <input type="hidden" name="intent" value="logout" />
            <button type="submit" className="a-btn a-btn-sm w-full">تسجيل الخروج</button>
          </form>
        </div>
      </aside>
      <main id="a-main" tabIndex={-1} className="a-main">{children}</main>
    </div>
  );
}
