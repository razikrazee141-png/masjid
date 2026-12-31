import Link from "next/link";

export default function NotFound() {
  return (
    <main className="teal-wash flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 text-center">
        <h1 className="text-xl font-bold text-slate-900">Page not found</h1>
        <p className="text-slate-700">It may have been removed, or the link is wrong.</p>
        <Link
          href="/dashboard"
          className="flex h-12 items-center justify-center rounded-full bg-teal-700 font-semibold text-white hover:bg-teal-800"
        >
          Go to home
        </Link>
      </div>
    </main>
  );
}
