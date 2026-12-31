"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { movedSectionTarget } from "@/app/wiki/data/moved-sections";

/**
 * Forwards old links to a guide section that now lives on another page. It runs
 * when a page opens, by link or directly, and when only the part after `#` changes.
 * The old address is replaced in the history, so Back skips it. A click on an old
 * link goes straight to the new address: Next.js changes the part after `#` on the
 * same page without a `hashchange` event.
 */
export default function WikiMovedSections() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const forward = () => {
      const target = movedSectionTarget(window.location.pathname, window.location.hash);
      if (target) router.replace(target);
    };
    forward();
    const followLink = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const link = (event.target as Element | null)?.closest?.("a");
      if (!link || link.origin !== window.location.origin || (link.target && link.target !== "_self")) return;
      const target = movedSectionTarget(link.pathname, link.hash);
      if (!target) return;
      event.preventDefault();
      router.push(target);
    };
    window.addEventListener("hashchange", forward);
    document.addEventListener("click", followLink, true);
    return () => {
      window.removeEventListener("hashchange", forward);
      document.removeEventListener("click", followLink, true);
    };
  }, [pathname, router]);

  return null;
}
