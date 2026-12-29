"use client";

import { useEffect, useMemo, useState } from "react";
import { GRIP_Y_DEFAULT, GRIP_Y_MAX, GRIP_Y_MIN } from "../../../lib/skins/flatItemDisplay";
import {
  expectedSizeForField,
  fileFieldsForKind,
  isBookKind,
  isGunKind,
  isModel3dKind,
  isModelField,
  isRanged3dKind,
  mcmetaAllowed,
  mcmetaField,
  readPngSize,
  type SkinKind,
} from "../../../lib/skins/sizes";
import { acceptForField, isFlatPreviewKind, slotHint, slotLabel } from "../../../lib/skins/slotHelpers";
import { assertAnimatedTexture, readTextureAnimationFile } from "../../../lib/textureAnimation";
import ArmorPreview from "./ArmorPreview";
import FancyCheckbox from "./FancyCheckbox";
import FileSlot from "./FileSlot";
import { KindHelpPanel, KindHelpToggle, useKindHelpId } from "./KindHelp";
import ModelPreview from "./ModelPreview";

export type PreviewKind = Exclude<SkinKind, "vehicle"> | "generated";

type KindOption = {
  id: PreviewKind;
  label: string;
  detail: string;
  group: "2D items" | "3D models" | "Armour";
};

const PREVIEW_KINDS: readonly KindOption[] = [
  { id: "handheld", label: "Handheld", detail: "16×16 flat", group: "2D items" },
  { id: "large_handheld", label: "Large handheld", detail: "32×32 + grip", group: "2D items" },
  { id: "generated", label: "Flat item", detail: "Generated display", group: "2D items" },
  { id: "bow", label: "Bow", detail: "16×16 · frames", group: "2D items" },
  { id: "large_bow", label: "Large bow", detail: "32×32 · frames", group: "2D items" },
  { id: "crossbow", label: "Crossbow", detail: "16×16 · frames", group: "2D items" },
  { id: "book", label: "Book", detail: "16×16 cover", group: "2D items" },
  { id: "item_3d", label: "Item 3D", detail: "Model + texture", group: "3D models" },
  { id: "shield", label: "Shield 3D", detail: "Idle & blocking", group: "3D models" },
  { id: "helmet_3d", label: "Helmet 3D", detail: "Head model", group: "3D models" },
  { id: "mask", label: "Mask", detail: "Head model", group: "3D models" },
  { id: "bow_3d", label: "3D bow", detail: "Texture + models", group: "3D models" },
  { id: "crossbow_3d", label: "3D crossbow", detail: "Texture + models", group: "3D models" },
  { id: "gun", label: "Gun", detail: "Carry · reload · aim", group: "3D models" },
  { id: "armor_set", label: "Armour set", detail: "Layers + 3D helm", group: "Armour" },
];

const GROUPS: readonly KindOption["group"][] = ["2D items", "3D models", "Armour"];

function previewFields(kind: PreviewKind, helmet3d: boolean): readonly string[] {
  if (kind === "generated") return ["texture"];
  if (kind === "book") return ["texture"];
  if (kind === "armor_set") {
    return helmet3d ? ["layer_1", "layer_2", "helmet_model", "helmet_texture"] : ["layer_1", "layer_2"];
  }
  return fileFieldsForKind(kind);
}

function previewSlotLabel(kind: PreviewKind, field: string): string {
  if (kind === "generated") return "Texture";
  if (kind === "book") return "Cover texture";
  return slotLabel(kind, field);
}

function previewSlotHint(kind: PreviewKind, field: string): string {
  if (kind === "generated") return "16×16 PNG (any PNG previews)";
  if (kind === "book") return "16×16 PNG";
  if (kind === "armor_set") {
    if (field === "layer_1") return "64×32 PNG · helmet, chest, boots";
    if (field === "layer_2") return "64×32 PNG · leggings";
  }
  return slotHint(kind, field);
}

function expectedPreviewSize(kind: PreviewKind, field: string): { w: number; h: number } | null {
  if (kind === "generated") return { w: 16, h: 16 };
  if (kind === "book") return { w: 16, h: 16 };
  return expectedSizeForField(kind, field);
}

