import { SITE, centroid, frontage, type Pt } from '@/scene/site';
import { PLOTS } from '@/config/project';

const path = (p: Pt[]) => `M${p.map(([x, y]) => `${x} ${-y}`).join('L')}Z`;
const FILL = { available: '#8fb868', reserved: '#b9bdb6', other: '#a7aca6' };

/** The surveyed layout as a flat drawing. Used on plot and amenity pages, and in place of 3D where a phone cannot run it. */
export default function PlanView({ plot, focus, zoom = 1, label, onPick, className = '' }: { plot?: number; focus?: Pt[]; zoom?: number; label: string; onPick?: (n: number) => void; className?: string }) {
  const target = focus ?? SITE.plots.find((p) => p.n === plot)?.poly, all = SITE.plots.flatMap((p) => p.poly);
  const box = (pts: Pt[], pad: number) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => -p[1]), x = Math.min(...xs) - pad, y = Math.min(...ys) - pad; return [x, y, Math.max(...xs) + pad - x, Math.max(...ys) + pad - y]; };
  const [x, y, w, h] = target && zoom > 1 ? box(target, 34) : box(all, 12);
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} role={onPick ? 'group' : 'img'} aria-label={label} preserveAspectRatio={zoom > 1 ? 'xMidYMid slice' : 'xMidYMid meet'} className={`bg-[#dfe6d6] ${className}`}>
      {SITE.roads.map((r, i) => <path key={i} d={path(r.poly)} fill="#4a5055" />)}
      {SITE.lines.map((l, i) => <line key={i} x1={l.a[0]} y1={-l.a[1]} x2={l.b[0]} y2={-l.b[1]} stroke="#e9e7dd" strokeWidth=".22" strokeDasharray="2.6 2.6" />)}
      {SITE.opens.map((o) => <path key={o.gat} d={path(o.poly)} fill="#5f8f3b" />)}
      {SITE.msebs.map((o) => <path key={o.gat} d={path(o.poly)} fill="#c9c4b8" />)}
      {SITE.plots.map((p, i) => {
        const on = p.n === plot, st = PLOTS[i].status, [cx, cy] = centroid(p.poly), size = Math.min(3.4, frontage(p).len * 0.36);
        const pick = onPick && { role: 'button', tabIndex: 0, 'aria-label': `Plot ${p.n}`, onClick: () => onPick(p.n), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(p.n); } }, style: { cursor: 'pointer' } };
        return (
          <g key={p.n} {...pick}>
            <path d={path(p.poly)} fill={on ? '#bd1a8d' : st === 'available' ? FILL.available : st === 'reserved' ? FILL.reserved : FILL.other} stroke="#f7faf2" strokeWidth={on ? 0.7 : 0.3} />
            <text x={cx} y={-cy} textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight="700" fill={p.n === plot ? '#fff' : '#3b0d2e'}>{p.n}</text>
          </g>
        );
      })}
      {focus && <path d={path(focus)} fill="none" stroke="#bd1a8d" strokeWidth="1.2" />}
    </svg>
  );
}
