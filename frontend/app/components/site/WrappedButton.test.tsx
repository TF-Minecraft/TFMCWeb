// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { getOverview } from "@/lib/wrapped/api";
import type { Overview } from "@/lib/wrapped/types";
import WrappedButton from "./WrappedButton";

vi.mock("@/lib/wrapped/api", () => ({ getOverview: vi.fn() }));
afterEach(cleanup);

const overview = (server: object | null) => ({ edition: { title: "The First 100 Days" }, server }) as Overview;

describe("the homepage's way to Wrapped", () => {
  it("is there while everyone may see the server's page", async () => {
    vi.mocked(getOverview).mockResolvedValue(overview({}));
    render(await WrappedButton());
    const link = screen.getByRole("link", { name: "TFMC Wrapped: the first 100 days" });
    expect(link.getAttribute("href")).toBe("/wrapped");
  });

  it("goes away while that page is hidden, unreleased or not answering", async () => {
    vi.mocked(getOverview).mockResolvedValue(overview(null));
    expect(await WrappedButton()).toBeNull();
    vi.mocked(getOverview).mockRejectedValue(new Error("maintenance"));
    expect(await WrappedButton()).toBeNull();
  });
});
