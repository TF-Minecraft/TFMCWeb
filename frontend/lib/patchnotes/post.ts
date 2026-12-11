/** Parse a composed weekly Discord post into safe, structured blocks for the web page. */

export type ListItem = {
  text: string;
  children: ListItem[];
};

export type PostBlock =
  | { type: "h1"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "p"; text: string }
  | { type: "note"; text: string }
  | { type: "ul"; items: ListItem[] };

export type ParsedPost = {
  title: string | null;
  subtitle: string | null;
  weekLine: string | null;
  blocks: PostBlock[];
};

export type InlineSegment =
  | { type: "text"; text: string }
  | { type: "bold"; text: string }
  | { type: "italic"; text: string }
  | { type: "code"; text: string }
  | { type: "link"; text: string; href: string };

const FOOTER_RE = /^-#\s*(?:Smaller (?:and technical )?changes are|Read) on the website\b/i;
const INLINE_RE =
  /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)\n]+\)|<https?:\/\/[^\s>\n]+>|\*[^*\n]+\*)/g;
const BULLET_RE = /^(?:[-*\u2022])\s+/;

/** Clean typographic arrow for `Old --> New` value changes. */
export function formatArrows(text: string): string {
  return text.replace(/\s*-->\s*/g, " \u2192 ");
}

/** Split one line into plain text, **bold**, *italic*, `code`, and safe http(s) link segments. */
export function parseInline(raw: string): InlineSegment[] {
  const text = formatArrows(raw);
  const segments: InlineSegment[] = [];
  let cursor = 0;
  for (const match of text.matchAll(INLINE_RE)) {
    const index = match.index ?? 0;
    if (index > cursor) {
      segments.push({ type: "text", text: text.slice(cursor, index) });
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      segments.push({ type: "bold", text: token.slice(2, -2) });
    } else if (token.startsWith("`") && token.endsWith("`")) {
      segments.push({ type: "code", text: token.slice(1, -1) });
    } else if (token.startsWith("[") && token.endsWith(")")) {
      const split = token.indexOf("](");
      segments.push({
        type: "link",
        text: token.slice(1, split),
        href: token.slice(split + 2, -1),
      });
    } else if (token.startsWith("<") && token.endsWith(">")) {
      const href = token.slice(1, -1);
      segments.push({ type: "link", text: href, href });
    } else if (token.startsWith("*") && token.endsWith("*")) {
      segments.push({ type: "italic", text: token.slice(1, -1) });
    }
    cursor = index + token.length;
  }
  if (cursor < text.length) {
    segments.push({ type: "text", text: text.slice(cursor) });
  }
  return segments;
}

/** Parse Discord-formatted weekly messages into a header + ordered article blocks. */
export function parsePost(messages: readonly string[]): ParsedPost {
  const rawLines = messages.join("\n\n").replace(/\r\n?/g, "\n").split("\n");

  let title: string | null = null;
  let subtitle: string | null = null;
  let weekLine: string | null = null;
  const blocks: PostBlock[] = [];
  let headerOpen = true;
  let paragraphLines: string[] = [];
  let listItems: ListItem[] = [];
  // Open ancestors of the next bullet: stack[d] is the last item placed at depth d.
  let listStack: ListItem[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ type: "p", text: paragraphLines.join(" ") });
      paragraphLines = [];
    }
  };

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: "ul", items: listItems });
      listItems = [];
    }
    listStack = [];
  };

  for (const raw of rawLines) {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    if (FOOTER_RE.test(line)) {
      continue;
    }

    if (headerOpen) {
      if (!title && line.startsWith("# ")) {
        title = line.slice(2).trim();
        continue;
      }
      if (title && !weekLine && line.startsWith("-# ")) {
        weekLine = line.slice(3).trim();
        continue;
      }
      if (title && !subtitle && line.startsWith("## ")) {
        subtitle = line.slice(3).trim();
        continue;
      }
      headerOpen = false;
    }

    if (line.startsWith("### ")) {
      flushParagraph();
      flushList();
      blocks.push({ type: "h3", text: line.slice(4).trim() });
    } else if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      blocks.push({ type: "h2", text: line.slice(3).trim() });
    } else if (line.startsWith("# ")) {
      flushParagraph();
      flushList();
      blocks.push({ type: "h1", text: line.slice(2).trim() });
    } else if (line.startsWith("-# ")) {
      flushParagraph();
      flushList();
      blocks.push({ type: "note", text: line.slice(3).trim() });
    } else if (BULLET_RE.test(line)) {
      flushParagraph();
      const leadingSpaces = raw.length - raw.trimStart().length;
      // Two spaces per level; a bullet can sit at most one level below the previous one.
      const depth = Math.min(Math.floor(leadingSpaces / 2), listStack.length);
      const item: ListItem = { text: line.replace(BULLET_RE, "").trim(), children: [] };
      if (depth === 0) {
        listItems.push(item);
      } else {
        listStack[depth - 1].children.push(item);
      }
      listStack = [...listStack.slice(0, depth), item];
    } else {
      flushList();
      paragraphLines.push(line);
    }
  }

  flushParagraph();
  flushList();

  return { title, subtitle, weekLine, blocks };
}
