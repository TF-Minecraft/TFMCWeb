import MarkdownIt from "markdown-it";

// Staff input is untrusted. Keep raw HTML and remote images out of both the preview and clipboard.
const renderer = new MarkdownIt({ html: false, linkify: true }).disable("image");
const normalizeLink = renderer.normalizeLink;
renderer.normalizeLink = (url) => normalizeLink(/^\/(?:r|u|user)\//i.test(url) ? "https://www.reddit.com" + url : url);
renderer.validateLink = (url) => /^https?:\/\//i.test(url);

export function cleanMarkdown(body: string) {
  return body.replaceAll("\u00a0", " ").replaceAll(" \\- ", " - ");
}

export function richHtml(body: string) {
  return renderer.render(cleanMarkdown(body));
}

export async function copyRich(body: string): Promise<"rich" | "markdown" | "failed"> {
  try {
    const item = new ClipboardItem({
      "text/html": new Blob([richHtml(body)], { type: "text/html" }),
      "text/plain": new Blob([cleanMarkdown(body)], { type: "text/plain" }),
    });
    await navigator.clipboard.write([item]);
    return "rich";
  } catch {
    try {
      await navigator.clipboard.writeText(cleanMarkdown(body));
      return "markdown";
    } catch {
      return "failed";
    }
  }
}
