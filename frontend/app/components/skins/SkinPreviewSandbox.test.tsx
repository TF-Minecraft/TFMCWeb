/** @vitest-environment jsdom */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { buildExtrudedItemGroup, ExtrudeDimensionError, MAX_EXTRUDE_DIM } from "../../../lib/skins/extrudeItem";
import SkinPreviewSandbox from "./SkinPreviewSandbox";

const modelPreviewSpy = vi.fn();
const armorPreviewSpy = vi.fn();

vi.mock("./ModelPreview", () => ({
  default: (props: Record<string, unknown>) => {
    modelPreviewSpy(props);
    return <div data-testid="model-preview" data-kind={String(props.kind ?? "")} />;
  },
}));

vi.mock("./ArmorPreview", () => ({
  default: (props: Record<string, unknown>) => {
    armorPreviewSpy(props);
    return <div data-testid="armor-preview" data-helmet3d={String(Boolean(props.helmet3d))} />;
  },
}));

afterEach(() => {
  cleanup();
  modelPreviewSpy.mockClear();
  armorPreviewSpy.mockClear();
});

/** Build a minimal PNG file with the given IHDR width and height. */
function makePng(name: string, w: number, h: number): File {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  bytes.set([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52], 8);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, w);
  view.setUint32(20, h);
  return new File([bytes], name, { type: "image/png" });
}

describe("SkinPreviewSandbox", () => {
  it("defaults to handheld 2D and passes picked textures to ModelPreview", async () => {
    render(<SkinPreviewSandbox />);

    expect(screen.getByRole("radio", { name: /^Handheld\b/ }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("model-preview").getAttribute("data-kind")).toBe("handheld");
    expect(screen.queryByRole("button", { name: "Clear files" })).toBeNull();

    const file = makePng("sword.png", 16, 16);
    fireEvent.change(screen.getByLabelText("Texture"), { target: { files: [file] } });

    expect(screen.getByRole("button", { name: "Clear files" })).toBeTruthy();
    const lastCall = modelPreviewSpy.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(lastCall.textureFile).toBe(file);
    expect(lastCall.flatTextureFile).toBe(file);
    expect(lastCall.canvasClassName).toBe("h-[360px]");

    fireEvent.click(screen.getByRole("button", { name: "Clear files" }));
    expect(screen.queryByRole("button", { name: "Clear files" })).toBeNull();
  });

  it("shows a soft dimension hint without blocking preview when PNG size differs", async () => {
    render(<SkinPreviewSandbox />);

    const file = makePng("big_sword.png", 32, 32);
    fireEvent.change(screen.getByLabelText("Texture"), { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByText(/32×32.*16×16.*still previewing/i)).toBeTruthy();
    });
    const lastCall = modelPreviewSpy.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(lastCall.textureFile).toBe(file);
  });

  it("exposes the grip height slider for large handheld", () => {
    render(<SkinPreviewSandbox />);

    fireEvent.click(screen.getByRole("radio", { name: /Large handheld/ }));
    const slider = screen.getByRole("slider", { name: "Grip height" });
    fireEvent.change(slider, { target: { value: "5.2" } });

    const lastCall = modelPreviewSpy.mock.calls.at(-1)?.[0] as Record<string, unknown>;
    expect(lastCall.kind).toBe("large_handheld");
    expect(lastCall.gripY).toBe(5.2);
  });

  it("switches to ArmorPreview and toggles 3D helmet slots", () => {
    render(<SkinPreviewSandbox />);

    fireEvent.click(screen.getByRole("radio", { name: /Armour set/ }));
    expect(screen.getByTestId("armor-preview")).toBeTruthy();
    expect(screen.queryByLabelText("Helmet model")).toBeNull();

    fireEvent.click(screen.getByLabelText("Include 3D helmet"));
    expect(screen.getByLabelText("Helmet model")).toBeTruthy();
    expect(screen.getByLabelText("Helmet texture")).toBeTruthy();
    expect(screen.getByTestId("armor-preview").getAttribute("data-helmet3d")).toBe("true");
  });

  it("caps flat item extrusion dimensions to prevent browser freezes", () => {
    const oversized = {
      width: MAX_EXTRUDE_DIM + 1,
      height: 16,
      data: new Uint8ClampedArray((MAX_EXTRUDE_DIM + 1) * 16 * 4),
    } as unknown as ImageData;
    expect(() => buildExtrudedItemGroup(oversized, new THREE.Texture())).toThrow(ExtrudeDimensionError);
  });
});
