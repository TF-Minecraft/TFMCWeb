"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  buttonClass,
  errorClass,
  headingClass,
  inputClass,
  mutedClass,
  pagerClass,
  panelClass,
  quietButtonClass,
} from "@/app/components/admin/ui";
import { cleanMarkdown, copyRich } from "@/lib/admin/redditFormatting";
import { adminErrorMessage } from "@/lib/admin/api";
import {
  claimSubreddit,
  getRun,
  linksMessage,
  redditAdErrorMessage,
  redditImageUrl,
  savePostLink,
  type RedditRun,
  type RunSubreddit,
} from "@/lib/admin/redditAd";

const POLL_MS = 5000;

function message(err: unknown): string {
  return redditAdErrorMessage(err) ?? adminErrorMessage(err);
}

/** The card to show: the one the viewer picked, else the first that nobody has posted or is posting. */
export function nextSubreddit(run: RedditRun, picked: string | null): RunSubreddit | null {
  const open = run.subreddits.filter((sub) => !sub.posted);
  const chosen = open.find((sub) => sub.name === picked);
  if (chosen) return chosen;
  return open.find((sub) => sub.claimed_by === run.viewer) ?? open.find((sub) => !sub.claimed_by) ?? open[0] ?? null;
}

/** Starts the copy inside the tap, so iPhones allow it, and never throws. */
function copy(text: string): Promise<boolean> {
  try {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
  } catch {
    return Promise.resolve(false);
  }
}

function StatusLine({ sub }: { sub: RunSubreddit }) {
  if (sub.posted) {
    return <span className="text-[#b8e0b0]">✓ {sub.posted_by ? `posted by ${sub.posted_by}` : "posted"}</span>;
  }
  if (sub.claimed_by) return <span className="text-[#e8c48a]">{sub.claimed_by} is posting this one</span>;
  return <span className="text-[var(--tfmc-stone)]">not posted yet</span>;
}

