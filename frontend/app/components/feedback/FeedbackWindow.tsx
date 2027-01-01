"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useId, useRef, useState } from "react";

import { buttonClass, errorClass, headingClass, inputClass, mutedClass, quietButtonClass } from "../admin/ui";
import {
  FeedbackApiError,
  KIND_LABELS,
  PLACE_MAX,
  STEPS_MAX,
  TEXT_MAX,
  answerFeedback,
  feedbackBody,
  formatDay,
  getFeedbackStaff,
  lookUpFeedback,
  mayHaveArrived,
  newReplyCode,
  sendFeedback,
  type Conversation,
  type FeedbackDraft,
  type FeedbackKind,
  type FeedbackSender,
  type StaffPick,
} from "@/lib/feedback/api";
import { SITE_DISCORD_URL } from "@/lib/site/config";

const HASH = "#feedback";
const EMPTY: FeedbackDraft = {
  kind: "bug",
  text: "",
  place: "",
  steps: "",
  to: "all",
  sender: "anonymous",
  name: "",
};

const TEXT_LABEL: Record<FeedbackKind, string> = {
  bug: "What went wrong?",
  idea: "What’s your idea?",
  question: "What would you like to ask or say?",
  complaint: "What happened?",
};

const SENDERS: [FeedbackSender, string][] = [
  ["anonymous", "Stay anonymous"],
  ["typed", "Give my Minecraft name"],
  ["linked", "Use my linked account"],
];

const fieldClass = `${inputClass} w-full`;
const labelClass = "block text-sm font-semibold text-[var(--tfmc-cream)]";
const linkClass = "text-[var(--tfmc-accent)] underline underline-offset-2";

function problem(err: unknown): string {
  return err instanceof FeedbackApiError ? err.message : "That didn’t work. Please try again.";
}

function Problem({ text }: { text: string | null }) {
  return text ? (
    <p className={errorClass} role="alert">
      {text}
    </p>
  ) : null;
}

type SentMessage = { code: string; delayed: boolean; draft: FeedbackDraft };

/** Codes of tries that failed without a clear answer. Without them, one that arrived could never be read. */
function UnsureCodes({ codes }: { codes: string[] }) {
  return codes.length ? (
    <div className={mutedClass}>
      <p>An earlier try may have arrived after all. If it did, this opens it under “Read replies”:</p>
      {codes.map((code) => (
        <p key={code} className="mt-1 select-all break-words font-mono text-[var(--tfmc-cream)]">
          {code}
        </p>
      ))}
    </div>
  ) : null;
}

function Choice({
  name,
  checked,
  onPick,
  children,
}: {
  name: string;
  checked: boolean;
  onPick: () => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-[var(--tfmc-cream)]">
      <input
        type="radio"
        name={name}
        checked={checked}
        onChange={onPick}
        className="h-4 w-4 shrink-0 accent-[var(--tfmc-accent)]"
      />
      <span>{children}</span>
    </label>
  );
}

function Privacy() {
  return (
    <details className="text-sm text-[var(--tfmc-mist)]">
      <summary className="cursor-pointer text-[var(--tfmc-cream)]">How private is this?</summary>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        <li>Your message is only sent and shown to the staff you choose.</li>
        <li>
          The people who maintain the site and its server have technical access to what is stored there, which can
          include someone you didn’t pick. That access is only for keeping the site running. Staff aren’t allowed to use
          it to open messages that weren’t sent to them, or to find out who wrote one.
        </li>
        <li>
          The site keeps a normal visitor log for about two weeks. It can show that someone used this box, but not what
          they wrote.
        </li>
        <li>Staff may use AI tools to help sort messages.</li>
        <li>Anyone with your code can read the replies and answer, so keep it safe.</li>
        <li>
          Messages are deleted 90 days after we close them, or after 6 months without activity. Backups can keep them
          longer.
        </li>
      </ul>
    </details>
  );
}

