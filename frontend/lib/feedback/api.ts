import { adminRequest } from "../admin/api";
import { detailMessage, getApiBase, parseJson } from "../site/api";

export type FeedbackKind = "bug" | "idea" | "question" | "complaint";
export type FeedbackSender = "anonymous" | "typed" | "linked";

export const KIND_LABELS: Record<FeedbackKind, string> = {
  bug: "Bug",
  idea: "Idea or balance",
  question: "Question or other",
  complaint: "Complaint",
};

export const TEXT_MAX = 4000;
export const PLACE_MAX = 200;
export const STEPS_MAX = 2000;

export type FeedbackDraft = {
  kind: FeedbackKind;
  text: string;
  place: string;
  steps: string;
  /** Every staff member, or only these names from the staff list. */
  to: "all" | string[];
  sender: FeedbackSender;
  /** For a typed name only. */
  name: string;
};

export type Conversation = {
  kind: FeedbackKind;
  sent_on: string;
  place: string | null;
  steps: string | null;
  closed: boolean;
  /** Anonymous answers reach staff the next day. */
  delayed: boolean;
  /** False when nobody who got the message is staff any more. */
  has_reader: boolean;
  entries: { from: "sender" | "staff"; on: string; text: string }[];
};

const ERRORS: Record<string, string> = {
  feedback_closed: "The feedback box isn’t open right now.",
  staff_changed: "The staff list has changed. Check who should get it, then send it again.",
  no_staff: "There’s nobody to send this to right now.",
  bad_minecraft_name: "That isn’t a Minecraft name.",
  not_linked: "Your account has no linked Minecraft name. Link one on your profile, or choose another option.",
  not_signed_in: "You’re signed out. Sign in on your profile, or choose another option.",
  code_not_found: "No message with that code. Check it for typos. Old messages get deleted.",
  closed: "Staff have closed this message. Send a new one if there’s more to say.",
  no_reader: "Nobody who got this message is on the staff team any more.",
  too_many_answers: "This conversation is full. Send a new message instead.",
  too_long: "That’s too long.",
  empty: "Write something first.",
  too_many_visitor: "You’ve done that a lot. Wait an hour and try again.",
  too_many_site: "The box is very busy. Try again in an hour.",
};

export class FeedbackApiError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "FeedbackApiError";
  }
}

/**
 * Every player action is the same POST with the details in the body, so the address never shows
 * what someone did. The session cookie is left out, except when they send as their linked account.
 */
async function call<T>(action: string, body: object = {}, asAccount = false): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${getApiBase()}/feedback`, {
      method: "POST",
      credentials: asAccount ? "include" : "omit",
      cache: "no-store",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ action, ...body }),
    });
  } catch {
    throw new FeedbackApiError("offline", "The website didn’t answer. Check your connection and try again.");
  }
  const data = await parseJson(res);
  if (!res.ok) {
    const code = detailMessage(data, "");
    throw new FeedbackApiError(code, ERRORS[code] ?? "That didn’t work. Please try again.");
  }
  return data as T;
}

export async function getFeedbackStaff(): Promise<string[]> {
  return (await call<{ staff: string[] }>("staff")).staff;
}

export function sendFeedback(draft: FeedbackDraft): Promise<{ code: string; delayed: boolean }> {
  const { kind, text, to, sender } = draft;
  return call(
    "send",
    {
      kind,
      text,
      to,
      sender,
      ...(kind === "bug" ? { place: draft.place, steps: draft.steps } : {}),
      ...(sender === "typed" ? { name: draft.name.trim() } : {}),
    },
    sender === "linked",
  );
}

export function lookUpFeedback(code: string): Promise<Conversation> {
  return call("lookup", { code });
}

export function answerFeedback(code: string, text: string): Promise<Conversation> {
  return call("answer", { code, text });
}

// Staff inbox

export type InboxRow = {
  id: string;
  kind: FeedbackKind;
  sent_on: string;
  status: "waiting" | "open" | "closed" | "spam";
};

export type InboxMessage = InboxRow & {
  audience: "all" | "picked";
  sender_kind: FeedbackSender;
  sender_name: string | null;
  place: string | null;
  steps: string | null;
  entries: { from: "sender" | "staff"; name: string | null; verified: boolean; on: string; text: string }[];
};

export async function listInbox(closed: boolean): Promise<InboxRow[]> {
  return (await adminRequest<{ messages: InboxRow[] }>(`/feedback/inbox?closed=${closed}`)).messages;
}

export function getInboxMessage(id: string): Promise<InboxMessage> {
  return adminRequest(`/feedback/inbox/${encodeURIComponent(id)}`);
}

export function replyToFeedback(id: string, text: string): Promise<InboxMessage> {
  return adminRequest(`/feedback/inbox/${encodeURIComponent(id)}/reply`, {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export function closeFeedback(id: string, spam: boolean): Promise<InboxMessage> {
  return adminRequest(`/feedback/inbox/${encodeURIComponent(id)}/close`, {
    method: "POST",
    body: JSON.stringify({ spam }),
  });
}

/** "2026-05-04" as a date, without moving it to the reader's time zone. */
export function formatDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
