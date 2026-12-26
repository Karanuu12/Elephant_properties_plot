'use client';
import { useEffect, useRef } from 'react';
import { feetAndMetres, type Plot } from '@/config/project';
import type { View } from '@/store/experience';
import { useT } from '@/lib/i18n';
import { beside, sideName } from './PlotCard';
import { stage } from './SiteStage';

/** What lies on each side of the open plot, pinned to its edges. */
export default function SideLabels({ plot, view }: { plot: Plot; view: View }) {
  const t = useT(), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const els = [...box.current!.children] as HTMLElement[], sizes = els.map((el) => [el.offsetWidth / 2, el.offsetHeight / 2]);
    const place = () => {
      const e = stage.engine, inset = stage.insets; if (!e) return; const c = e.project(plot.centroid.x, plot.centroid.y), W = innerWidth, H = innerHeight;
      els.forEach((el, i) => {
        const a = plot.poly[i], b = plot.poly[(i + 1) % plot.poly.length], [w, h] = sizes[i], m = e.project((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); let dx = m.x - c.x, dy = m.y - c.y; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const push = Math.abs(dx) * w + Math.abs(dy) * h + 4, x = m.x + dx * push, y = m.y + dy * push, cx = Math.min(W - inset.right - w - 8, Math.max(inset.left + w + 8, x)), cy = Math.min(H - inset.bottom - h - 8, Math.max(inset.top + h, y));
        const show = m.visible && Math.abs(cx - x) < w * 1.1 && Math.abs(cy - y) < h * 2.5 && (view !== 'road' || plot.sides[i].side === 'front');
        el.style.opacity = show ? '1' : '0'; el.style.transform = `translate3d(${(cx - w).toFixed(1)}px,${(cy - h).toFixed(1)}px,0)`;
      });
    };
    stage.frame.add(place); place(); return () => { stage.frame.delete(place); };
  }, [plot, view, t('en', 'mr')]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={box} className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden>
      {plot.sides.map((s) => (
        <div key={s.side} className={`chip-num absolute left-0 top-0 whitespace-nowrap rounded-[9px] px-2.5 py-1.5 text-[12px] leading-tight shadow-float transition-opacity duration-base ${s.side === 'front' ? 'bg-amber' : 'bg-surface'}`} style={{ opacity: 0 }}>
          <strong className="font-bold">{sideName(s.side, t)}</strong> {beside(s, t)}<span className="mt-0.5 block text-[11px] opacity-80">{feetAndMetres(s.len)}</span>
        </div>
      ))}
    </div>
  );
}
