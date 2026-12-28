import Link from "next/link";

import { getOverview } from "@/lib/wrapped/api";

/** The way to Wrapped, there only while everyone may see the server's page. */
export default async function WrappedButton() {
  // Asked without a session, so this is what a visitor would get: a refusal while it is unreleased or down.
  const overview = await getOverview({ signal: AbortSignal.timeout(1500), next: { revalidate: 60 } }).catch(() => null);
  if (!overview?.server) return null;
  return (
    <Link
      href="/wrapped"
      className="animate-hub-fade-delay mt-6 inline-flex min-h-11 items-center rounded bg-[#f2b21c] px-5 font-bold text-[var(--tfmc-forest-deep)] transition-colors hover:bg-[#ffc742] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tfmc-cream)]"
    >
      TFMC Wrapped: {overview.edition.title.toLowerCase()}
    </Link>
  );
}