/** Local-only 3D previewer inside Profile → Skins; no token or submission needed. */
export default function SkinPreviewSandbox() {
  const [kind, setKind] = useState<PreviewKind>("handheld");
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [gripY, setGripY] = useState<number>(GRIP_Y_DEFAULT);
  const [helmet3d, setHelmet3d] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [sizeNotes, setSizeNotes] = useState<Record<string, string>>({});
  const [resetGen, setResetGen] = useState(0);
  const helpId = useKindHelpId();

  const fields = useMemo(() => previewFields(kind, helmet3d), [kind, helmet3d]);
  const hasAnyFile = Object.values(files).some(Boolean);

  function setFile(field: string, file: File | null) {
    setFiles((prev) => ({ ...prev, [field]: file }));
  }

  function clearFiles() {
    setFiles({});
    setSizeNotes({});
    setResetGen((g) => g + 1);
  }

  function changeKind(next: PreviewKind) {
    if (next === kind) return;
    setKind(next);
    setSizeNotes({});
  }

  // Soft dimension check: never blocks previewing, only hints when a PNG differs from TFMC submission sizes.
  useEffect(() => {
    let cancelled = false;
    const checks: Promise<readonly [string, string | null]>[] = [];

    for (const field of fields) {
      if (isModelField(field)) continue;
      const file = files[field];
      const expected = expectedPreviewSize(kind, field);
      if (!file || !expected) continue;
      const animFile = files[mcmetaField(field)] ?? null;

      checks.push(
        readPngSize(file)
          .then(async (actual) => {
            const label = previewSlotLabel(kind, field);
            if (animFile) {
              try {
                const metadata = await readTextureAnimationFile(animFile, label);
                assertAnimatedTexture(actual, metadata, expected, label);
                return [field, null] as const;
              } catch (err) {
                const detail = err instanceof Error ? err.message : `${label} animation does not match TFMC rules`;
                return [field, `${detail} — still previewing.`] as const;
              }
            }
            if (actual.w === expected.w && actual.h === expected.h) {
              return [field, null] as const;
            }
            return [
              field,
              `${label} is ${actual.w}×${actual.h} (TFMC submissions expect ${expected.w}×${expected.h}) — still previewing.`,
            ] as const;
          })
          .catch(() => [field, null] as const),
      );
    }

    void Promise.all(checks).then((results) => {
      if (cancelled) return;
      const next: Record<string, string> = {};
      for (const [field, note] of results) {
        if (note) next[field] = note;
      }
      setSizeNotes(next);
    });

    return () => {
      cancelled = true;
    };
  }, [kind, helmet3d, fields, files]);

  const isArmor = kind === "armor_set";
  const isFlat = kind === "generated" || isBookKind(kind) || isFlatPreviewKind(kind);
  const isRanged3d = kind !== "generated" && isRanged3dKind(kind);
  const isGun = kind !== "generated" && isGunKind(kind);
  const isModel3d = kind !== "generated" && isModel3dKind(kind);

  const noteList = Object.values(sizeNotes);

  return (
    <div className="mt-6 flex flex-col gap-6">
      <p className="text-sm text-[var(--tfmc-mist)]">
        Test 2D item textures, 3D Blockbench models, and armour layers directly in your browser without using a skin
        token. Files stay on your device and are never uploaded.
      </p>

      <fieldset className="flex flex-col gap-3 border-0 p-0">
        <legend className="sr-only">Preview type</legend>
        <div className="flex flex-col gap-3">
          {GROUPS.map((group) => (
            <div key={group} className="flex flex-col gap-1.5">
              <span className="text-xs font-medium uppercase tracking-wide text-[var(--tfmc-mist)]">{group}</span>
              <div role="radiogroup" aria-label={group} className="flex flex-wrap gap-1.5">
                {PREVIEW_KINDS.filter((opt) => opt.group === group).map((opt) => {
                  const selected = kind === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => changeKind(opt.id)}
                      className={`rounded-sm border px-3 py-1.5 text-left text-xs transition ${
                        selected
                          ? "border-[var(--tfmc-accent)] bg-[color-mix(in_srgb,var(--tfmc-accent)_18%,var(--tfmc-forest))] text-[var(--tfmc-cream)] shadow-[inset_3px_0_0_0_var(--tfmc-accent)]"
                          : "border-[color-mix(in_srgb,var(--tfmc-cream)_16%,transparent)] bg-[color-mix(in_srgb,var(--tfmc-forest)_55%,transparent)] text-[var(--tfmc-stone)] hover:border-[color-mix(in_srgb,var(--tfmc-accent)_45%,var(--tfmc-cream))] hover:text-[var(--tfmc-cream)]"
                      }`}
                    >
                      <span className="font-medium">{opt.label}</span>{" "}
                      <span className="ml-1.5 text-[11px] text-[var(--tfmc-mist)]">{opt.detail}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {kind !== "generated" ? (
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-center gap-2">
              <KindHelpToggle open={helpOpen} panelId={helpId} onToggle={() => setHelpOpen((v) => !v)} />
              <span className="text-xs text-[var(--tfmc-mist)]">
                How {PREVIEW_KINDS.find((k) => k.id === kind)?.label.toLowerCase()} skins work on TFMC
              </span>
            </div>
            <KindHelpPanel kind={kind} open={helpOpen} id={helpId} />
          </div>
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {isArmor ? (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-[var(--tfmc-cream)]">
              <FancyCheckbox checked={helmet3d} onChange={setHelmet3d} className="mt-0" />
              Include 3D helmet
            </label>
          ) : (
            <span className="text-sm font-medium text-[var(--tfmc-stone)]">Files</span>
          )}
          {hasAnyFile ? (
            <button
              type="button"
              onClick={clearFiles}
              className="rounded-sm border border-[color-mix(in_srgb,var(--tfmc-cream)_20%,transparent)] px-2.5 py-1 text-xs text-[var(--tfmc-mist)] transition hover:border-[var(--tfmc-accent)] hover:text-[var(--tfmc-cream)]"
            >
              Clear files
            </button>
          ) : null}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map((field) => {
            const animAllowed = mcmetaAllowed(field);
            const animKey = mcmetaField(field);
            return (
              <FileSlot
                key={`${kind}-${field}`}
                label={previewSlotLabel(kind, field)}
                hint={previewSlotHint(kind, field)}
                accept={acceptForField(field)}
                file={files[field] ?? null}
                emptyLabel="Optional"
                onPick={(f) => setFile(field, f)}
                animation={
                  animAllowed
                    ? {
                        file: files[animKey] ?? null,
                        onPick: (f) => setFile(animKey, f),
                        onClear: () => setFile(animKey, null),
                      }
                    : undefined
                }
              />
            );
          })}
        </div>

        {kind === "large_handheld" ? (
          <fieldset className="flex flex-col gap-2 border-0 p-0">
            <legend className="text-sm font-medium text-[var(--tfmc-stone)]">Grip height</legend>
            <label className="flex items-center gap-3 text-sm text-[var(--tfmc-cream)]">
              <span className="shrink-0 text-xs text-[var(--tfmc-mist)]">Low</span>
              <input
                type="range"
                min={GRIP_Y_MIN}
                max={GRIP_Y_MAX}
                step={0.1}
                value={gripY}
                onChange={(e) => setGripY(Number(e.target.value))}
                className="min-w-0 flex-1 accent-[var(--tfmc-accent)]"
                aria-label="Grip height"
              />
              <span className="shrink-0 text-xs text-[var(--tfmc-mist)]">High</span>
              <span className="w-10 shrink-0 tabular-nums text-xs text-[var(--tfmc-cream)]">{gripY.toFixed(1)}</span>
            </label>
          </fieldset>
        ) : null}

        {noteList.length > 0 ? (
          <div className="rounded-sm border border-[color-mix(in_srgb,var(--tfmc-accent)_35%,transparent)] bg-[color-mix(in_srgb,var(--tfmc-accent)_8%,transparent)] px-3 py-2 text-xs text-[var(--tfmc-stone)]">
            {noteList.map((note) => (
              <p key={note} className="m-0">
                {note}
              </p>
            ))}
          </div>
        ) : null}

        {isArmor ? (
          <ArmorPreview
            key={`armor-${resetGen}`}
            layer1File={files.layer_1 ?? null}
            layer2File={files.layer_2 ?? null}
            helmet3d={helmet3d}
            helmetModelFile={files.helmet_model ?? null}
            helmetTextureFile={files.helmet_texture ?? null}
            helmetTextureMcmetaFile={files[mcmetaField("helmet_texture")] ?? null}
            canvasClassName="h-[360px]"
          />
        ) : (
          <ModelPreview
            key={`${kind}-${resetGen}`}
            kind={kind}
            modelFile={isModel3d ? (files.model ?? null) : null}
            textureFile={files.texture ?? null}
            textureMcmetaFile={files[mcmetaField("texture")] ?? null}
            gunModels={
              isGun
                ? {
                    carry: files.carry_model ?? null,
                    reload: files.reload_model ?? null,
                    aim: files.aim_model ?? null,
                  }
                : undefined
            }
            frameModels={
              isRanged3d
                ? {
                    texture: files.model ?? null,
                    pull_0: files.pull_0_model ?? null,
                    pull_1: files.pull_1_model ?? null,
                    pull_2: files.pull_2_model ?? null,
                    charged: files.charged_model ?? null,
                  }
                : undefined
            }
            flatTextureFile={isFlat ? (files.texture ?? null) : null}
            flatFrames={
              isFlat && kind !== "generated" && kind !== "book"
                ? {
                    texture: files.texture ?? null,
                    pull_0: files.pull_0 ?? null,
                    pull_1: files.pull_1 ?? null,
                    pull_2: files.pull_2 ?? null,
                    charged: files.charged ?? null,
                  }
                : undefined
            }
            flatMcmeta={
              isFlat
                ? {
                    texture: files[mcmetaField("texture")] ?? null,
                    pull_0: files[mcmetaField("pull_0")] ?? null,
                    pull_1: files[mcmetaField("pull_1")] ?? null,
                    pull_2: files[mcmetaField("pull_2")] ?? null,
                    charged: files[mcmetaField("charged")] ?? null,
                  }
                : undefined
            }
            gripY={kind === "large_handheld" ? gripY : null}
            canvasClassName="h-[360px]"
          />
        )}
      </div>
    </div>
  );
}
