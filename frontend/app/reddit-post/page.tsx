import type { Metadata } from "next";

import RedditPostingPage from "@/app/components/reddit/RedditPostingPage";

// Reached from the personal link the Discord bot hands staff each week.
export const metadata: Metadata = {
  title: "Post the Reddit ad · TFMC",
  robots: { index: false, follow: false },
};

export default function RedditPostPage() {
  return (
    <main className="mx-auto min-h-[calc(100dvh-var(--tfmc-header-h))] w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <RedditPostingPage />
    </main>
  );
}
