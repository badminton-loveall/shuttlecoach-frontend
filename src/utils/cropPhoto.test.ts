import { describe, it, expect } from 'vitest';
import { FRAME, centred, clampFraming, sourceSquare, zoomTo } from './cropPhoto';

const wide = { width: 800, height: 400 };

describe('photo framing', () => {
  it('starts with the middle of the picture filling the frame', () => {
    expect(sourceSquare(wide, centred(wide))).toEqual({ x: 200, y: 0, side: 400 });
  });

  it('cannot be dragged past an edge', () => {
    const left = clampFraming(wide, { ...centred(wide), x: 500, y: 500 });
    expect(left).toMatchObject({ x: 0, y: 0 });
    expect(clampFraming(wide, { zoom: 1, x: -9999, y: 0 }).x).toBe(FRAME - wide.width * (FRAME / wide.height));
  });

  it('zooms around the middle', () => {
    expect(sourceSquare(wide, zoomTo(wide, centred(wide), 2))).toEqual({ x: 300, y: 100, side: 200 });
  });
});
