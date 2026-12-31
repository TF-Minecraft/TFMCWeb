// @vitest-environment jsdom

import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { movedSections, movedSectionTarget } from "@/app/wiki/data/moved-sections";
import WikiMovedSections from "./WikiMovedSections";

const navigation = vi.hoisted(() => ({ pathname: "/wiki", router: { replace: vi.fn(), push: vi.fn() } }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => navigation.router,
}));

function visit(url: string) {
  window.history.replaceState(null, "", url);
  navigation.pathname = window.location.pathname;
}

beforeEach(() => {
  navigation.router.replace.mockReset();
  navigation.router.push.mockReset();
});
afterEach(cleanup);

describe("WikiMovedSections", () => {
  it.each(Object.entries(movedSections))("forwards %s on load and replaces the history entry", (from, to) => {
    visit(from);
    render(<WikiMovedSections />);
    expect(navigation.router.replace.mock.calls).toEqual([[to]]);
    expect(navigation.router.push).not.toHaveBeenCalled();
  });

  it("forwards when only the part after # changes", () => {
    visit("/wiki/vehicles");
    render(<WikiMovedSections />);
    expect(navigation.router.replace).not.toHaveBeenCalled();

    visit("/wiki/vehicles#routes");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(navigation.router.replace.mock.calls).toEqual([["/wiki/trains#routes"]]);
  });

  it("forwards after a client-side navigation and stops at the new address", () => {
    visit("/wiki/war");
    const view = render(<WikiMovedSections />);

    visit("/wiki/vehicles?vehicle=scout#tracks");
    view.rerender(<WikiMovedSections />);
    expect(navigation.router.replace.mock.calls).toEqual([["/wiki/trains#tracks"]]);

    visit("/wiki/trains#tracks");
    view.rerender(<WikiMovedSections />);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(navigation.router.replace).toHaveBeenCalledTimes(1);
  });

  it("sends a click on an old link straight to the new address, also on the same page", () => {
    visit("/wiki/vehicles");
    const followed = vi.fn((event: React.MouseEvent) => event.preventDefault());
    const { getByText } = render(
      <>
        <WikiMovedSections />
        <a href="/wiki/vehicles#routes" onClick={(event) => !event.defaultPrevented && followed(event)}>
          moved
        </a>
        <a href="/wiki/vehicles#limits" onClick={followed}>
          stayed
        </a>
      </>,
    );
    fireEvent.click(getByText("moved"));
    expect(navigation.router.push.mock.calls).toEqual([["/wiki/trains#routes"]]);
    expect(followed).not.toHaveBeenCalled();
    expect(navigation.router.replace).not.toHaveBeenCalled();

    fireEvent.click(getByText("moved"), { ctrlKey: true });
    fireEvent.click(getByText("stayed"));
    expect(navigation.router.push).toHaveBeenCalledTimes(1);
  });

  it("stops listening when it is removed", () => {
    visit("/wiki/vehicles");
    render(<WikiMovedSections />).unmount();
    visit("/wiki/vehicles#routes");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    expect(navigation.router.replace).not.toHaveBeenCalled();
  });

  it("leaves sections that stayed, plain pages and odd hashes alone", () => {
    for (const [pathname, hash] of [
      ["/wiki/vehicles", "#construction"],
      ["/wiki/vehicles", ""],
      ["/wiki/trains", "#routes"],
      ["/wiki/vehicles", "#%E0%A4%A"],
      ["constructor", ""],
    ]) {
      expect(movedSectionTarget(pathname, hash)).toBeUndefined();
    }
    expect(movedSectionTarget("/wiki/vehicles/", "#routes")).toBe("/wiki/trains#routes");
  });

  it("never forwards twice", () => {
    for (const target of Object.values(movedSections)) expect(movedSections[target], target).toBeUndefined();
  });
});
