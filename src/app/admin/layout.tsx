import type { Metadata, Viewport } from "next";
import "../globals.css";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "أثر — فضاء الإدارة", template: "%s — إدارة أثر" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

/** Root layout of the back office: Arabic, right-to-left, light work theme (admin.css). */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="admin">{children}</body>
    </html>
  );
}
