import Link from "next/link";

export default function NotFound() {
  return (
    <div className="page-narrow py-28 text-center">
      <p className="display text-6xl text-flame">٤٠٤</p>
      <h1 className="display display-l mt-4">الصفحة غير موجودة · Page introuvable · Page not found</h1>
      <p className="lede mt-3">لم نعثر على ما تبحث عنه في السجل.</p>
      <Link href="/" className="btn btn-primary mt-8">أثر</Link>
    </div>
  );
}
