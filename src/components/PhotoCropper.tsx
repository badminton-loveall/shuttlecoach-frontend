import React, { useRef, useState } from 'react';
import { Modal } from './Modal';
import { FRAME, centred, clampFraming, renderCrop, scaleOf, zoomTo, type Framing } from '../utils/cropPhoto';

interface Props {
  /** The picked image, as a URL */
  src: string;
  onCrop: (photo: string) => void;
  onCancel: () => void;
  onError: () => void;
}

/** Drag to position and zoom to resize, inside a round frame. */
export const PhotoCropper: React.FC<Props> = ({ src, onCrop, onCancel, onError }) => {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [framing, setFraming] = useState<Framing>({ x: 0, y: 0, zoom: 1 });
  const image = useRef<HTMLImageElement>(null);
  const from = useRef<{ x: number; y: number } | null>(null);

  const move = (dx: number, dy: number) =>
    size && setFraming((f) => clampFraming(size, { ...f, x: f.x + dx, y: f.y + dy }));

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
    if (!step) return;
    e.preventDefault();
    move(step[0], step[1]);
  };

  return (
    <Modal title="Adjust photo" size="small" onClose={onCancel}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-md)' }}>
        <p className="text-small">Drag the photo to position it, and use the slider to resize.</p>
        <div
          aria-label="Photo position"
          tabIndex={0}
          onKeyDown={onKeyDown}
          onPointerDown={(e) => {
            from.current = { x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!from.current) return;
            move(e.clientX - from.current.x, e.clientY - from.current.y);
            from.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={() => (from.current = null)}
          onPointerCancel={() => (from.current = null)}
          style={{ width: FRAME, height: FRAME, position: 'relative', overflow: 'hidden', cursor: 'grab', touchAction: 'none', borderRadius: 'var(--radius-md)', flexShrink: 0 }}
        >
          <img
            ref={image}
            src={src}
            alt="Being cropped"
            draggable={false}
            onError={onError}
            onLoad={(e) => {
              const loaded = { width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight };
              setSize(loaded);
              setFraming(centred(loaded));
            }}
            style={{
              position: 'absolute',
              left: framing.x,
              top: framing.y,
              width: size ? size.width * scaleOf(size, framing.zoom) : FRAME,
              maxWidth: 'none',
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          />
          {/* Dims what falls outside the round photo */}
          <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', boxShadow: '0 0 0 999px rgba(0, 0, 0, 0.5)', pointerEvents: 'none' }} />
        </div>
        <input
          type="range"
          aria-label="Zoom"
          min="1"
          max="4"
          step="0.01"
          value={framing.zoom}
          onChange={(e) => size && setFraming((f) => zoomTo(size, f, Number(e.target.value)))}
          style={{ width: FRAME }}
        />
        <div style={{ display: 'flex', gap: 'var(--space-sm)' }}>
          <button type="button" className="btn btn-secondary" style={{ width: 'auto' }} onClick={onCancel}>Cancel</button>
          <button type="button" className="btn btn-primary" style={{ width: 'auto' }} disabled={!size} onClick={() => image.current && onCrop(renderCrop(image.current, framing))}>
            Use photo
          </button>
        </div>
      </div>
    </Modal>
  );
};
