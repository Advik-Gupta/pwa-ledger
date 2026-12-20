"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { fullQuad, type Quad } from "@/lib/scan";
import { Button } from "./ui";

export function ScanCrop({ canvas, initial, onConfirm, onRetake }: { canvas: HTMLCanvasElement; initial: Quad | null; onConfirm: (quad: Quad) => void; onRetake: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [quad, setQuad] = useState<Quad>(initial ?? fullQuad(canvas.width, canvas.height));
  const src = useMemo(() => canvas.toDataURL("image/jpeg", 0.8), [canvas]);
  const dragging = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = size.w && size.h ? Math.min(size.w / canvas.width, size.h / canvas.height) : 0;
  const dw = canvas.width * scale;
  const dh = canvas.height * scale;
  const ox = (size.w - dw) / 2;
  const oy = (size.h - dh) / 2;

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const i = dragging.current;
      const el = box.current;
      if (i === null || !el || !scale) return;
      const rect = el.getBoundingClientRect();
      const x = Math.min(canvas.width, Math.max(0, (e.clientX - rect.left - ox) / scale));
      const y = Math.min(canvas.height, Math.max(0, (e.clientY - rect.top - oy) / scale));
      setQuad((q) => q.map((p, j) => (j === i ? { x, y } : p)) as Quad);
    };
    const up = () => {
      dragging.current = null;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [scale, ox, oy, canvas.width, canvas.height]);

  const pts = quad.map((p) => ({ x: ox + p.x * scale, y: oy + p.y * scale }));

  return (
    <div className="flex h-full flex-col">
      <p className="px-5 pb-3 text-[15px] text-muted">{initial ? "We found the bill. Drag the corners if they are off." : "Drag the corners onto the bill's edges."}</p>
      <div ref={box} className="relative mx-4 min-h-0 flex-1 touch-none select-none overflow-hidden rounded-[20px] bg-black">
        {scale > 0 && (
          <>
            <img src={src} alt="Your photo" draggable={false} className="absolute" style={{ left: ox, top: oy, width: dw, height: dh }} />
            <svg className="absolute inset-0 h-full w-full" aria-hidden>
              <defs>
                <mask id="crop-mask">
                  <rect width="100%" height="100%" fill="white" />
                  <polygon points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="black" />
                </mask>
              </defs>
              <rect width="100%" height="100%" fill="rgba(0,0,0,0.5)" mask="url(#crop-mask)" />
              <polygon points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="var(--accent)" strokeWidth={2.5} />
            </svg>
            {pts.map((p, i) => (
              <button
                key={i}
                type="button"
                aria-label={["Top left corner", "Top right corner", "Bottom right corner", "Bottom left corner"][i]}
                onPointerDown={(e) => {
                  e.preventDefault();
                  dragging.current = i;
                }}
                className="absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
                style={{ left: p.x, top: p.y }}
              >
                <span className="h-6 w-6 rounded-full border-[3px] border-white bg-accent shadow-soft" />
              </button>
            ))}
          </>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3">
        <Button onClick={onRetake}>Retake</Button>
        <Button onClick={() => onConfirm(fullQuad(canvas.width, canvas.height))}>Full photo</Button>
        <Button variant="primary" onClick={() => onConfirm(quad)}>
          Read bill
        </Button>
      </div>
    </div>
  );
}
