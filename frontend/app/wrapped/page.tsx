import type { Metadata } from "next";
import { preload } from "react-dom";

import WrappedHome from "../components/wrapped/WrappedHome";
import { getApiBase } from "@/lib/site/api";
import { getOverview } from "@/lib/wrapped/api";
import type { Overview } from "@/lib/wrapped/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wrapped · TFMC",
  description: "The season so far, for the server and for you.",
  // The homepage links here, but search engines are not to list it.
  robots: { index: false, follow: false },
};

/** What a signed-out visitor sees, so the page arrives with its title and buttons. The browser asks again as itself. */
async function publicOverview(): Promise<Overview | null> {
  try {
    return await getOverview({ signal: AbortSignal.timeout(1500), cache: "no-store" });
  } catch {
    return null;
  }
}

export default async function WrappedPage() {
  // Asked for with the page, not after its scripts have run.
  for (const path of ["", "/map", "/me"]) {
    preload(`${getApiBase()}/wrapped${path}`, { as: "fetch", crossOrigin: "use-credentials" });
  }
  for (const image of ["vardera.webp", "vardera-height.png"]) preload(`/wrapped/${image}`, { as: "image" });
  return <WrappedHome initial={await publicOverview()} />;
}
