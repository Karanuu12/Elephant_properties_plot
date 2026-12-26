'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, ChevronLeft, ChevronRight, Columns2, Heart, House, Share2, X } from 'lucide-react';
import { AMENITIES, BUILDER, IS_DEMO_DATA, PLOTS, apart, dimensionsText, feetAndMetres, type Plot } from '@/config/project';
import type { PlotSide } from '@/scene/site';
import { useStore, type View } from '@/store/experience';
import { whatsappLink, sharePlot } from '@/lib/share';
import { facingName, facingPhrase } from '@/lib/facing';
import { useT, type Translate } from '@/lib/i18n';
import { Area, BookedNote, IconButton, Segmented, WhatsAppLink, statusText, statusTone } from '@/components/ui/ui';

export const beside = (s: PlotSide, t: Translate) => (s.road ? `${s.road} m road` : s.plot ? `Plot ${s.plot}` : s.open ? t('Open space', 'Open space') : s.land ?? '');
export const sideName = (s: PlotSide['side'], t: Translate) => ({ front: t('Front', 'समोर'), back: t('Back', 'मागे'), left: t('Left', 'डावीकडे'), right: t('Right', 'उजवीकडे') })[s];
export const frontRoad = (p: Plot) => p.sides.find((s) => s.side === 'front')?.road;
export const roadLine = (p: Plot, t: Translate) => { const r = frontRoad(p), f = facingPhrase(p.primaryFacing, t); return t(`${f ?? 'Facing'} on ${r === 18 ? 'the' : 'a'} ${r} m road${p.cornerPlot ? ', corner plot' : ''}`, `${f ? `${f} · ` : ''}समोर ${r} m road${p.cornerPlot ? ' · Corner plot' : ''}`); };

/** Everything known about a plot, as rows. Shared by the panel on the map and the plot's own page. */
export function PlotFacts({ plot }: { plot: Plot }) {
  const t = useT(), tbc = t('To be confirmed', 'Confirm करणे बाकी'), open = AMENITIES.filter((a) => a.id.startsWith('open')).map((a) => ({ a, m: Math.round(apart(a, plot) / 5) * 5 })).sort((x, y) => x.m - y.m)[0];
  const row = (k: React.ReactNode, v: React.ReactNode, key: string) => <div key={key} className="flex items-baseline justify-between gap-4 border-b border-hairline py-2.5"><dt className="text-slate">{k}</dt><dd className="chip-num text-right font-medium">{v}</dd></div>;
  return (
    <dl className="border-t border-hairline text-[15px]">
      {row(t('Plot type', 'Plot type'), plot.commercial ? 'Commercial plot' : 'Bungalow plot', 'type')}
      {row('Area', <Area plot={plot} />, 'area')}
      {row(t('Size', 'Size'), dimensionsText(plot) ?? tbc, 'size')}
      {row(t('Facing', 'दिशा'), facingName(plot.primaryFacing, t) ?? tbc, 'facing')}
      {row(t('Road in front', 'समोरचा road'), `${frontRoad(plot)} m`, 'road')}
      {row('Corner plot', plot.cornerPlot ? t('Yes', 'हो') : t('No', 'नाही'), 'corner')}
      {(['front', 'back', 'left', 'right'] as const).map((k) => plot.sides.find((x) => x.side === k)).filter((x): x is PlotSide => !!x).map((x) => row(<><span className="font-semibold text-ink">{sideName(x.side, t)}</span> {beside(x, t)}</>, feetAndMetres(x.len), x.side))}
      {row('Open space', <Link href={`/amenity/${open.a.id}`} className="underline underline-offset-4">{t(`${open.m} m away`, `${open.m} m अंतरावर`)}</Link>, 'open')}
      {row(t('Land', 'जमीन'), t(`Gat No. 102/1/${plot.gat}, plan plot ${plot.planNumber}`, `Gat No. 102/1/${plot.gat}, plan मध्ये plot ${plot.planNumber}`), 'land')}
    </dl>
  );
}

