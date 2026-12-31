import { LoaderCircle } from "lucide-react";

/** Shown while a page's records are being read. */
export function PageLoading() {
  return (
    <div
      role="status"
      className="teal-wash flex min-h-screen flex-col items-center justify-center gap-3 text-teal-800"
    >
      <LoaderCircle className="h-8 w-8 animate-spin motion-reduce:animate-none" />
      <p className="font-medium">Loading…</p>
    </div>
  );
}
