import Link from "next/link";

import UpdatesStaffTools from "@/app/components/updates/UpdatesStaffTools";
import { PostArticle, WeekSections } from "@/app/components/updates/WeekArchiveList";
import type { WeekIndexEntry, WeekNotes } from "@/lib/patchnotes/notes";
import { parsePost } from "@/lib/patchnotes/post";

const weekButtonClass =
  "flex w-full flex-col items-start gap-1 rounded-sm border border-[color-mix(in_srgb,var(--tfmc-cream)_35%,transparent)] bg-transparent px-6 py-4 text-left text-sm text-[var(--tfmc-cream)] transition-colors hover:border-[var(--tfmc-cream)] hover:bg-[color-mix(in_srgb,var(--tfmc-cream)_8%,transparent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tfmc-cream)]";

export default function UpdatesPageView({
  weeks,
  unavailable = false,
}: {
  weeks: readonly WeekIndexEntry[];
  unavailable?: boolean;
}) {
  return (
    <main className="mx-auto min-h-[calc(100dvh-var(--tfmc-header-h))] max-w-3xl px-6 py-16">
      <h1 className="font-[family-name:var(--font-fraunces)] text-4xl text-[var(--tfmc-cream)]">Updates</h1>
      <UpdatesStaffTools />

      {unavailable ? (
        <p className="mt-10 text-[var(--tfmc-stone)]">Patch notes are unavailable right now.</p>
      ) : weeks.length > 0 ? (
        <nav className="mt-10 flex flex-col gap-3" aria-label="Patch notes by week">
          {weeks.map((notes) => (
            <Link key={notes.week} href={`/updates/${notes.week}`} className={weekButtonClass}>
              <span className="flex w-full flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold tracking-wide">{notes.title ?? notes.label}</span>
                {notes.title ? (
                  <span className="text-xs font-normal text-[var(--tfmc-stone)]">{notes.label}</span>
                ) : null}
              </span>
              {notes.lead ? (
                <span className="line-clamp-2 text-xs font-normal leading-relaxed text-[var(--tfmc-stone)]">
                  {notes.lead}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
      ) : (
        <p className="mt-10 text-[var(--tfmc-stone)]">Nothing has been published yet.</p>
      )}
    </main>
  );
}

export function WeekPageView({ notes, unavailable = false }: { notes: WeekNotes | null; unavailable?: boolean }) {
  const parsedPost = notes?.post ? parsePost(notes.post.messages) : null;
  const heading = parsedPost?.title ?? notes?.label ?? "";
  const subheading = parsedPost?.subtitle ?? null;
  const dateLine = parsedPost?.title ? (parsedPost.weekLine ?? notes?.label ?? null) : null;

  return (
    <main className="mx-auto min-h-[calc(100dvh-var(--tfmc-header-h))] max-w-3xl px-6 py-16">
      <Link
        href="/updates"
        className="inline-flex items-center rounded-sm border border-[color-mix(in_srgb,var(--tfmc-cream)_35%,transparent)] bg-transparent px-4 py-2 text-sm font-semibold tracking-wide text-[var(--tfmc-cream)] transition-colors hover:border-[var(--tfmc-cream)] hover:bg-[color-mix(in_srgb,var(--tfmc-cream)_8%,transparent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tfmc-cream)]"
      >
        All updates
      </Link>
      {unavailable ? (
        <p className="mt-10 text-[var(--tfmc-stone)]">Patch notes are unavailable right now.</p>
      ) : notes ? (
        <>
          <h1 className="mt-8 font-[family-name:var(--font-fraunces)] text-4xl text-[var(--tfmc-cream)]">{heading}</h1>
          {subheading ? (
            <p className="mt-2 font-[family-name:var(--font-fraunces)] text-xl text-[var(--tfmc-cream)]">
              {subheading}
            </p>
          ) : null}
          {dateLine ? <p className="mt-2 text-sm text-[var(--tfmc-stone)]">{dateLine}</p> : null}
          {notes.post ? (
            <PostArticle post={notes.post} fallbackBullets={notes.bullets} />
          ) : (
            <WeekSections bullets={notes.bullets} />
          )}
        </>
      ) : null}
    </main>
  );
}
