import { expect, it } from "vitest";
import { cleanMarkdown, richHtml } from "./redditFormatting";

it("normalizes the saved ad without losing paragraphs, bullets, links or hard breaks", () => {
  const ad = "A\u00a0**vanilla** server  \nJoin us\n\n* Vehicles\u00a0\\- planes\n* [Map](https://example.com)";
  expect(cleanMarkdown(ad)).toBe(
    "A **vanilla** server  \nJoin us\n\n* Vehicles - planes\n* [Map](https://example.com)",
  );
  expect(richHtml(ad)).toContain("<p>A <strong>vanilla</strong> server<br>");
  expect(richHtml(ad)).toContain('<ul>\n<li>Vehicles - planes</li>\n<li><a href="https://example.com">Map</a></li>');
});

it("resolves community and user links against Reddit without allowing arbitrary relative links", () => {
  const html = richHtml("[m](/r/smp) [u](/u/test) [other](//example.com)");
  expect(html).toContain('href="https://www.reddit.com/r/smp"');
  expect(html).toContain('href="https://www.reddit.com/u/test"');
  expect(html).not.toContain('href="//example.com"');
});

it("does not inject staff HTML, load images or render unsafe links", () => {
  const html = richHtml("<img src=x onerror=alert(1)> ![pic](https://example.com) [x](javascript:alert(1))");
  expect(html).not.toMatch(/<img|href="javascript:/i);
});
