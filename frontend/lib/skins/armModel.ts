// Arm detection is plain canvas work. It lives apart from steveMannequin, which
// imports three.js, so pages can detect a skin's arms without loading three.

export type ArmModel = "default" | "slim";

function computeSkinScale(width: number): number {
  return width / 64;
}

function hasTransparency(ctx: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number): boolean {
  const imgData = ctx.getImageData(x0, y0, w, h);
  for (let i = 3; i < imgData.data.length; i += 4) {
    if (imgData.data[i] !== 0xff) return true;
  }
  return false;
}

function isAreaBlack(ctx: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number): boolean {
  const imgData = ctx.getImageData(x0, y0, w, h);
  for (let i = 0; i < imgData.data.length; i += 4) {
    if (
      imgData.data[i] !== 0 ||
      imgData.data[i + 1] !== 0 ||
      imgData.data[i + 2] !== 0 ||
      imgData.data[i + 3] !== 0xff
    ) {
      return false;
    }
  }
  return true;
}

function isAreaWhite(ctx: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number): boolean {
  const imgData = ctx.getImageData(x0, y0, w, h);
  for (let i = 0; i < imgData.data.length; i += 4) {
    if (
      imgData.data[i] !== 0xff ||
      imgData.data[i + 1] !== 0xff ||
      imgData.data[i + 2] !== 0xff ||
      imgData.data[i + 3] !== 0xff
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Auto-detect slim vs classic arms (same rules as skinview-utils inferModelType).
 * Checks the 2px strips that classic arms use but slim leaves unused.
 */
export function inferArmModel(source: CanvasImageSource & { width: number; height: number }): ArmModel {
  const width = source.width;
  const height = source.height;
  if (!width || !height || width < 64 || height < 32) return "default";

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return "default";
  ctx.drawImage(source, 0, 0);

  const scale = computeSkinScale(width);
  const checkTransparency = (x: number, y: number, w: number, h: number) =>
    hasTransparency(ctx, x * scale, y * scale, w * scale, h * scale);
  const checkBlack = (x: number, y: number, w: number, h: number) =>
    isAreaBlack(ctx, x * scale, y * scale, w * scale, h * scale);
  const checkWhite = (x: number, y: number, w: number, h: number) =>
    isAreaWhite(ctx, x * scale, y * scale, w * scale, h * scale);

  const isSlim =
    checkTransparency(50, 16, 2, 4) ||
    checkTransparency(54, 20, 2, 12) ||
    checkTransparency(42, 48, 2, 4) ||
    checkTransparency(46, 52, 2, 12) ||
    (checkBlack(50, 16, 2, 4) && checkBlack(54, 20, 2, 12) && checkBlack(42, 48, 2, 4) && checkBlack(46, 52, 2, 12)) ||
    (checkWhite(50, 16, 2, 4) && checkWhite(54, 20, 2, 12) && checkWhite(42, 48, 2, 4) && checkWhite(46, 52, 2, 12));

  return isSlim ? "slim" : "default";
}
