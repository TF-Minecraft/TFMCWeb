// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { lazy, Suspense } from "react";
import { afterEach, expect, it, vi } from "vitest";

import PreviewErrorBoundary from "./PreviewErrorBoundary";

afterEach(cleanup);

it("keeps a failed preview chunk inside the preview", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const Broken = lazy(() => Promise.reject(new Error("Failed to load chunk")));
  render(
    <form>
      <input aria-label="Name" defaultValue="kept" />
      <PreviewErrorBoundary>
        <Suspense fallback={<p>Loading preview</p>}>
          <Broken />
        </Suspense>
      </PreviewErrorBoundary>
    </form>,
  );

  expect(await screen.findByText(/preview could not load/)).toBeTruthy();
  expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("kept");
});
