// @vitest-environment node
/// <reference types="vite/client" />

import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";

import { movedSections } from "./data/moved-sections";

type Params = Record<string, string>;
type PageModule = {
  default: (props: { params: Promise<Params> }) => React.ReactNode | Promise<React.ReactNode>;
  generateStaticParams?: () => Params[] | Promise<Params[]>;
};

const pageModules = import.meta.glob("./**/page.tsx", { eager: true }) as Record<string, PageModule>;

interface RenderedPage {
  ids: string[];
  anchors: string[];
}
const pages = new Map<string, RenderedPage>();

/** `/wiki/page#id` for a guide link or a same-page `#id`; `undefined` when it names no section. */
function sectionLink(route: string, href: string): string | undefined {
  const url = new URL(href.replaceAll("&amp;", "&").replaceAll("&#x27;", "'"), `https://guide.test${route}`);
  if (url.origin !== "https://guide.test" || !/^\/wiki(\/|$)/.test(url.pathname) || !url.hash) return undefined;
  return `${url.pathname.replace(/\/$/, "")}#${decodeURIComponent(url.hash.slice(1))}`;
}

function sectionExists(target: string): boolean {
  const [route, id] = target.split("#");
  return pages.get(route)?.ids.includes(id) ?? false;
}

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : sourceFiles(path);
    return /\.(tsx?|json|yml)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** Doc comments may show made-up example links. */
function withoutComments(source: string): string {
  return source.replace(/^\s*(?:\/\/|\/?\*).*$/gm, "");
}

beforeAll(async () => {
  for (const [file, page] of Object.entries(pageModules)) {
    const pattern = `/wiki${file.slice(1).replace(/\/page\.tsx$/, "")}`;
    const variants = page.generateStaticParams ? await page.generateStaticParams() : [{}];
    for (const params of variants as Params[]) {
      const route = pattern.replace(/\[([^\]]+)\]/g, (_, name: string) => params[name]);
      const html = renderToStaticMarkup(await page.default({ params: Promise.resolve(params) }));
      pages.set(route, {
        ids: [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]),
        anchors: [...html.matchAll(/\shref="([^"]+)"/g)]
          .map((match) => sectionLink(route, match[1]))
          .filter((target) => target !== undefined),
      });
    }
  }
}, 60_000);

describe("links to guide sections", () => {
  it("point to a section that is on the page", () => {
    const broken = [...pages].flatMap(([route, { anchors }]) =>
      anchors.filter((target) => !sectionExists(target)).map((target) => `${route} -> ${target}`),
    );
    expect(pages.size).toBeGreaterThan(50);
    expect([...pages.values()].flatMap(({ anchors }) => anchors).length).toBeGreaterThan(100);
    expect([...new Set(broken)]).toEqual([]);
  });

  it("are also right in code and data outside the guide pages", () => {
    const root = process.cwd();
    const files = [
      ...["app", "lib"].flatMap((folder) => sourceFiles(join(root, folder))),
      join(root, "scripts", "perks", "public.yml"),
      join(root, "next.config.ts"),
    ].filter((file) => !file.endsWith("moved-sections.ts"));
    const links = files.flatMap((file) =>
      [
        ...withoutComments(readFileSync(file, "utf8")).matchAll(/\/wiki\/[a-z0-9/-]+#[a-z0-9-]+(?![a-z0-9-]|\$\{)/g),
      ].map((match) => ({
        file: relative(root, file),
        target: match[0],
      })),
    );
    expect(links.length).toBeGreaterThan(50);
    expect(links.filter(({ target }) => !sectionExists(target))).toEqual([]);
  });

  it("uses every id once per page", () => {
    const repeated = [...pages].flatMap(([route, { ids }]) =>
      ids.filter((id, index) => ids.indexOf(id) !== index).map((id) => `${route}#${id}`),
    );
    expect(repeated).toEqual([]);
  });
});

describe("moved sections", () => {
  it.each(Object.entries(movedSections))("%s is gone and %s exists", (from, to) => {
    expect(pages.has(from.split("#")[0]), "the old page is gone: use a redirect instead").toBe(true);
    expect(sectionExists(from)).toBe(false);
    expect(sectionExists(to)).toBe(true);
  });
});
