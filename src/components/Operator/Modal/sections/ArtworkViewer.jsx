import { useLayoutEffect, useRef, useState } from "react";
import { EyeOff, X } from "lucide-react";
import ArtworkDownload from "./ArtworkDownload";
import "./ArtworkViewer.css";

const initial = { x: 0, y: 0, scale: 1 };
const control = "ak-steel-btn-idle grid size-11 shrink-0 place-items-center rounded-md md:size-9";
const transform = v => `translate3d(${v.x}px,${v.y}px,0) scale(${v.scale})`;

function gesture(points) {
  const [a, b = a] = points.values();
  return {
    x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
    distance: Math.hypot(a.x - b.x, a.y - b.y),
  };
}

// Match the visible artwork, including the empty margins of object-fit: contain.
function origin(source, stage) {
  const rect = source.getBoundingClientRect();
  const fit = (w, h) => Math.min(w / source.naturalWidth, h / source.naturalHeight);
  return transform({
    x: rect.left + rect.width / 2 - stage.clientWidth / 2,
    y: rect.top + rect.height / 2 - stage.clientHeight / 2,
    scale: fit(rect.width, rect.height) / fit(stage.clientWidth, stage.clientHeight),
  });
}

export default function ArtworkViewer({ source, src, name, close, initialScale = 1 }) {
  const dialog = useRef(null);
  const image = useRef(null);
  const points = useRef(new Map());
  const tap = useRef(null);
  const closing = useRef(false);
  const [view, setView] = useState({ ...initial, scale: initialScale });
  const [hidden, setHidden] = useState(false);
  const [dragging, setDragging] = useState(false);
  const percent = Math.round(view.scale * 100);

  useLayoutEffect(() => {
    const el = dialog.current;
    const img = image.current;
    el.showModal();
    const motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (motion) {
      const timing = { duration: 300, easing: "cubic-bezier(.2,.75,.25,1)" };
      img.animate([{ transform: origin(source, el) }, { transform: img.style.transform }], timing);
      el.animate([{ backgroundColor: "transparent" }, { backgroundColor: "black" }], timing);
    }
    source.style.visibility = "hidden";
    const wheel = e => {
      e.preventDefault();
      const step = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
      zoom(Math.exp(-e.deltaY * step * 0.002), e.clientX, e.clientY);
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      source.style.visibility = "";
      el.removeEventListener("wheel", wheel);
      el.close();
    };
  }, [source]);

  function dismiss() {
    if (closing.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return close();
    closing.current = true;
    setHidden(true);
    const el = dialog.current;
    const img = image.current;
    const timing = { duration: 220, easing: "ease-out", fill: "forwards" };
    el.animate([{ backgroundColor: "black" }, { backgroundColor: "transparent" }], timing);
    img.animate([{ transform: getComputedStyle(img).transform }, { transform: origin(source, el) }], timing).onfinish = close;
  }

  function zoom(factor, x = innerWidth / 2, y = innerHeight / 2, dx = 0, dy = 0) {
    const w = innerWidth / 2, h = innerHeight / 2;
    setView(prev => {
      const scale = Math.min(6, Math.max(0.25, prev.scale * factor));
      const delta = 1 - scale / prev.scale;
      return {
        scale,
        x: prev.x + dx + (x - w - prev.x) * delta,
        y: prev.y + dy + (y - h - prev.y) * delta,
      };
    });
  }

  function start(e) {
    if (e.button !== 0 || closing.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = { x: e.clientX, y: e.clientY };
    points.current.set(e.pointerId, point);
    tap.current = points.current.size === 1 ? point : null;
    setDragging(true);
  }

  function move(e) {
    const active = points.current;
    if (!active.has(e.pointerId)) return;
    if (tap.current && Math.hypot(e.clientX - tap.current.x, e.clientY - tap.current.y) <= 4) return;
    tap.current = null;
    const before = gesture(active);
    active.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = gesture(active);
    zoom(before.distance ? after.distance / before.distance : 1,
      before.x, before.y, after.x - before.x, after.y - before.y);
  }

  function end(e) {
    if (!points.current.delete(e.pointerId)) return;
    if (!points.current.size) setDragging(false);
    if (tap.current && e.type === "pointerup") setHidden(v => !v);
    tap.current = null;
  }

  return (
    <dialog ref={dialog} aria-label={name} onCancel={e => { e.preventDefault(); dismiss(); }}
      onKeyDown={e => {
        if (e.key === "+" || e.key === "=") zoom(1.4);
        if (e.key === "-") zoom(1 / 1.4);
        if (e.key === "0") setView(initial);
        if (e.key.toLowerCase() === "h") setHidden(v => !v);
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-black p-0 text-white backdrop:bg-transparent">
      <div className="absolute inset-0 touch-none select-none cursor-grab active:cursor-grabbing"
        onPointerDown={start} onPointerMove={move} onPointerUp={end}
        onPointerCancel={end} onLostPointerCapture={end}>
        <img ref={image} src={src} alt={name} draggable={false}
          className="artwork-canvas pointer-events-none size-full object-contain will-change-transform"
          style={{ transform: transform(view), transition: dragging ? "none" : undefined }} />
      </div>
      {!hidden && <>
        <div className="absolute left-4 top-4"><ArtworkDownload src={src} /></div>
        <button aria-label="Đóng ảnh" onClick={dismiss} className={control + " absolute right-4 top-4"}><X /></button>
        <div className="absolute inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] mx-auto w-fit max-w-[95vw] rounded-lg bg-black/65 p-1.5">
          <div className="flex items-center gap-1">
            <input type="range" className="artwork-zoom" aria-label="Tỷ lệ ảnh"
              min="25" max="600" step="1" value={percent} aria-valuetext={percent + "%"}
              onChange={e => {
                const scale = e.target.valueAsNumber / 100;
                setView(prev => ({
                  scale,
                  x: prev.x * scale / prev.scale,
                  y: prev.y * scale / prev.scale,
                }));
              }} />
            <button className={control + " w-16 md:w-16 text-sm tabular-nums"} aria-label="Đặt lại ảnh"
              onClick={() => setView(initial)}>{percent}%</button>
            <button className={control} aria-label="Ẩn giao diện" onClick={() => setHidden(true)}><EyeOff size={18} /></button>
          </div>
          <p className="artwork-mouse-hint text-center text-xs text-white/80">
            Có thể di chuyển và lăn chuột để zoom
          </p>
        </div>
      </>}
    </dialog>
  );
}