function ImagesStep({ run }: { run: RedditRun }) {
  const [files, setFiles] = useState<File[]>([]);
  const [note, setNote] = useState<string | null>(null);

  // The page refreshes every few seconds with a new list; only a real change should download again.
  const imagesKey = JSON.stringify(run.images);

  // Fetched up front: the share sheet must open within the tap, with no download in between.
  useEffect(() => {
    let live = true;
    const images = JSON.parse(imagesKey) as RedditRun["images"];
    Promise.all(
      images.map(async (image) => {
        const res = await fetch(redditImageUrl(image));
        if (!res.ok) throw new Error(`image ${image.id}: ${res.status}`);
        const blob = await res.blob();
        return new File([blob], image.filename, { type: image.content_type });
      }),
    )
      .then((loaded) => {
        if (!live) return;
        setFiles(loaded);
        setNote(null);
      })
      .catch(() => {
        if (!live) return;
        setFiles([]);
        setNote("Couldn’t load the images. Reload the page to try again.");
      });
    return () => {
      live = false;
    };
  }, [imagesKey]);

  async function save() {
    setNote(null);
    const data = { files };
    if (files.length && typeof navigator.canShare === "function" && navigator.canShare(data)) {
      try {
        await navigator.share(data);
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    for (const file of files) {
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    if (!files.length) setNote("The images are still loading. Try again in a moment.");
  }

  if (!run.images.length) return null;
  return (
    <section className={panelClass}>
      <h2 className={headingClass}>1. Save the images</h2>
      <p className={`mt-1 ${mutedClass}`}>Once, before you start. Most subreddits get them; the card says when not.</p>
      <div className="mt-3 flex gap-2 overflow-x-auto">
        {run.images.map((image) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={image.id}
            src={redditImageUrl(image)}
            alt={image.filename}
            className="h-20 w-auto shrink-0 rounded-sm object-cover"
          />
        ))}
      </div>
      <button type="button" className={`mt-3 ${buttonClass}`} onClick={save}>
        Save {run.images.length === 1 ? "the image" : `${run.images.length} images`}
      </button>
      {note ? <p className={`mt-2 ${mutedClass}`}>{note}</p> : null}
    </section>
  );
}

/** A subreddit's own step, such as commenting !approve for its automod. */
function Reminder({ note }: { note: string }) {
  return (
    <p className="mt-4 rounded-sm border border-[#e8c48a] bg-[color-mix(in_srgb,#e8c48a_12%,transparent)] p-3 text-sm text-[var(--tfmc-cream)]">
      <strong className="text-[#e8c48a]">Remember:</strong> {note}
    </p>
  );
}

function PostCard({
  run,
  sub,
  onSaved,
  token,
}: {
  run: RedditRun;
  sub: RunSubreddit;
  token: string | null;
  onSaved: (run: RedditRun, name: string) => void;
}) {
  const [copied, setCopied] = useState<"rich" | "markdown" | "failed" | null>(null);
  const [link, setLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const number = run.subreddits.findIndex((item) => item.name === sub.name) + 1;

  function openReddit() {
    // Copy and open in the same tap: Safari blocks either one after an await.
    const copying = copyRich(sub.body);
    window.open(sub.submit_url, "_blank", "noopener");
    copying.then((ok) => setCopied(ok ? "rich" : "failed"));
    claimSubreddit(token, sub.name, run.id).catch(() => {});
  }

  async function save(url: string) {
    if (!url.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const next = await savePostLink(token, url.trim(), run.id);
      onSaved(next, sub.name);
    } catch (err) {
      setError(message(err));
      setLink(url.trim());
    } finally {
      setSaving(false);
    }
  }

  async function pasteLink() {
    setError(null);
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) {
        await save(text);
        return;
      }
    } catch {
      // No clipboard access: the box below works everywhere.
    }
    setError("Couldn’t read the clipboard. Paste the link in the box instead.");
  }

  return (
    <section className={panelClass} aria-label={`Post to r/${sub.name}`}>
      <p className={mutedClass}>
        {run.images.length ? "2. " : "1. "}Subreddit {number} of {run.total}
      </p>
      <h2 className={`${headingClass} mt-1 text-2xl`}>r/{sub.name}</h2>
      {sub.claimed_by && sub.claimed_by !== run.viewer ? (
        <p className="mt-1 text-sm text-[#e8c48a]">
          {sub.claimed_by} opened this one a moment ago. Check with them first.
        </p>
      ) : null}

      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
        <dt className="text-[var(--tfmc-stone)]">Flair</dt>
        <dd className="text-lg font-semibold text-[var(--tfmc-cream)]">{sub.flair || "None needed"}</dd>
        <dt className="text-[var(--tfmc-stone)]">Images</dt>
        <dd className="text-[var(--tfmc-cream)]">
          {sub.images && run.images.length ? "Add the saved images" : "Text only, no images"}
        </dd>
        <dt className="text-[var(--tfmc-stone)]">Title</dt>
        <dd className="break-words text-[var(--tfmc-cream)]">{sub.title}</dd>
      </dl>
      {sub.note ? <Reminder note={sub.note} /> : null}

      <button type="button" className={`mt-5 w-full py-3 text-base ${buttonClass}`} onClick={openReddit}>
        Copy rich text &amp; open r/{sub.name}
      </button>
      <p className={`mt-2 ${copied === "failed" ? errorClass : mutedClass}`} role="status">
        {copied === "failed"
          ? "Copy failed. Switch to Markdown on Reddit and paste the text below manually."
          : copied === "markdown"
            ? "Markdown copied. Switch to Markdown on Reddit, clear the body, then paste."
            : copied === "rich"
              ? "Rich text copied. Paste into the Reddit Rich Text editor. Check formatting, flair and images before posting."
              : "The title is filled in for you. Paste into the empty Rich Text editor."}
      </p>
      <div className="mt-2 flex flex-wrap gap-3">
        <button
          type="button"
          className={quietButtonClass}
          onClick={() => copyRich(sub.body).then((ok) => setCopied(ok ? "rich" : "failed"))}
        >
          Copy rich text
        </button>
        <button
          type="button"
          className={quietButtonClass}
          onClick={() => copy(cleanMarkdown(sub.body)).then((ok) => setCopied(ok ? "markdown" : "failed"))}
        >
          Copy Markdown
        </button>
        <button type="button" className={quietButtonClass} onClick={() => copy(sub.title)}>
          Copy title
        </button>
      </div>
      {copied === "failed" && (
        <textarea
          readOnly
          aria-label="Markdown to copy"
          className="mt-2 w-full"
          rows={6}
          value={cleanMarkdown(sub.body)}
          onFocus={(event) => event.target.select()}
        />
      )}

      <div className="mt-6 border-t border-[color-mix(in_srgb,var(--tfmc-cream)_12%,transparent)] pt-4">
        <p className="text-sm text-[var(--tfmc-cream)]">After posting: on Reddit tap Share, then Copy link.</p>
        <button
          type="button"
          className={`mt-2 w-full py-3 text-base ${buttonClass}`}
          onClick={pasteLink}
          disabled={saving}
        >
          {saving ? "Saving…" : "Paste link"}
        </button>
        <form
          className="mt-2 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void save(link);
          }}
        >
          <input
            className={`${inputClass} min-w-0 flex-1`}
            aria-label={`Post link for r/${sub.name}`}
            placeholder={`https://www.reddit.com/r/${sub.name}/…`}
            value={link}
            onChange={(e) => setLink(e.target.value)}
            inputMode="url"
          />
          <button type="submit" className={pagerClass} disabled={saving || !link.trim()}>
            Save
          </button>
        </form>
        {error ? (
          <p className={`mt-2 ${errorClass}`} role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}

function LinksMessage({ run }: { run: RedditRun }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const text = linksMessage(run.subreddits);
  return (
    <section className={panelClass}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={headingClass}>Links message</h2>
        <button
          type="button"
          className={pagerClass}
          onClick={() => copy(text).then((ok) => setState(ok ? "copied" : "failed"))}
        >
          {state === "copied" ? "Copied" : "Copy"}
        </button>
      </div>
      <p className={`mt-1 ${mutedClass}`}>For the voting text. The bot also posts it in #bot-feed.</p>
      <pre className="mt-3 whitespace-pre-wrap break-all rounded-sm bg-[color-mix(in_srgb,var(--tfmc-forest)_40%,transparent)] p-3 font-mono text-xs text-[var(--tfmc-cream)]">
        {text}
      </pre>
      {state === "failed" ? (
        <p className={`mt-2 ${errorClass}`} role="alert">
          Couldn’t copy. Select the message above and copy it by hand.
        </p>
      ) : null}
    </section>
  );
}

export default function RedditPostingPage() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [run, setRun] = useState<RedditRun | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const live = useRef(true);

  useEffect(() => {
    live.current = true;
    setToken(new URLSearchParams(window.location.search).get("t"));
    return () => {
      live.current = false;
    };
  }, []);

  // Bumped by every save: a refresh that started before it must not show the older state.
  const generation = useRef(0);

  const load = useCallback(async () => {
    if (token === undefined) return;
    const asked = generation.current;
    try {
      const next = await getRun(token);
      if (live.current && asked === generation.current) {
        setRun(next);
        setError(null);
      }
    } catch (err) {
      if (live.current) setError(message(err));
    }
  }, [token]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  if (error && !run) {
    return (
      <p className={errorClass} role="alert">
        {error}
      </p>
    );
  }
  if (!run) return <p className={mutedClass}>Loading…</p>;

  const current = run.status === "open" ? nextSubreddit(run, picked) : null;

  return (
    <div className="flex flex-col">
      <h1 className="font-[family-name:var(--font-fraunces)] text-3xl text-[var(--tfmc-cream)]">Post the Reddit ad</h1>
      <p className="mt-2 text-[var(--tfmc-stone)]">
        {run.viewer ? `Hi ${run.viewer}. ` : ""}
        {run.posted} of {run.total} posted
        {run.status === "open" ? " · about 25 seconds each" : ""}
      </p>
      {error ? (
        <p className={`mt-2 ${errorClass}`} role="alert">
          Couldn’t refresh: {error} The page shows the last known state.
        </p>
      ) : null}
      {saved ? (
        <p className="mt-2 text-sm text-[#b8e0b0]" role="status">
          r/{saved} saved. Thanks!
        </p>
      ) : null}

      {run.status === "done" ? (
        <p className="mt-6 text-lg text-[#b8e0b0]">All posted. Thank you!</p>
      ) : run.status === "skipped" ? (
        <p className="mt-6 text-lg text-[var(--tfmc-cream)]">{run.skipped_by} chose skip for the week.</p>
      ) : run.status === "replaced" ? (
        <p className="mt-6 text-lg text-[var(--tfmc-cream)]">
          A newer week&apos;s ad replaced this one. Use the newest link from Discord.
        </p>
      ) : null}

      {run.status === "open" ? <ImagesStep run={run} /> : null}
      {current ? (
        <PostCard
          key={current.name}
          run={run}
          sub={current}
          token={token ?? null}
          onSaved={(next, name) => {
            generation.current += 1;
            setRun(next);
            setSaved(name);
            setPicked(null);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      ) : null}

      <section className={panelClass}>
        <h2 className={headingClass}>All subreddits</h2>
        <ul className="mt-3 divide-y divide-[color-mix(in_srgb,var(--tfmc-cream)_10%,transparent)]">
          {run.subreddits.map((sub) => (
            <li key={sub.name} className="flex items-center justify-between gap-3 py-2 text-sm">
              {run.status === "open" && !sub.posted ? (
                <button
                  type="button"
                  className={`text-left ${sub.name === current?.name ? "font-semibold text-[var(--tfmc-accent)]" : "text-[var(--tfmc-cream)]"}`}
                  onClick={() => {
                    setPicked(sub.name);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  r/{sub.name}
                </button>
              ) : (
                <span className="text-[var(--tfmc-cream)]">r/{sub.name}</span>
              )}
              <StatusLine sub={sub} />
            </li>
          ))}
        </ul>
      </section>

      {run.posted ? <LinksMessage run={run} /> : null}
    </div>
  );
}
