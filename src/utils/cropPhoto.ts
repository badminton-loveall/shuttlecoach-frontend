/** Side of the square the photo is framed in on screen, and of the saved picture. */
export const FRAME = 260;
const OUTPUT = 256;

/** Where the image sits in the frame: its top-left corner and how much it is enlarged. */
export interface Framing {
  x: number;
  y: number;
  zoom: number;
}

interface Size {
  width: number;
  height: number;
}

/** Screen pixels per image pixel. At zoom 1 the image just covers the frame. */
export const scaleOf = (image: Size, zoom: number) => Math.max(FRAME / image.width, FRAME / image.height) * zoom;

/** Keeps the frame fully covered by the image. */
export function clampFraming(image: Size, framing: Framing): Framing {
  const scale = scaleOf(image, framing.zoom);
  const clamp = (value: number, length: number) => Math.min(0, Math.max(FRAME - length * scale, value));
  return { zoom: framing.zoom, x: clamp(framing.x, image.width), y: clamp(framing.y, image.height) };
}

export const centred = (image: Size): Framing => {
  const scale = scaleOf(image, 1);
  return { zoom: 1, x: (FRAME - image.width * scale) / 2, y: (FRAME - image.height * scale) / 2 };
};

/** Changes the zoom around the middle of the frame. */
export function zoomTo(image: Size, framing: Framing, zoom: number): Framing {
  const ratio = scaleOf(image, zoom) / scaleOf(image, framing.zoom);
  const mid = FRAME / 2;
  return clampFraming(image, { zoom, x: mid - (mid - framing.x) * ratio, y: mid - (mid - framing.y) * ratio });
}

/** The part of the image inside the frame, in image pixels. */
export function sourceSquare(image: Size, framing: Framing) {
  const scale = scaleOf(image, framing.zoom);
  return { x: 0 - framing.x / scale, y: 0 - framing.y / scale, side: FRAME / scale };
}

/** The framed part as a small JPEG data URL (about 20 KB), saved with the record itself. */
export function renderCrop(element: HTMLImageElement, framing: Framing): string {
  const { x, y, side } = sourceSquare({ width: element.naturalWidth, height: element.naturalHeight }, framing);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = OUTPUT;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff'; // JPEG has no transparency
  context.fillRect(0, 0, OUTPUT, OUTPUT);
  context.drawImage(element, x, y, side, side, 0, 0, OUTPUT, OUTPUT);
  return canvas.toDataURL('image/jpeg', 0.85);
}
