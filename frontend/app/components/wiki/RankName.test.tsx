// @vitest-environment node
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RankName, { RankText } from "./RankName";

describe("RankName", () => {
  it.each(["Noble", "Gilded", "Ascended"] as const)("links %s to the supporter page", (rank) => {
    const html = renderToStaticMarkup(<RankName rank={rank} />);
    expect(html).toContain('href="https://patreon.com/c/tfmcrp"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain(`aria-label="${rank}"`);
  });

  it.each(["Commoner", "Legacy"] as const)("keeps %s as unlinked styled text", (rank) => {
    const html = renderToStaticMarkup(<RankName rank={rank} />);
    expect(html).not.toContain("<a ");
    expect(html).toContain(`aria-label="${rank}"`);
  });

  it("colours every rank in a sentence and leaves the block name alone", () => {
    const html = renderToStaticMarkup(<RankText text="Gilded+ or Legacy, with 2 Gilded Blackstone" />);
    expect(html.match(/aria-label="[^"]+"/g)).toEqual(['aria-label="Gilded"', 'aria-label="Legacy"']);
    expect(html).toContain('<span style="color:#FDAA17">G</span>');
    expect(html).toContain('<span style="color:#3AE38C">L</span>');
    expect(html).toContain("+ or ");
    expect(html).toContain(", with 2 Gilded Blackstone");
  });
});
