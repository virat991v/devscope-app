"use client";
import { useEffect, useRef, useState } from "react";

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const fn = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  return reduced;
}

/** Living two-value +/− field (electric blue on ink), reusable.
 *  Performance-safe: ~20fps throttle, DPR cap, pauses offscreen /
 *  hidden tab, single static frame under reduced motion. */
export default function FieldCanvas({ className = "", cellSize = 30 }: { className?: string; cellSize?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0, running = true, visible = true, last = 0, t = Math.random() * 100;
    let cols = 0, rows = 0, cell = cellSize, w = 0, h = 0;
    let cells: Float32Array = new Float32Array(0);
    const mouse = { x: -9999, y: -9999 };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.font = `${Math.round(cell * 0.62)}px "IBM Plex Mono", monospace`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const px = x * cell + cell / 2, py = y * cell + cell / 2;
          const wave = Math.sin(x * 0.32 + time * 0.9) + Math.cos(y * 0.4 - time * 0.7) + Math.sin((x + y) * 0.16 + time * 0.55);
          const dx = px - mouse.x, dy = py - mouse.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const boost = dist < 170 ? (1 - dist / 170) * 2.2 : 0;
          const v = wave + (cells[i] - 0.5) * 1.6 + boost;
          const strength = Math.min(1, Math.abs(v) / 2.4);
          const blink = 0.55 + 0.45 * Math.sin(time * 3.2 + cells[i] * 12.56 + x * 0.35 + y * 0.21);
          if (v > 0.45) {
            ctx.fillStyle = `rgba(0,23,255,${Math.min(1, (0.45 + strength * 0.7) * blink + boost * 0.25)})`;
            ctx.fillText("+", px, py);
          } else if (strength > 0.22) {
            ctx.fillStyle = `rgba(168,168,168,${(0.12 + strength * 0.3) * blink})`;
            ctx.fillText("−", px, py);
          }
        }
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = rect.width; h = rect.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cell = w < 640 ? Math.max(cellSize, 34) : cellSize;
      cols = Math.ceil(w / cell); rows = Math.ceil(h / cell);
      cells = new Float32Array(cols * rows);
      for (let i = 0; i < cells.length; i++) cells[i] = Math.random();
      draw(t);
    };

    const loop = (now: number) => {
      if (!running) return;
      raf = requestAnimationFrame(loop);
      if (reducedRef.current || !visible || document.hidden) return;
      if (now - last < 50) return;
      last = now; t += 0.16;
      const flips = Math.max(24, Math.floor(cells.length * 0.03));
      for (let k = 0; k < flips && cells.length; k++) {
        cells[Math.floor(Math.random() * cells.length)] = Math.random();
      }
      draw(t);
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left; mouse.y = e.clientY - rect.top;
    };
    const onLeave = () => { mouse.x = -9999; mouse.y = -9999; };
    const io = new IntersectionObserver((es) => { visible = es[0]?.isIntersecting ?? true; }, { threshold: 0.02 });
    io.observe(canvas);
    resize();
    raf = requestAnimationFrame(loop);
    window.addEventListener("resize", resize);
    canvas.parentElement?.addEventListener("pointermove", onMove);
    canvas.parentElement?.addEventListener("pointerleave", onLeave);
    return () => {
      running = false; cancelAnimationFrame(raf); io.disconnect();
      window.removeEventListener("resize", resize);
      canvas.parentElement?.removeEventListener("pointermove", onMove);
      canvas.parentElement?.removeEventListener("pointerleave", onLeave);
    };
  }, [cellSize]);

  return <canvas ref={canvasRef} aria-hidden className={`absolute inset-0 h-full w-full ${className}`} />;
}
