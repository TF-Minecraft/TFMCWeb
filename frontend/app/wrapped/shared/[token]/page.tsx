import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";

import SharedPage from "@/app/components/wrapped/SharedPage";
import { getSharedPage, WrappedError } from "@/lib/wrapped/api";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

const load = cache(async (token: string) => {
  try {
    return await getSharedPage(token);
  } catch (err) {
    if (err instanceof WrappedError && err.status === 404) return null;
    if (err instanceof WrappedError && err.status === 503) return "maintenance" as const;
    throw err;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load((await params).token);
  if (!found || found === "maintenance") return { title: "Wrapped · TFMC" };
  const { page, edition } = found;
  return {
    title: `${page.name} · TFMC Wrapped`,
    description: `${page.archetype.title}. ${edition.title} on TFMC.`,
    // Shared by link only: search engines should not list players.
    robots: { index: false, follow: false },
  };
}

export default async function Page({ params }: Props) {
  const found = await load((await params).token);
  if (found === "maintenance") {
    return (
      <p className="px-6 py-24 text-center text-xl">
        Players’ pages are down for maintenance. Please come back in a while.
      </p>
    );
  }
  if (!found) notFound();
  return <SharedPage edition={found.edition} page={found.page} />;
}
