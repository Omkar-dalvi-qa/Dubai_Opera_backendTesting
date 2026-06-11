import QRCode from "qrcode";
import { createCanvas } from "canvas";

const DOT_RADIUS = 3;

const DOT_SIZE = 12;
const PADDING = 20;

const FINDER_OUTER_RADIUS = 5;
const FINDER_INNER_RADIUS = 4;
const FINDER_CENTER_RADIUS = 2.5;

export async function loadQrBuffer(
  text: string,
): Promise<Buffer> {
  const qr = QRCode.create(text, {
    errorCorrectionLevel: "H",
  });

  const moduleCount = qr.modules.size;

  const canvasSize =
    moduleCount * DOT_SIZE + PADDING * 2;

  const canvas = createCanvas(
    canvasSize,
    canvasSize,
  );

  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(
    0,
    0,
    canvasSize,
    canvasSize,
  );

  const qrColor = "#6E1518";

  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      const isDark = qr.modules.get(row, col);

      if (!isDark) continue;

      const inTopLeft =
        row < 7 && col < 7;

      const inTopRight =
        row < 7 &&
        col >= moduleCount - 7;

      const inBottomLeft =
        row >= moduleCount - 7 &&
        col < 7;

      if (
        inTopLeft ||
        inTopRight ||
        inBottomLeft
      ) {
        continue;
      }

      const x =
        PADDING + col * DOT_SIZE;

      const y =
        PADDING + row * DOT_SIZE;

      ctx.fillStyle = qrColor;

      ctx.beginPath();

      ctx.roundRect(
        x + 1,
        y + 1,
        DOT_SIZE - 2,
        DOT_SIZE - 2,
        DOT_RADIUS, // controlled from one place
      );

      ctx.fill();
    }
  }

  drawFinderPattern(
    ctx,
    PADDING,
    PADDING,
    DOT_SIZE * 7,
    qrColor,
  );

  drawFinderPattern(
    ctx,
    PADDING +
      (moduleCount - 7) * DOT_SIZE,
    PADDING,
    DOT_SIZE * 7,
    qrColor,
  );

  drawFinderPattern(
    ctx,
    PADDING,
    PADDING +
      (moduleCount - 7) * DOT_SIZE,
    DOT_SIZE * 7,
    qrColor,
  );

  return canvas.toBuffer("image/png");
}

function drawFinderPattern(
  ctx: any,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  ctx.fillStyle = color;

  ctx.beginPath();

  ctx.roundRect(
    x,
    y,
    size,
    size,
    FINDER_OUTER_RADIUS,
  );

  ctx.fill();

  const whiteSize = size * 0.58;

  const whiteOffset =
    (size - whiteSize) / 2;

  ctx.fillStyle = "#FFFFFF";

  ctx.beginPath();

  ctx.roundRect(
    x + whiteOffset,
    y + whiteOffset,
    whiteSize,
    whiteSize,
    FINDER_INNER_RADIUS,
  );

  ctx.fill();

  const centerSize = size * 0.28;

  const centerOffset =
    (size - centerSize) / 2;

  ctx.fillStyle = color;

  ctx.beginPath();

  ctx.roundRect(
    x + centerOffset,
    y + centerOffset,
    centerSize,
    centerSize,
    FINDER_CENTER_RADIUS,
  );

  ctx.fill();
}