/** The open plot with all its details. On a phone it is a sheet: swipe up to make it taller, down to close. On wide screens it is a card at the side. */
export default function PlotCard({ plot }: { plot: Plot }) {
  const s = useStore(), t = useT(), views = [['above', t('Above', 'वरून')], ['road', t('From the road', 'Road वरून')], ['top', 'Top']] as const, [more, setMore] = useState(false), sheet = useRef<HTMLElement>(null), drag = useRef<{ y: number; dy: number } | null>(null), scroll = useRef<HTMLDivElement>(null);
  const i = PLOTS.indexOf(plot), saved = s.shortlist.includes(plot.id), comparing = s.compare.includes(plot.id), reasons = s.matches.find((m) => m.id === plot.id)?.reasons ?? [];
  const step = (d: number) => s.select(PLOTS[(i + d + PLOTS.length) % PLOTS.length].id);
  useEffect(() => { scroll.current?.scrollTo(0, 0); }, [plot.id]);
  const swipe = {
    onPointerDown: (e: React.PointerEvent) => { if (e.pointerType === 'mouse' || (e.target as Element).closest('button,a')) return; drag.current = { y: e.clientY, dy: 0 }; e.currentTarget.setPointerCapture(e.pointerId); },
    onPointerMove: (e: React.PointerEvent) => { const d = drag.current; if (!d) return; d.dy = e.clientY - d.y; const el = sheet.current!; el.style.transition = 'none'; el.style.translate = `0 ${d.dy > 0 ? d.dy : d.dy * 0.15}px`; },
    onPointerUp: () => { const d = drag.current, el = sheet.current!; drag.current = null; if (!d) return; el.style.transition = 'translate 260ms var(--ease-calm)'; el.style.translate = '0 0'; if (d.dy < -36) setMore(true); else if (d.dy > 56) { if (more) setMore(false); else s.select(null); } },
    onPointerCancel: () => { drag.current = null; if (sheet.current) sheet.current.style.translate = '0 0'; },
  };
  return (
    <section ref={sheet} data-panel="card" data-more={more || undefined} aria-label={`Plot ${plot.plotNumber}`} className={`absolute inset-x-0 bottom-0 z-30 flex animate-sheet-rise flex-col rounded-t-sheet bg-surface shadow-sheet transition-[height] duration-base ease-calm ${more ? 'h-[88dvh]' : 'h-[56dvh]'} sm:inset-x-auto sm:bottom-auto sm:left-5 sm:top-[calc(env(safe-area-inset-top)+112px)] sm:h-auto sm:max-h-[calc(100dvh-132px)] sm:w-[388px] sm:rounded-sheet sm:shadow-float short:bottom-3 short:left-3 short:right-auto short:top-[62px] short:h-auto short:max-h-none short:w-[356px] short:rounded-sheet`}>
      <div {...swipe} className="touch-none px-4 pb-3 sm:touch-auto sm:px-5 sm:pt-5 short:pt-3">
        <button aria-expanded={more} aria-label={more ? t('Make the panel smaller', 'Panel लहान करा') : t('Make the panel taller', 'Panel मोठा करा')} onClick={() => setMore(!more)} className="-mb-1 flex h-7 w-full items-center justify-center sm:hidden short:hidden"><span aria-hidden className="sheet-handle block" /></button>
        <div className="flex items-center gap-2">
          <h2 className="wide mr-auto text-[27px] sm:text-[32px]" aria-live="polite">Plot {plot.plotNumber}</h2>
          <IconButton label={t('Previous plot', 'मागचा plot')} onClick={() => step(-1)}><ChevronLeft size={18} /></IconButton>
          <IconButton label={t('Next plot', 'पुढचा plot')} onClick={() => step(1)}><ChevronRight size={18} /></IconButton>
          <IconButton label={t('Close plot', 'Plot बंद करा')} onClick={() => s.select(null)}><X size={18} /></IconButton>
        </div>
        <p className="chip-num mt-1 text-[20px] font-bold"><Area plot={plot} /></p>
        <p className="mt-0.5 text-[15px]"><span className={`font-semibold ${statusTone(plot.status)}`}>{statusText(plot.status, t)}</span>{plot.commercial && <span className="font-semibold"> · Commercial plot</span>}{IS_DEMO_DATA && <span className="text-[13px] text-slate"> ({t('sample', 'sample माहिती')})</span>}</p>
        <BookedNote status={plot.status} className="text-[15px]" />
      </div>
      <div ref={scroll} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-5">
        <div className="flex gap-2">
          <Segmented<View> label={t('View', 'View')} value={s.view} options={views} onChange={s.setView} className="flex-1" />
          {!plot.commercial && <button aria-pressed={s.soloHome || s.homes} disabled={s.homes} onClick={() => s.setSoloHome(!s.soloHome)} aria-label={t('Show a sample home on this plot', 'या plot वर नमुना घर दाखवा')} className={`flex min-h-12 items-center gap-1.5 rounded-control px-3 text-[14px] font-semibold transition-colors duration-fast ${s.soloHome || s.homes ? 'bg-amber' : 'bg-mist hover:bg-stone-line'}`}><House size={17} aria-hidden /> {t('Home', 'घर')}</button>}
        </div>
        {(plot.recommended || reasons.length > 0) && plot.status === 'available' && <p className="mt-3 text-[14px] font-medium text-accent">{reasons.length ? reasons.join('. ') : t('Recommended by the developer', 'Developer कडून recommended')}</p>}
        <div className="mt-3"><PlotFacts plot={plot} /></div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button onClick={() => sharePlot(plot)} className="chip-line"><Share2 size={16} aria-hidden /> Share</button>
          <button aria-pressed={comparing} onClick={() => (comparing && s.compare.length > 1 ? s.setSheet('compare') : s.toggleCompare(plot.id))} className="chip-line"><Columns2 size={16} aria-hidden /> {comparing && s.compare.length > 1 ? `Compare ${s.compare.length}` : comparing ? t('Added', 'Add झाला') : 'Compare'}</button>
          <button onClick={() => s.setSheet('enquiry')} className="chip-line"><CalendarDays size={16} aria-hidden /> Site visit</button>
        </div>
        <p className="mt-3 text-[13px] leading-relaxed text-slate">{t('Approvals and registration details are to be confirmed by the developer.', 'Approvals आणि registration ची माहिती developer कडून confirm करा.')} <Link href={`/plot/${plot.plotNumber}`} className="font-semibold text-accent underline underline-offset-4">{t('Page for this plot', 'या plot चे page')}</Link></p>
      </div>
      <div className="flex gap-2 border-t border-hairline px-4 pb-[calc(env(safe-area-inset-bottom)+10px)] pt-2.5 sm:px-5 sm:pb-4">
        <WhatsAppLink href={whatsappLink(plot, t) ?? BUILDER.phoneHref} className="flex-1">{t('Ask on WhatsApp', 'WhatsApp वर विचारा')}</WhatsAppLink>
        <button aria-pressed={saved} onClick={() => s.toggleShortlist(plot.id)} className="btn-secondary px-4"><Heart size={17} fill={saved ? 'currentColor' : 'none'} aria-hidden />{saved ? t('Saved', 'Saved') : 'Save'}</button>
      </div>
    </section>
  );
}
