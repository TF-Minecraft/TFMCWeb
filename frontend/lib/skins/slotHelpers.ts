import { expectedSizeForField, isModelField, isRanged3dKind, type SkinKind } from "./sizes";

export const SKIN_FIELD_LABELS: Record<string, string> = {
  helmet: "Helmet icon",
  helmet_texture: "Helmet texture",
  helmet_model: "Helmet model",
  chestplate: "Chestplate icon",
  leggings: "Leggings icon",
  boots: "Boots icon",
  layer_1: "Layer 1",
  layer_2: "Layer 2",
  texture: "Texture",
  model: "Model",
  carry_model: "Carry model",
  reload_model: "Reload model",
  aim_model: "Aim model",
  pull_0: "Pull 0",
  pull_1: "Pull 1",
  pull_2: "Pull 2",
  charged: "Charged",
  pull_0_model: "Pull 0 model",
  pull_1_model: "Pull 1 model",
  pull_2_model: "Pull 2 model",
  charged_model: "Charged model",
  unsigned: "Unsigned cover",
  signed: "Signed cover",
};

export function isFlatPreviewKind(kind: SkinKind): boolean {
  return (
    kind === "handheld" || kind === "large_handheld" || kind === "bow" || kind === "large_bow" || kind === "crossbow"
  );
}

export function slotLabel(kind: SkinKind, field: string): string {
  if (field === "texture" && (kind === "bow" || kind === "large_bow" || kind === "crossbow")) {
    return "Standby";
  }
  if (field === "model" && isRanged3dKind(kind)) {
    return "Standby model";
  }
  return SKIN_FIELD_LABELS[field] || field;
}

export function slotHint(kind: SkinKind, field: string): string {
  if (isModelField(field)) return "Java Block/Item JSON";
  const size = expectedSizeForField(kind, field);
  if (!size) return isRanged3dKind(kind) ? "PNG, any size · shared by every model" : "PNG, any size";
  return `${size.w}×${size.h} PNG`;
}

export function acceptForField(field: string): string {
  return isModelField(field) ? "application/json,.json" : "image/png,.png";
}