function WriteForm({
  draft,
  busy,
  codeFor,
  onBusy,
  onDraft,
  onSent,
  onUnsure,
}: {
  draft: FeedbackDraft;
  busy: boolean;
  codeFor: (draft: FeedbackDraft) => string;
  onBusy: (busy: boolean) => void;
  onDraft: (next: FeedbackDraft) => void;
  onSent: (sent: SentMessage) => void;
  onUnsure: (code: string) => void;
}) {
  const id = useId();
  const [staff, setStaff] = useState<StaffPick[] | null>(null);
  const [staffProblem, setStaffProblem] = useState<FeedbackApiError | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (change: Partial<FeedbackDraft>) => onDraft({ ...draft, ...change });

  const loadStaff = useCallback(async () => {
    try {
      setStaff(await getFeedbackStaff());
      setStaffProblem(null);
    } catch (err) {
      setStaffProblem(err instanceof FeedbackApiError ? err : new FeedbackApiError("", problem(err)));
    }
  }, []);

  useEffect(() => {
    const start = setTimeout(() => void loadStaff(), 0);
    return () => clearTimeout(start);
  }, [loadStaff]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    onBusy(true);
    setError(null);
    const code = codeFor(draft);
    try {
      await sendFeedback(draft, code);
      onSent({ code, delayed: draft.sender === "anonymous", draft });
    } catch (err) {
      if (mayHaveArrived(err)) onUnsure(code);
      setError(problem(err));
      if (err instanceof FeedbackApiError && err.code === "staff_changed") void loadStaff();
    } finally {
      onBusy(false);
    }
  }

  if (staffProblem?.code === "feedback_closed") return <p className={mutedClass}>{staffProblem.message}</p>;

  const picked = draft.to === "all" ? null : draft.to;
  // Names that have since left the list stay visible, so they can be unticked. That includes
  // someone whose account behind the name changed, who is then listed again as a new entry.
  const listed = (pick: StaffPick) => Boolean(staff?.some((other) => other.id === pick.id));
  const shown = staff ? [...staff, ...(picked ?? []).filter((pick) => !listed(pick))] : [];
  const ready = Boolean(staff && draft.text.trim() && (!picked || picked.length));

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-5">
      <p className={mutedClass}>
        If someone is in danger or needs help right now, don’t use this form.{" "}
        <a href={SITE_DISCORD_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
          Message staff on Discord
        </a>{" "}
        straight away.
      </p>

      <fieldset disabled={busy} className="min-w-0 space-y-5">
        <fieldset>
          <legend className={labelClass}>What is it about?</legend>
          <div className="mt-1 grid gap-x-4 sm:grid-cols-2">
            {(Object.keys(KIND_LABELS) as FeedbackKind[]).map((kind) => (
              <Choice key={kind} name={`${id}-kind`} checked={draft.kind === kind} onPick={() => set({ kind })}>
                {KIND_LABELS[kind]}
              </Choice>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor={`${id}-text`} className={labelClass}>
            {TEXT_LABEL[draft.kind]}
          </label>
          <textarea
            id={`${id}-text`}
            className={`${fieldClass} mt-1.5 min-h-32`}
            maxLength={TEXT_MAX}
            value={draft.text}
            onChange={(event) => set({ text: event.target.value })}
          />
        </div>

        {draft.kind === "bug" ? (
          <>
            <div>
              <label htmlFor={`${id}-place`} className={labelClass}>
                Where did it happen? (optional)
              </label>
              <input
                id={`${id}-place`}
                className={`${fieldClass} mt-1.5`}
                maxLength={PLACE_MAX}
                autoComplete="off"
                value={draft.place}
                onChange={(event) => set({ place: event.target.value })}
              />
            </div>
            <div>
              <label htmlFor={`${id}-steps`} className={labelClass}>
                How can we make it happen again? (optional)
              </label>
              <textarea
                id={`${id}-steps`}
                className={`${fieldClass} mt-1.5 min-h-20`}
                maxLength={STEPS_MAX}
                value={draft.steps}
                onChange={(event) => set({ steps: event.target.value })}
              />
            </div>
          </>
        ) : null}

        <fieldset>
          <legend className={labelClass}>Who are you?</legend>
          <div className="mt-1">
            {SENDERS.map(([sender, label]) => (
              <Choice
                key={sender}
                name={`${id}-sender`}
                checked={draft.sender === sender}
                onPick={() => set({ sender })}
              >
                {label}
              </Choice>
            ))}
          </div>
          {draft.sender === "anonymous" ? (
            <p className={`mt-2 ${mutedClass}`}>
              Staff won’t see who you are. We don’t save your account or IP with your message. Try to leave out details
              only you would know.
            </p>
          ) : draft.sender === "typed" ? (
            <div className="mt-2">
              <input
                aria-label="Minecraft name"
                placeholder="Minecraft name"
                className={fieldClass}
                maxLength={16}
                autoComplete="off"
                value={draft.name}
                onChange={(event) => set({ name: event.target.value })}
              />
              <p className={`mt-1.5 ${mutedClass}`}>Staff will see this name marked as not verified.</p>
            </div>
          ) : (
            <p className={`mt-2 ${mutedClass}`}>
              Staff will see your linked Minecraft name. You need to be signed in on{" "}
              <Link href="/profile" target="_blank" className={linkClass}>
                your profile
              </Link>
              .
            </p>
          )}
        </fieldset>

        <fieldset>
          <legend className={labelClass}>Who should get it?</legend>
          <div className="mt-1">
            <Choice name={`${id}-to`} checked={!picked} onPick={() => set({ to: "all" })}>
              All staff
            </Choice>
            <Choice name={`${id}-to`} checked={Boolean(picked)} onPick={() => set({ to: picked ?? staff ?? [] })}>
              Only the staff I pick
            </Choice>
          </div>
          {staffProblem ? (
            <p className={`mt-2 ${errorClass}`} role="alert">
              We couldn’t load the staff list.{" "}
              <button type="button" className={linkClass} onClick={() => void loadStaff()}>
                Try again
              </button>
            </p>
          ) : !staff ? (
            <p className={`mt-2 ${mutedClass}`}>Loading the staff list…</p>
          ) : picked ? (
            <div className="mt-2 rounded-sm border border-[color-mix(in_srgb,var(--tfmc-cream)_14%,transparent)] p-3">
              <div className="grid gap-x-4 sm:grid-cols-2">
                {shown.map((pick) => (
                  <label
                    key={pick.id}
                    className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm text-[var(--tfmc-cream)]"
                  >
                    <input
                      type="checkbox"
                      checked={picked.some((other) => other.id === pick.id)}
                      onChange={(event) =>
                        set({
                          to: event.target.checked ? [...picked, pick] : picked.filter((other) => other.id !== pick.id),
                        })
                      }
                      className="h-4 w-4 shrink-0 accent-[var(--tfmc-accent)]"
                    />
                    <span className="min-w-0 break-words">
                      {pick.name}
                      {listed(pick) ? "" : " (changed, untick)"}
                    </span>
                  </label>
                ))}
              </div>
              <div className="mt-2 flex gap-4">
                <button type="button" className={quietButtonClass} onClick={() => set({ to: staff })}>
                  Tick everyone
                </button>
                <button type="button" className={quietButtonClass} onClick={() => set({ to: [] })}>
                  Untick everyone
                </button>
              </div>
            </div>
          ) : (
            <p className={`mt-1 break-words ${mutedClass}`}>{staff.map((pick) => pick.name).join(", ")}</p>
          )}
        </fieldset>
      </fieldset>

      <Privacy />
      <Problem text={error} />
      <button type="submit" className={`${buttonClass} min-h-11 w-full sm:w-auto sm:px-6`} disabled={busy || !ready}>
        {busy ? "Sending…" : "Send"}
      </button>
    </form>
  );
}

function Sent({ sent, unsure, onDone }: { sent: SentMessage; unsure: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const codeRef = useRef<HTMLParagraphElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(sent.code);
      setCopied(true);
    } catch {
      if (codeRef.current) window.getSelection()?.selectAllChildren(codeRef.current);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-[var(--tfmc-cream)]">
        {sent.delayed
          ? "Your message was sent. To help keep you anonymous, staff will see it from 09:00 UTC tomorrow."
          : "Your message was sent. Staff can see it now."}
      </p>
      <p className={mutedClass}>
        This is your reply code. Save it now: it’s only shown once, and it’s the only way to read a reply.
      </p>
      <p
        ref={codeRef}
        className="select-all break-words rounded-sm border border-[color-mix(in_srgb,var(--tfmc-accent)_60%,transparent)] p-3 text-center font-mono text-lg tracking-wider text-[var(--tfmc-cream)]"
      >
        {sent.code}
      </p>
      <UnsureCodes codes={unsure} />
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className={`${buttonClass} min-h-11 px-5`} onClick={() => void copy()}>
          {copied ? "Copied" : "Copy code"}
        </button>
        <button type="button" className={`${quietButtonClass} min-h-11`} onClick={onDone}>
          I’ve saved it, close
        </button>
      </div>
      <p className={mutedClass}>To read a reply, come back here and choose “Read replies”.</p>
    </div>
  );
}

function Replies({ onSendAgain }: { onSendAgain: (found: Conversation) => void }) {
  const id = useId();
  const [code, setCode] = useState("");
  // The code that opened this conversation, whatever is typed into the box afterwards.
  const [open, setOpen] = useState<{ code: string; found: Conversation } | null>(null);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(problem(err));
    } finally {
      setBusy(false);
    }
  }

  const found = open?.found;
  return (
    <div className="space-y-5">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run(async () => {
            setOpen(null);
            setOpen({ code, found: await lookUpFeedback(code) });
            setAnswer("");
          });
        }}
      >
        <label htmlFor={`${id}-code`} className={labelClass}>
          Your reply code
        </label>
        <div className="mt-1.5 flex flex-wrap gap-2">
          <input
            id={`${id}-code`}
            className={`${inputClass} min-w-0 flex-1 font-mono uppercase`}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={40}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <button type="submit" className={buttonClass} disabled={busy || !code.trim()}>
            Open
          </button>
        </div>
      </form>

      {found ? (
        <>
          <div>
            <h3 className={labelClass}>{KIND_LABELS[found.kind]}</h3>
            {found.place ? <p className={`mt-1 ${mutedClass}`}>Where: {found.place}</p> : null}
            {found.steps ? <p className={`mt-1 whitespace-pre-wrap ${mutedClass}`}>Steps: {found.steps}</p> : null}
          </div>
          <ol className="space-y-3">
            {found.entries.map((entry, index) => (
              <li
                key={index}
                className={`rounded-sm border-l-2 py-1 pl-3 ${
                  entry.from === "staff"
                    ? "border-[var(--tfmc-accent)]"
                    : "border-[color-mix(in_srgb,var(--tfmc-cream)_25%,transparent)]"
                }`}
              >
                <p className="text-xs text-[var(--tfmc-stone)]">
                  {entry.from === "staff" ? "Staff" : "You"} · {formatDay(entry.on)}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap break-words text-sm text-[var(--tfmc-cream)]">{entry.text}</p>
              </li>
            ))}
          </ol>
          {found.closed ? (
            <p className={mutedClass}>Staff have closed this message. Send a new one if there’s more to say.</p>
          ) : !found.has_reader ? (
            <div className="space-y-2">
              <p className={mutedClass}>
                Nobody who got this message is on the staff team any more, so nobody will answer it here. You can send
                it again to other staff.
              </p>
              <button type="button" className={buttonClass} onClick={() => onSendAgain(found)}>
                Send it again
              </button>
            </div>
          ) : (
            <form
              className="space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                void run(async () => {
                  setOpen({ code: open.code, found: await answerFeedback(open.code, answer) });
                  setAnswer("");
                });
              }}
            >
              <label htmlFor={`${id}-answer`} className={labelClass}>
                Add something
              </label>
              <textarea
                id={`${id}-answer`}
                className={`${fieldClass} min-h-24`}
                maxLength={TEXT_MAX}
                readOnly={busy}
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
              />
              {found.delayed ? <p className={mutedClass}>Staff will see it from 09:00 UTC tomorrow.</p> : null}
              <button type="submit" className={buttonClass} disabled={busy || !answer.trim()}>
                Send
              </button>
            </form>
          )}
        </>
      ) : null}
      <Problem text={error} />
    </div>
  );
}

