"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { movedSectionTarget } from "@/app/wiki/data/moved-sections";

/**
 * Forwards old links to a guide section that now lives on another page. It runs
 * when a page opens, by link or directly, and when only the part after `#` changes.
 * The old address is replaced in the history, so Back skips it.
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
    window.addEventListener("hashchange", forward);
    return () => window.removeEventListener("hashchange", forward);
  }, [pathname, router]);

  return null;
}
