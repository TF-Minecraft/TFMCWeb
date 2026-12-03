"use client";

import { type FormEvent, useRef, useState } from "react";

import { adminErrorMessage } from "@/lib/admin/api";
import {
  deleteRedditImage,
  linksMessage,
  redditAdErrorMessage,
  redditImageUrl,
  saveRedditAd,
  uploadRedditImage,
  type RedditAd,
  type RedditImage,
  type RedditSubreddit,
} from "@/lib/admin/redditAd";
import { formatLocal } from "@/lib/skins/formatTime";
import {
  buttonClass,
  errorClass,
  headingClass,
  inputClass,
  mutedClass,
  panelClass,
  pagerClass,
  quietButtonClass,
  rowClass,
} from "./ui";

type Row = Pick<RedditSubreddit, "name" | "title" | "flair" | "post_url">;

function message(err: unknown): string {
  return redditAdErrorMessage(err) ?? adminErrorMessage(err);
}

function toRows(ad: RedditAd): Row[] {
  return ad.subreddits.map(({ name, title, flair, post_url }) => ({
    name,
    title,
    flair,
    post_url,
  }));
}

function kilobytes(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const labelClass = "text-xs font-semibold uppercase tracking-wider text-[var(--tfmc-stone)]";

export default function RedditAdEditor({ initial }: { initial: RedditAd }) {
  const [saved, setSaved] = useState(initial);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [rows, setRows] = useState<Row[]>(toRows(initial));
  const [images, setImages] = useState<RedditImage[]>(initial.images);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const dirty =
    enabled !== saved.enabled ||
    title !== saved.title ||
    body !== saved.body ||
    JSON.stringify(rows) !== JSON.stringify(toRows(saved));

  function edit(index: number, field: keyof Row, value: string) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
    setNotice(null);
  }

  function move(index: number, by: number) {
    setRows((current) => {
      const next = [...current];
      const [row] = next.splice(index, 1);
      next.splice(index + by, 0, row);
      return next;
    });
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const ad = await saveRedditAd({
        enabled,
        title,
        body,
        subreddits: rows
          .filter((row) => row.name.trim())
          .map((row) => {
            const name = row.name.trim().replace(/^\/?r\//i, "");
            const loaded = saved.subreddits.find((sub) => sub.name.toLowerCase() === name.toLowerCase());
            // Send a link only when staff changed it, so a save never undoes one the bot recorded meanwhile.
            const post_url = loaded && loaded.post_url === row.post_url ? undefined : row.post_url;
            return { name, title: row.title, flair: row.flair, ...(post_url === undefined ? {} : { post_url }) };
          }),
      });
      setSaved(ad);
      setEnabled(ad.enabled);
      setTitle(ad.title);
      setBody(ad.body);
      setRows(toRows(ad));
      setNotice("Saved. The bot uses it from the next post.");
    } catch (err) {
      setError(message(err));
    } finally {
      setSaving(false);
    }
  }

  async function onUpload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    setImageError(null);
    try {
      for (const file of Array.from(files)) {
        const image = await uploadRedditImage(file);
        setImages((current) => [...current, image]);
      }
    } catch (err) {
      setImageError(message(err));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function onRemoveImage(image: RedditImage) {
    setImageError(null);
    try {
      await deleteRedditImage(image.id);
      setImages((current) => current.filter((item) => item.id !== image.id));
    } catch (err) {
      setImageError(message(err));
    }
  }

  async function onCopyLinks() {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(linksMessage(saved.subreddits));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setCopyError(true);
    }
  }

  return (
    <>
      <form className={panelClass} onSubmit={onSave}>
        {/* Locked while saving, so the saved copy that comes back can't overwrite later typing. */}
        <fieldset disabled={saving} className="m-0 min-w-0 border-0 p-0">
          <h2 className={headingClass}>Weekly Reddit ad</h2>
          <p className={`mt-1 ${mutedClass}`}>
            Every week the Discord bot posts this ad to #bot-feed with a button for each subreddit. Any staff member
            opens a button, posts on Reddit, and pastes the link back. The bot then posts the links message for the
            voting text.
          </p>
          {saved.updated_at ? (
            <p className={`mt-1 ${mutedClass}`}>
              Last saved {formatLocal(saved.updated_at)}
              {saved.updated_by ? ` by ${saved.updated_by}` : ""}.
            </p>
          ) : null}

          <label className="mt-5 flex items-center gap-2 text-sm text-[var(--tfmc-cream)]">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            Post it every week
          </label>

          <label className="mt-5 flex flex-col gap-1">
            <span className={labelClass}>Title</span>
            <input
              className={inputClass}
              value={title}
              maxLength={300}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="TFMC | Roleplay | Vanilla | Whitelist | Medieval fantasy"
            />
          </label>

          <div className="mt-4 flex flex-col gap-1">
            <label className="flex flex-col gap-1">
              <span className={labelClass}>Text (Reddit markdown)</span>
              <textarea
                className={`${inputClass} min-h-[18rem] font-mono`}
                value={body}
                maxLength={40000}
                onChange={(e) => setBody(e.target.value)}
              />
            </label>
            <span className={`${mutedClass} text-xs`}>{body.length.toLocaleString()} characters</span>
          </div>

          <div className="mt-6">
            <h3 className={labelClass}>Subreddits</h3>
            <p className={`mt-1 ${mutedClass}`}>
              Own title is only for subreddits that want a different title format. The post link is updated by the bot
              when staff paste a new one.
            </p>
            <ul className={`mt-2 ${rowClass}`}>
              {rows.map((row, index) => (
                <li key={index} className="grid gap-2 py-3 sm:grid-cols-[10rem_1fr_7rem_auto] sm:items-start">
                  <input
                    className={inputClass}
                    aria-label={`Subreddit ${index + 1}`}
                    value={row.name}
                    placeholder="mcservers"
                    onChange={(e) => edit(index, "name", e.target.value)}
                  />
                  <div className="flex flex-col gap-2">
                    <input
                      className={inputClass}
                      aria-label={`Own title for subreddit ${index + 1}`}
                      value={row.title}
                      maxLength={300}
                      placeholder="Own title (optional)"
                      onChange={(e) => edit(index, "title", e.target.value)}
                    />
                    <input
                      className={`${inputClass} font-mono text-xs sm:text-xs`}
                      aria-label={`Post link for subreddit ${index + 1}`}
                      value={row.post_url}
                      placeholder="Latest post link"
                      onChange={(e) => edit(index, "post_url", e.target.value)}
                    />
                  </div>
                  <input
                    className={inputClass}
                    aria-label={`Flair for subreddit ${index + 1}`}
                    value={row.flair}
                    maxLength={64}
                    placeholder="Flair"
                    onChange={(e) => edit(index, "flair", e.target.value)}
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className={pagerClass}
                      disabled={index === 0}
                      onClick={() => move(index, -1)}
                      aria-label="Move up"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className={pagerClass}
                      disabled={index === rows.length - 1}
                      onClick={() => move(index, 1)}
                      aria-label="Move down"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className={quietButtonClass}
                      onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className={`mt-2 ${pagerClass}`}
              disabled={rows.length >= 20}
              onClick={() => setRows((current) => [...current, { name: "", title: "", flair: "", post_url: "" }])}
            >
              Add subreddit
            </button>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button type="submit" className={buttonClass} disabled={saving || !dirty}>
              {saving ? "Saving…" : "Save"}
            </button>
            {notice ? (
              <span className={mutedClass} role="status">
                {notice}
              </span>
            ) : null}
            {error ? (
              <span className={errorClass} role="alert">
                {error}
              </span>
            ) : null}
          </div>
        </fieldset>
      </form>

      <section className={panelClass}>
        <h2 className={headingClass}>Images</h2>
        <p className={`mt-1 ${mutedClass}`}>
          Attached to the bot&apos;s post so staff can save them and add them on Reddit. Up to 10, 8 MB each. Saved as
          soon as they upload.
        </p>
        {images.length ? (
          <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {images.map((image) => (
              <li key={image.id} className="flex flex-col gap-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={redditImageUrl(image)}
                  alt={image.filename}
                  className="aspect-video w-full rounded-sm object-cover"
                />
                <span className="truncate text-xs text-[var(--tfmc-cream)]">{image.filename}</span>
                <span className="flex justify-between text-xs text-[var(--tfmc-stone)]">
                  {kilobytes(image.bytes)}
                  <button type="button" className={quietButtonClass} onClick={() => onRemoveImage(image)}>
                    Remove
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={`mt-3 ${mutedClass}`}>No images.</p>
        )}
        <label className={`mt-4 ${pagerClass} inline-flex cursor-pointer`}>
          {uploading ? "Uploading…" : "Add images"}
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            multiple
            className="sr-only"
            disabled={uploading || images.length >= 10}
            onChange={(e) => onUpload(e.target.files)}
          />
        </label>
        {imageError ? (
          <p className={`mt-2 ${errorClass}`} role="alert">
            {imageError}
          </p>
        ) : null}
      </section>

      <section className={panelClass}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={headingClass}>Links message</h2>
          <button type="button" className={pagerClass} onClick={onCopyLinks}>
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <p className={`mt-1 ${mutedClass}`}>The latest post links, as the bot posts them for the voting text.</p>
        <pre className="mt-3 whitespace-pre-wrap break-all rounded-sm bg-[color-mix(in_srgb,var(--tfmc-forest)_40%,transparent)] p-3 font-mono text-xs text-[var(--tfmc-cream)]">
          {linksMessage(saved.subreddits)}
        </pre>
        {copyError ? (
          <p className={`mt-2 ${errorClass}`} role="alert">
            Couldn’t copy. Select the message above and copy it by hand.
          </p>
        ) : null}
      </section>
    </>
  );
}