/** The feedback box, a window over the home page. Its address is /#feedback, and the part after # stays in the browser. */
export default function FeedbackWindow() {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"write" | "replies">("write");
  const [draft, setDraft] = useState(EMPTY);
  // Kept here so that leaving the form mid-send can't start a second one: only one code can be shown.
  const [sending, setSending] = useState(false);
  // The code of the last try. The same draft is sent again under it, in case the first try arrived.
  const attempt = useRef<{ draft: string; code: string } | null>(null);
  const codeFor = (next: FeedbackDraft) => {
    const same = JSON.stringify(feedbackBody(next));
    if (attempt.current?.draft !== same) attempt.current = { draft: same, code: newReplyCode() };
    return attempt.current.code;
  };
  const [unsure, setUnsure] = useState<string[]>([]);
  const [sent, setSent] = useState<SentMessage | null>(null);

  useEffect(() => {
    const follow = () => {
      if (window.location.hash === HASH) setOpen(true);
      // Going back closes it, but never over a code that is shown once.
      else if (!sent) setOpen(false);
    };
    follow();
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [sent]);

  useEffect(() => {
    if (!open) return;
    const box = dialog.current;
    if (box && !box.open) box.showModal();
    const root = document.documentElement;
    root.classList.add("scroll-locked");
    return () => root.classList.remove("scroll-locked");
  }, [open]);

  function close() {
    setOpen(false);
    setSent(null);
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  }

  if (!open) return null;
  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        // The code is shown once, so Escape must not lose it.
        if (!sent) close();
      }}
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-xl overflow-y-auto overscroll-contain rounded-md border border-[color-mix(in_srgb,var(--tfmc-cream)_18%,transparent)] bg-[var(--tfmc-forest-deep)] p-5 text-left text-[var(--tfmc-cream)] shadow-lg backdrop:bg-black/70 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <h2 id={titleId} className={headingClass}>
          {sent ? "Save your code" : "Tell staff"}
        </h2>
        {sent ? null : (
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center text-2xl text-[var(--tfmc-stone)] hover:text-[var(--tfmc-cream)]"
          >
            ×
          </button>
        )}
      </div>
      {sent ? (
        <div className="mt-3">
          <Sent
            sent={sent}
            unsure={unsure}
            onDone={() => {
              setUnsure([]);
              attempt.current = null;
              close();
            }}
          />
        </div>
      ) : (
        <>
          <div className="mb-5 mt-2 flex gap-5 border-b border-[color-mix(in_srgb,var(--tfmc-cream)_12%,transparent)]">
            {(["write", "replies"] as const).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={view === name}
                onClick={() => setView(name)}
                className={`-mb-px min-h-11 border-b-2 text-sm font-semibold ${
                  view === name
                    ? "border-[var(--tfmc-accent)] text-[var(--tfmc-cream)]"
                    : "border-transparent text-[var(--tfmc-stone)] hover:text-[var(--tfmc-cream)]"
                }`}
              >
                {name === "write" ? "Send a message" : "Read replies"}
              </button>
            ))}
          </div>
          {view === "write" ? (
            <WriteForm
              draft={draft}
              busy={sending}
              codeFor={codeFor}
              onBusy={setSending}
              onDraft={setDraft}
              onSent={(result) => {
                setSent(result);
                // It may have been closed meanwhile, and this is the only time the code is shown.
                setOpen(true);
                setUnsure((codes) => codes.filter((code) => code !== result.code));
                setDraft((now) => (now === result.draft ? EMPTY : now));
              }}
              onUnsure={(code) => {
                setUnsure((codes) => (codes.includes(code) ? codes : [...codes, code]));
                // Closed meanwhile or not, the sender has to see this code.
                setOpen(true);
              }}
            />
          ) : (
            <Replies
              onSendAgain={(found) => {
                setDraft({
                  ...EMPTY,
                  kind: found.kind,
                  text: found.entries[0]?.text ?? "",
                  place: found.place ?? "",
                  steps: found.steps ?? "",
                });
                setView("write");
              }}
            />
          )}
          {unsure.length ? (
            <div className="mt-5">
              <UnsureCodes codes={unsure} />
            </div>
          ) : null}
        </>
      )}
    </dialog>
  );
}
