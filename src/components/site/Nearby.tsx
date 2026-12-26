'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bus, GraduationCap, Landmark, MapPin, Plus, Route, ShoppingBag, Star, type LucideIcon } from 'lucide-react';
import { useStore } from '@/store/experience';
import { PLACES, directionsTo, type Place, type PlaceKind } from '@/lib/places';
import highlights from '@/data/highlights.json';
import { useT } from '@/lib/i18n';
import { stage } from './SiteStage';

const KIND: Record<PlaceKind, { label: string; mr: string; color: string; icon: LucideIcon }> = {
  school: { label: 'Schools', mr: 'शाळा', color: '#2b5ea8', icon: GraduationCap }, health: { label: 'Hospitals', mr: 'Hospitals', color: '#c0222f', icon: Plus }, travel: { label: 'Transport', mr: 'प्रवास', color: '#177a72', icon: Bus },
  temple: { label: 'Temples', mr: 'मंदिरे', color: '#b9601a', icon: Landmark }, shop: { label: 'Shopping', mr: 'Shopping', color: '#6b3fa0', icon: ShoppingBag }, place: { label: 'Places', mr: 'ठिकाणे', color: '#3f6b3a', icon: MapPin },
};
/** What the developer wants buyers to know first (src/data/highlights.json). Some of these also have a pin. */
type Highlight = { kind: PlaceKind | 'road'; en: string; mr: string; enNote?: string; mrNote?: string; pin?: string };
const HIGHLIGHTS = highlights as Highlight[];
const near = (list: Place[]) => list.filter((p) => p.km < 4.2);

