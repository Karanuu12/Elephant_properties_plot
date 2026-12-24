'use client';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { GalleryImage } from '@/lib/share';

export default function ZoomGallery({ images, labelPrefix }: { images: GalleryImage[]; labelPrefix?: (g: GalleryImage, i: number) => string }) {
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState('50% 50%');
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState<Set<string>>(new Set());
  const g = images[idx];
  // Preload the next image so swiping feels instant.
  useEffect(() => {
    const next = images[idx + 1];
    if (!next) return;
    const im = new Image();
    im.src = next.variants['1400'] || next.variants['828'];
    im.decode?.().catch(() => {});
  }, [idx, images]);
  const go = (i: number) => { setIdx(Math.max(0, Math.min(images.length - 1, i))); setZoom(false); setPan({ x: 0, y: 0 }); };
  const onScroll = () => { const el = scrollRef.current; if (!el || zoom) return; const i = Math.round(el.scrollLeft / el.clientWidth); if (i !== idx) { setIdx(i); setZoom(false); setPan({ x: 0, y: 0 }); } };
  if (!images.length || !g) return <div className="grid h-full place-items-center bg-ivory-2 text-[12px] tracking-[.14em] uppercase text-slate">Images to be added</div>;
  return (
    <div className="relative h-full w-full overflow-hidden bg-background">
      <div ref={scrollRef} onScroll={onScroll} className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto" aria-label="Images">
        {images.map((im, i) => (
          <div key={im.imageId} className="relative h-full w-full shrink-0 snap-center overflow-hidden"
            onPointerDown={(e) => { if (zoom) { drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; (e.target as Element).setPointerCapture?.(e.pointerId); } }}
            onPointerMove={(e) => { if (zoom && drag.current) setPan({ x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y }); }}
            onPointerUp={() => { drag.current = null; }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={im.variants['1400'] || im.variants['828']} srcSet={Object.entries(im.variants).map(([w, u]) => `${u} ${w}w`).join(', ')} sizes="100vw"
              alt={`${labelPrefix ? labelPrefix(im, i) + ' — ' : ''}${im.title}${im.caption ? `. ${im.caption}` : ''}`}
              className="h-full w-full bg-ivory-2 object-cover"
              style={{ opacity: loaded.has(im.imageId) ? 1 : 0, animation: loaded.has(im.imageId) && i === idx ? 'gallery-enter var(--duration-slow) var(--ease-calm) both' : undefined, ...(i === idx && zoom ? { transform: `translate(${pan.x}px,${pan.y}px) scale(2.2)`, transformOrigin: origin, transition: 'transform var(--duration-base) var(--ease-calm)' } : {}) }}
              loading={i <= 1 ? 'eager' : 'lazy'} decoding="async" draggable={false}
              onLoad={() => setLoaded(prev => { const n = new Set(prev); n.add(im.imageId); return n; })}
              onClick={(e) => {
                if (i !== idx) return;
                if (zoom) { setZoom(false); setPan({ x: 0, y: 0 }); }
                else { const r = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect(); setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`); setZoom(true); }
              }} />
          </div>
        ))}
      </div>
      {images.length > 1 && <>
        <button onClick={() => go(idx - 1)} disabled={idx === 0} aria-label="Previous image" className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-white disabled:opacity-30"><ChevronLeft size={20} strokeWidth={1.5} /></button>
        <button onClick={() => go(idx + 1)} disabled={idx === images.length - 1} aria-label="Next image" className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-white disabled:opacity-30"><ChevronRight size={20} strokeWidth={1.5} /></button>
      </>}
      {/* Slim info bar: caption + small-caps counter + thin progress line */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-surface/95 px-5 py-3">
        <div className="flex items-baseline justify-between gap-4">
          <p className="truncate text-[13px] text-charcoal">
            {labelPrefix ? `${labelPrefix(g, idx)} · ` : ''}{g.caption || g.title} <span className="text-slate">· {g.type === 'photo' ? 'Site photograph' : 'Rendered visualisation'}</span>
          </p>
          {images.length > 1 && <span className="shrink-0 text-[11px] tracking-[.14em] uppercase text-slate chip-num" aria-live="polite">{idx + 1} / {images.length}</span>}
        </div>
        {images.length > 1 && <div className="mt-2.5 h-[2px] w-full bg-stone-line"><div className="h-full bg-accent" style={{ width: `${((idx + 1) / images.length) * 100}%`, transition: 'width var(--duration-base) var(--ease-calm)' }} /></div>}
      </div>
      {zoom && <p className="pointer-events-none absolute right-4 top-4 text-[11px] tracking-[.14em] uppercase text-white">Tap to reset</p>}
    </div>
  );
}
