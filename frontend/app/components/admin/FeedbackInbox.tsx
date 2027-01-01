"use client";

import { useRef, useState } from "react";

import { adminErrorMessage } from "@/lib/admin/api";
import {
  KIND_LABELS,
  TEXT_MAX,
  closeFeedback,
  formatDay,
  getInboxMessage,
  listInbox,
  replyToFeedback,
  type InboxMessage,
  type InboxRow,
} from "@/lib/feedback/api";
import {
  badgeClass,
  buttonClass,
  errorClass,
  headingClass,
  inputClass,
  mutedClass,
  pagerClass,
  panelClass,
  quietButtonClass,
  rowClass,
} from "./ui";

const STATUS: Record<InboxRow["status"], { label: string; tone: string }> = {
  waiting: { label: "Needs a reply", tone: "bg-[#5a4a2a] text-[#f0e0b0]" },
  open: { label: "Open", tone: "bg-[#2a4a2e] text-[#b8e0b0]" },
  closed: {
    label: "Closed",
    tone: "bg-[color-mix(in_srgb,var(--tfmc-cream)_12%,transparent)] text-[var(--tfmc-mist)]",
  },
  spam: { label: "Spam", tone: "bg-[#5a2a2a] text-[#f0c0c0]" },
};

function Status({ status }: { status: InboxRow["status"] }) {
  return <span className={`${badgeClass} w-fit ${STATUS[status].tone}`}>{STATUS[status].label}</span>;
}

function sender(message: InboxMessage): string {
  if (message.sender_kind === "anonymous") return "Anonymous";
  return `${message.sender_name} (${message.sender_kind === "linked" ? "linked account" : "not verified"})`;
}

function entryName(message: InboxMessage, index: number): string {
  const entry = message.entries[index];
  if (entry.from === "staff") return entry.name ?? "Staff";
  if (index === 0) return sender(message);
  // Whoever holds the code can answer, so a later answer never counts as the linked player.
  return message.sender_kind === "anonymous" ? "Anonymous" : "Sent with the reply code (not verified)";
}

function Message({ message, onChange }: { message: InboxMessage; onChange: (next: InboxMessage) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(work: () => Promise<InboxMessage>) {
    setBusy(true);
    setError(null);
    try {
      onChange(await work());
      setText("");
    } catch (err) {
      setError(adminErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={panelClass} aria-label="Message">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className={headingClass}>{KIND_LABELS[message.kind]}</h2>
        <Status status={message.status} />
      </div>
      <p className={`mt-1 ${mutedClass}`}>
        {sender(message)} · {formatDay(message.sent_on)} ·{" "}
        {message.audience === "all" ? "Sent to all staff" : "Sent to picked staff only"}
      </p>
      {message.place ? <p className="mt-3 break-words text-sm">Where: {message.place}</p> : null}
      {message.steps ? <p className="mt-2 whitespace-pre-wrap break-words text-sm">Steps: {message.steps}</p> : null}
      <ol className="mt-4 space-y-4">
        {message.entries.map((entry, index) => (
          <li
            key={index}
            className={`border-l-2 pl-3 ${
              entry.from === "staff"
                ? "border-[var(--tfmc-accent)]"
                : "border-[color-mix(in_srgb,var(--tfmc-cream)_25%,transparent)]"
            }`}
          >
            <p className="text-xs text-[var(--tfmc-stone)]">
              {entryName(message, index)} · {formatDay(entry.on)}
            </p>
            <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-[var(--tfmc-cream)]">{entry.text}</p>
          </li>
        ))}
      </ol>
      <form
        className="mt-5 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void run(() => replyToFeedback(message.id, text));
        }}
      >
        <textarea
          aria-label="Reply"
          placeholder="Write a reply. The sender sees it as “Staff”, without your name."
          className={`${inputClass} min-h-24 w-full`}
          maxLength={TEXT_MAX}
          readOnly={busy}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" className={buttonClass} disabled={busy || !text.trim()}>
            Send reply
          </button>
          {message.status === "waiting" || message.status === "open" ? (
            <>
              <button
                type="button"
                className={quietButtonClass}
                disabled={busy}
                onClick={() => void run(() => closeFeedback(message.id, false))}
              >
                Close
              </button>
              <button
                type="button"
                className={quietButtonClass}
                disabled={busy}
                onClick={() => void run(() => closeFeedback(message.id, true))}
              >
                Close as spam
              </button>
            </>
          ) : (
            <span className={mutedClass}>A reply opens it again.</span>
          )}
        </div>
      </form>
      {error ? (
        <p className={`mt-3 ${errorClass}`} role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}

export default function FeedbackInbox({ initial }: { initial: InboxRow[] }) {
  const [rows, setRows] = useState(initial);
  const [closed, setClosed] = useState(false);
  const closedNow = useRef(false); // for an action that ends after the tab was changed
  const [message, setMessage] = useState<InboxMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Only the newest request may fill the page.
  const listCall = useRef(0);
  const openCall = useRef(0);
  const picked = useRef<string | null>(null);

  async function show(wantClosed: boolean) {
    const call = ++listCall.current;
    setClosed(wantClosed);
    closedNow.current = wantClosed;
    setError(null);
    try {
      const found = await listInbox(wantClosed);
      if (call === listCall.current) setRows(found);
    } catch (err) {
      if (call === listCall.current) {
        setRows([]);
        setError(adminErrorMessage(err));
      }
    }
  }

  async function open(id: string) {
    const call = ++openCall.current;
    picked.current = id;
    setError(null);
    try {
      const found = await getInboxMessage(id);
      if (call === openCall.current) setMessage(found);
    } catch (err) {
      if (call === openCall.current) {
        setMessage(null);
        setError(adminErrorMessage(err));
      }
    }
  }

  return (
    <>
      <section className={panelClass}>
        <h2 className={headingClass}>Feedback</h2>
        <p className={`mt-1 ${mutedClass}`}>
          Messages players sent to all staff or to you. An anonymous complaint is never enough to punish someone: it
          only starts a check.
        </p>
        <div className="mt-4 flex gap-2">
          {[false, true].map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={closed === value}
              className={`${pagerClass} ${closed === value ? "border-[var(--tfmc-accent)]" : ""}`}
              onClick={() => void show(value)}
            >
              {value ? "Closed" : "Open"}
            </button>
          ))}
        </div>
        {error ? (
          <p className={`mt-3 ${errorClass}`} role="alert">
            {error}
          </p>
        ) : null}
        {rows.length ? (
          <ul className={`mt-3 ${rowClass}`}>
            {rows.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  aria-current={message?.id === row.id ? "true" : undefined}
                  className="grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 py-2.5 text-left text-sm hover:bg-[color-mix(in_srgb,var(--tfmc-cream)_5%,transparent)] sm:grid-cols-[12rem_1fr_auto]"
                  onClick={() => void open(row.id)}
                >
                  <span className="text-[var(--tfmc-cream)]">{KIND_LABELS[row.kind]}</span>
                  <Status status={row.status} />
                  <span className="text-xs text-[var(--tfmc-stone)]">{formatDay(row.sent_on)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : error ? null : (
          <p className={`mt-3 ${mutedClass}`}>Nothing here.</p>
        )}
      </section>
      {message ? (
        <Message
          key={message.id}
          message={message}
          onChange={(next) => {
            // Another message picked meanwhile stays the one that opens.
            if (picked.current === next.id) {
              openCall.current++;
              setMessage(next);
            }
            void show(closedNow.current);
          }}
        />
      ) : null}
    </>
  );
}