/** Places around the site: pins on the map and a list with distances. */
export default function Nearby() {
  const t = useT(), [kind, setKind] = useState<PlaceKind | 'key' | null>('key'), [open, setOpen] = useState<Place | null>(null), setMode = useStore((s) => s.setMode);
  const pins = useRef<HTMLDivElement>(null), home = useRef<HTMLButtonElement>(null), line = useRef<SVGLineElement>(null), list = useRef<HTMLUListElement>(null);
  const shown = useMemo(() => kind === 'key' ? near(PLACES) : PLACES.filter((p) => !kind || p.kind === kind), [kind]);
  const frame = (places: Place[]) => stage.engine?.showPlaces(places);
  const pick = (p: Place | null) => { setOpen(p); if (p) frame([p]); };
  const choose = (k: PlaceKind | 'key' | null) => { setKind(k); setOpen(null); list.current?.scrollTo(0, 0); frame(k && k !== 'key' ? PLACES.filter((p) => p.kind === k).slice(0, 6) : near(PLACES)); };
  useEffect(() => { const t = setTimeout(() => frame(near(PLACES)), 60); return () => clearTimeout(t); }, []); // once this panel has told the map how much room is left
  useEffect(() => { if (open) list.current?.querySelector('[data-open]')?.scrollIntoView({ block: 'nearest' }); }, [open]);

  useEffect(() => {
    const els = [...pins.current!.children] as HTMLElement[], names = els.map((el) => el.querySelector<HTMLElement>('[data-name]')!), widths = names.map((n) => n.offsetWidth);
    const place = () => {
      const e = stage.engine; if (!e) return; const site = e.project(0, 0), at = shown.map((p) => e.projectPlace(p.lat, p.lng)), bottom = innerHeight - stage.insets.bottom, taken: number[][] = [[site.x - 90, site.y - 62, site.x + 90, site.y + 6]];
      const free = (r: number[]) => r[0] > stage.insets.left + 4 && r[2] < innerWidth - 60 && r[1] > stage.insets.top - 8 && r[3] < bottom && taken.every((t) => r[0] > t[2] || r[2] < t[0] || r[1] > t[3] || r[3] < t[1]);
      at.forEach((a) => taken.push([a.x - 15, a.y - 40, a.x + 15, a.y - 6])); const sel = open ? shown.indexOf(open) : -1, order = shown.map((_, i) => i); if (sel >= 0) order.unshift(...order.splice(sel, 1));
      order.forEach((i) => {
        const a = at[i], w = widths[i], el = els[i], n = names[i], right = [a.x + 19, a.y - 36, a.x + 23 + w, a.y - 10], left = [a.x - 23 - w, a.y - 36, a.x - 19, a.y - 10], own = taken.splice(1 + i, 1, [-1e4, 0, -1e4, 0])[0];
        const spot = free(right) ? right : free(left) ? left : i === sel ? (a.x > innerWidth / 2 ? left : right) : null; taken[1 + i] = own; if (spot) taken.push(spot);
        el.style.transform = `translate3d(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px,0)`; el.style.zIndex = i === sel ? '3' : spot ? '2' : '1'; n.style.opacity = spot ? '1' : '0'; n.style.left = spot === left ? 'auto' : '19px'; n.style.right = spot === left ? '19px' : 'auto';
      });
      home.current!.style.transform = `translate3d(${site.x.toFixed(1)}px,${site.y.toFixed(1)}px,0) translate(-50%,-100%)`;
      if (line.current) { const t = sel >= 0 ? at[sel] : site; for (const [k, v] of [['x1', site.x], ['y1', site.y - 4], ['x2', t.x], ['y2', t.y]] as const) line.current.setAttribute(k, v.toFixed(1)); line.current.style.opacity = sel >= 0 ? '1' : '0'; }
    };
    stage.frame.add(place); place(); return () => { stage.frame.delete(place); };
  }, [shown, open]);

  return (
    <>
      <div className="pointer-events-none absolute inset-0 z-10 animate-quiet-fade overflow-hidden" style={{ animationDelay: '500ms' }}>
        <svg className="absolute inset-0 h-full w-full" aria-hidden><line ref={line} stroke="#ffe16b" strokeWidth="3" strokeDasharray="1 8" strokeLinecap="round" style={{ opacity: 0 }} /></svg>
        <div ref={pins}>
          {shown.map((p) => { const k = KIND[p.kind], Icon = k.icon, on = open === p; return (
            <button key={p.name} tabIndex={-1} aria-hidden onClick={() => pick(on ? null : p)} className="pointer-events-auto absolute left-0 top-0 h-0 w-0">
              <span className="absolute -left-[17px] -top-[42px] flex h-[34px] w-[34px] items-center justify-center rounded-full border-2 text-white shadow-float" style={{ background: k.color, borderColor: on ? '#ffe16b' : '#fff', scale: on ? '1.12' : '1' }}><Icon size={16} strokeWidth={2.4} /></span>
              <span className="absolute -left-[5px] -top-[10px] border-x-[5px] border-t-[7px] border-x-transparent" style={{ borderTopColor: on ? '#ffe16b' : '#fff' }} />
              <span data-name className="absolute -top-[37px] whitespace-nowrap rounded-[7px] bg-surface px-2 py-1 text-[12px] font-semibold leading-snug shadow-float transition-opacity duration-fast">{p.name}</span>
            </button>); })}
        </div>
        <button ref={home} onClick={() => setMode('plots')} className="pointer-events-auto absolute left-0 top-0 z-[4] pb-2.5"><span className="block whitespace-nowrap rounded-control bg-amber px-4 py-2.5 text-[14px] font-bold shadow-float">{t('See the plots in 3D', 'Plots 3D मध्ये पाहा')}</span><span aria-hidden className="absolute bottom-0.5 left-1/2 -ml-2 border-x-8 border-t-[9px] border-x-transparent border-t-amber" /></button>
      </div>
      <section data-panel="card" aria-label={t('Nearby places', 'जवळची ठिकाणे')} className="absolute inset-x-0 bottom-0 z-20 flex h-[42dvh] animate-sheet-rise flex-col rounded-t-sheet bg-surface pt-3 shadow-sheet sm:inset-x-auto sm:bottom-5 sm:left-5 sm:top-[calc(env(safe-area-inset-top)+92px)] sm:h-auto sm:w-[372px] sm:rounded-sheet sm:pt-4 sm:shadow-float short:bottom-3 short:left-3 short:right-auto short:top-[62px] short:h-auto short:w-[320px] short:rounded-sheet">
        <div role="group" aria-label={t('Kind of place', 'ठिकाणाचा प्रकार')} className="no-scrollbar flex shrink-0 gap-2 overflow-x-auto px-3 pb-3 sm:flex-wrap sm:px-4 short:flex-nowrap">
          <button aria-pressed={kind === 'key'} onClick={() => choose('key')} className="chip-line px-3.5"><Star size={16} strokeWidth={2.4} aria-hidden style={{ color: kind === 'key' ? '#fff' : '#bd1a8d' }} />{t('Highlights', 'खास ठिकाणे')}</button>
          <button aria-pressed={!kind} onClick={() => choose(null)} className="chip-line px-4">{t('All', 'सर्व')}</button>
          {(Object.keys(KIND) as PlaceKind[]).map((k) => { const Icon = KIND[k].icon; return <button key={k} aria-pressed={kind === k} onClick={() => choose(k)} className="chip-line px-3.5"><Icon size={16} strokeWidth={2.4} aria-hidden style={{ color: kind === k ? '#fff' : KIND[k].color }} />{t(KIND[k].label, KIND[k].mr)}</button>; })}
        </div>
        <ul ref={list} className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-hairline">
          {kind === 'key' ? HIGHLIGHTS.map((h) => {
            const k = h.kind === 'road' ? { color: '#6b5063', icon: Route } : KIND[h.kind], Icon = k.icon, pin = h.pin ? PLACES.find((p) => p.name === h.pin) : undefined, on = !!pin && open === pin, note = t(h.enNote ?? '', h.mrNote ?? '');
            const line = <><Icon size={17} strokeWidth={2.2} aria-hidden style={{ color: k.color }} className="mt-0.5 shrink-0 self-start" /><span className="flex-1">{t(h.en, h.mr)}</span>{note && <strong className="chip-num shrink-0 font-semibold">{note}</strong>}</>, cls = 'flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] sm:px-5';
            return <li key={h.en} data-open={on || undefined} className={`border-b border-hairline ${on ? 'bg-amber-soft' : ''}`}>{pin ? <button aria-pressed={on} onClick={() => pick(on ? null : pin)} className={cls}>{line}</button> : <div className={cls}>{line}</div>}</li>;
          }) : shown.map((p) => { const k = KIND[p.kind], Icon = k.icon, on = open === p; return (
            <li key={p.name} data-open={on || undefined} className={`border-b border-hairline ${on ? 'bg-amber-soft' : ''}`}>
              <button aria-pressed={on} onClick={() => pick(on ? null : p)} className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left text-[15px] sm:px-5"><Icon size={16} strokeWidth={2.4} aria-label={t(k.label, k.mr)} style={{ color: k.color }} className="shrink-0" /><span className="flex-1">{p.name}</span><span className="chip-num shrink-0 text-slate">{p.km.toFixed(1)} {t('km', 'कि.मी.')}</span></button>
              {on && <a href={directionsTo(p)} target="_blank" rel="noreferrer" className="-mt-1.5 mb-1 ml-11 inline-flex min-h-11 items-center text-[15px] font-semibold underline underline-offset-4 sm:ml-12">{t('Directions in Google Maps', 'Google Maps वर रस्ता पाहा')}</a>}
            </li>); })}
        </ul>
        <p className="shrink-0 border-t border-hairline px-4 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-2.5 text-[12px] leading-snug text-slate sm:px-5">{kind === 'key' ? t('Approximate distances, as given by the developer. Map places', 'अंतरे अंदाजे, developer ने दिल्याप्रमाणे. Map वरील ठिकाणे') : t('Distances are in a straight line. Places', 'अंतरे सरळ रेषेत मोजली आहेत. ठिकाणे')} © <a className="underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors.</p>
      </section>
    </>
  );
}
