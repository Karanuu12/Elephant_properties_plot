'use client';
import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { Menu, Search, Heart, Share2, Images, X, Phone } from 'lucide-react';
import MasterplanViewer from '@/components/masterplan/MasterplanViewer';
import { BUILDER, IS_DEMO_DATA, PLOTS, PLOT_BY_STR_ID, PROJECT, STATUS_LABEL, areaLabel } from '@/config/project';
import { facingWord } from '@/themes/stone-ink';
import { useStore, hydrateLists } from '@/store/experience';
import { whatsappLink, imagesForPlot } from '@/lib/share';
import { sharePlot } from '@/components/plots/Sheets';
import { IconButton, labelCls, WhatsAppBadge, WhatsAppLink } from '@/components/ui/ui';
import FullscreenButton from '@/components/ui/FullscreenButton';
import { sampleAmenitiesForPlot, sampleDimensionsForPlot } from '@/lib/sampleAmenities';
import { loadOverridesFromServer } from '@/lib/applyOverrides';

const PlotGallery = dynamic(() => import('@/components/gallery/PlotGallery'), { ssr: false });
const MenuSheet = dynamic(() => import('@/components/plots/Sheets').then(m => m.MenuSheet), { ssr: false });
const FiltersSheet = dynamic(() => import('@/components/plots/Sheets').then(m => m.FiltersSheet), { ssr: false });
const FinderSheet = dynamic(() => import('@/components/plots/Sheets').then(m => m.FinderSheet), { ssr: false });
const ShortlistSheet = dynamic(() => import('@/components/plots/Sheets').then(m => m.ShortlistSheet), { ssr: false });
const CompareSheet = dynamic(() => import('@/components/plots/Sheets').then(m => m.CompareSheet), { ssr: false });
const PlotListSheet = dynamic(() => import('@/components/plots/Sheets').then(m => m.PlotListSheet), { ssr: false });
const EnquirySheet = dynamic(() => import('@/components/plots/Sheets').then(m => m.EnquirySheet), { ssr: false });
const InfoSheet = dynamic(() => import('@/components/plots/Sheets').then(m => m.InfoSheet), { ssr: false });

type Peek = 'peek' | 'half' | 'full';

// In-memory only: survives soft navigation, resets on hard reload / new tab.
let welcomeDismissedThisSession = false;

export default function Home() {
  const selectedId = useStore(s => s.selectedId);
  const sheet = useStore(s => s.sheet);
  const setSheet = useStore(s => s.setSheet);
  const shortlist = useStore(s => s.shortlist), toggleShortlist = useStore(s => s.toggleShortlist);
  const compare = useStore(s => s.compare), toggleCompare = useStore(s => s.toggleCompare);
  const recommendedIds = useStore(s => s.recommendedIds);
  const filterIds = useStore(s => s.filterIds);
  const [peek, setPeek] = useState<Peek>('peek');
  // Header minimizes ONLY in short landscape (mobile/tablet landscape) after the map is touched.
  const [chromeMin, setChromeMin] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(orientation: landscape) and (max-height: 520px)');
    const onChange = () => { if (!mq.matches) setChromeMin(false); };
    const onInteract = () => { if (mq.matches) setChromeMin(true); };
    mq.addEventListener('change', onChange);
    window.addEventListener('plotsell-interact', onInteract);
    return () => { mq.removeEventListener('change', onChange); window.removeEventListener('plotsell-interact', onInteract); };
  }, []);

  // Welcome gate: shown on every fresh page load; skipped on deep links (?plot=)
  // and when soft-navigating back home within the same page session (module flag).
  const [welcome, setWelcome] = useState<'show' | 'exit' | 'gone'>('show');
  useEffect(() => {
    if (welcomeDismissedThisSession || new URLSearchParams(location.search).get('plot')) setWelcome('gone');
  }, []);
  const enterProject = () => {
    welcomeDismissedThisSession = true;
    setWelcome('exit');
    setTimeout(() => setWelcome('gone'), 650);
  };

  const plot = selectedId ? PLOT_BY_STR_ID.get(selectedId) : null;
  const rec = useMemo(() => plot ? recommendedIds.find(r => r.id === plot.id) : null, [plot, recommendedIds]);

  const router = useRouter();
  const recOnly = useStore(s => s.recOnly);
  const [, setPlotVersion] = useState(0);
  useEffect(() => {
    hydrateLists();
    loadOverridesFromServer();
    const onUpd = () => setPlotVersion(v => v + 1);
    window.addEventListener('plots-updated', onUpd);
    const st = useStore.getState();
    if (!st.recommendedIds.length) st.setRecommended(PLOTS.filter(p => p.recommended && p.status !== 'sold').map(p => ({ id: p.id, tier: 1, reasons: [p.featuredReason ?? 'Recommended plot'] })));
    return () => window.removeEventListener('plots-updated', onUpd);
  }, []);
  useEffect(() => { if (plot) setPeek('half'); }, [selectedId]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheet(null); };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, [setSheet]);

  const closePlot = () => { (window as any).__plotsell3d?.selectPlot(null); useStore.getState().select(null); };
  const wa = plot ? whatsappLink(plot) : null;
  const cyclePeek = () => setPeek(p => p === 'peek' ? 'half' : p === 'half' ? 'full' : 'peek');
  const peekH = peek === 'peek' ? '210px' : peek === 'half' ? '52dvh' : '88dvh';

  const detailBody = plot && <>
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className={labelCls}>PLOT</p>
        <h2 className="mt-2 font-display text-[44px] font-light leading-none chip-num text-charcoal">{plot.plotNumber}</h2>
        <p className="mt-3 text-[20px] font-normal chip-num text-charcoal">{areaLabel(plot)}</p>
        <p className={`mt-2 text-[14px] font-medium tracking-[.06em] uppercase ${plot.status === 'available' ? 'text-avail' : plot.status === 'reserved' ? 'text-reserved' : 'text-slate'}`}>
          {STATUS_LABEL[plot.status]}
          {plot.primaryFacing ? <span className="text-slate"> · {facingWord(plot.primaryFacing)} facing</span> : null}
        </p>
      </div>
      <IconButton label="Close plot details" onClick={closePlot}><X size={18} strokeWidth={1.5} /></IconButton>
    </div>
    {plot.featured && <p className="mt-4 text-[14px] text-accent">{plot.featuredReason ?? 'Developer’s pick'}</p>}
    {rec && rec.reasons.length > 0 && <p className="mt-1 text-[14px] text-slate">{rec.reasons.join(' · ')}</p>}
    <div className="mt-6">
      <WhatsAppLink href={wa ?? BUILDER.phoneHref}>Enquire on WhatsApp</WhatsAppLink>
    </div>
    <div className="mt-7" aria-label="Nearby highlights (sample)">
      <p className={labelCls}>Nearby highlights</p>
      <ul className="mt-3">
        {sampleAmenitiesForPlot(plot.plotNumber).map((a, i) => (
          <li key={a.label} style={{ animation: `reveal-up var(--duration-base) var(--ease-calm) ${i * 50}ms both` }} className="flex min-h-11 items-center gap-2 border-b border-hairline text-[14px] text-charcoal">
            <span aria-hidden>{a.emoji}</span><span>{a.label}</span>{a.important && <span className="text-accent">★</span>}
          </li>
        ))}
      </ul>
    </div>
    <dl className="mt-8 border-t border-hairline text-[16px]">
      {([
        ['Dimensions', plot.dimensions ?? sampleDimensionsForPlot(plot.plotNumber, plot.areaSqFt) ?? 'To be confirmed'],
        ['Facing', facingWord(plot.primaryFacing) ?? 'To be confirmed'],
        ['Road width', plot.roadWidthFt ? `${plot.roadWidthFt} ft` : 'To be confirmed'],
        ['Corner plot', plot.cornerPlot ? 'Yes' : 'No'],
        ...(plot.priceInr ? [['Price', `₹${plot.priceInr.toLocaleString('en-IN')}`] as const] : []),
      ] as const).map(([k, v], i) => (
        <div key={k} style={{ animation: `reveal-up var(--duration-base) var(--ease-calm) ${i * 50}ms both` }} className="border-b border-hairline py-4">
          <dt className={labelCls}>{k}</dt>
          <dd className="mt-1.5 text-[16px] font-normal chip-num text-charcoal">{v}</dd>
        </div>
      ))}
    </dl>
    <div className="mt-6 flex items-center gap-5 border-b border-hairline pb-2">
      <button onClick={() => router.push(`/plot/${plot.plotNumber}`)} className="flex min-h-11 items-center gap-2 text-[13px] tracking-[.08em] uppercase text-charcoal border-b border-hairline hover:border-accent"><Images size={16} strokeWidth={1.5} /> Photos</button>
      <button onClick={() => toggleShortlist(plot.id)} aria-pressed={shortlist.includes(plot.id)} aria-label="Shortlist plot" className="flex min-h-11 items-center gap-1.5 text-[13px] tracking-[.08em] uppercase text-charcoal"><Heart size={16} strokeWidth={1.5} fill={shortlist.includes(plot.id) ? '#9A6B4B' : 'none'} /></button>
      <button onClick={() => sharePlot(plot)} aria-label="Share plot" className="flex min-h-11 items-center text-[13px] tracking-[.08em] uppercase text-charcoal"><Share2 size={16} strokeWidth={1.5} /></button>
      <button onClick={() => { toggleCompare(plot.id); }} aria-pressed={compare.includes(plot.id)} className={`min-h-11 text-[13px] tracking-[.08em] uppercase border-b ${compare.includes(plot.id) ? 'border-accent text-accent' : 'border-hairline text-charcoal'}`}>Compare</button>
    </div>
    {compare.length > 1 && <button onClick={() => setSheet('compare')} className="mt-4 flex min-h-11 items-center text-[13px] tracking-[.08em] uppercase text-accent underline underline-offset-4">View comparison ({compare.length})</button>}
  </>;

  return (
    <main className="relative h-[100dvh] overflow-hidden bg-ivory">
      {welcome !== 'gone' && (
        <div role="dialog" aria-label="Welcome" className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-background px-6 text-center"
          style={{ opacity: welcome === 'exit' ? 0 : 1, pointerEvents: welcome === 'exit' ? 'none' : 'auto', transition: 'opacity 600ms var(--ease-calm)' }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={BUILDER.logo} alt={BUILDER.name} className="h-16 w-auto object-contain sm:h-20"
            style={{ animation: 'welcome-logo 1050ms var(--ease-calm) 100ms both' }} />
          <p className="label-caps mt-8" style={{ animation: 'welcome-in 800ms var(--ease-calm) 550ms both' }}>
            {BUILDER.name} presents
          </p>
          <span className="mt-5 block h-px w-16 bg-accent" style={{ animation: 'welcome-line 800ms var(--ease-calm) 800ms both' }} />
          <h1 aria-label="Swapna Nagari" className="mt-5 font-display text-[44px] font-light leading-none tracking-tight text-charcoal sm:text-[64px]" style={{ perspective: '600px' }}>
            {'Swapna Nagari'.split('').map((ch, i) => (
              <span key={i} aria-hidden="true" className="inline-block" style={{ animation: `welcome-char 750ms var(--ease-calm) ${700 + i * 55}ms both` }}>{ch === ' ' ? '\u00A0' : ch}</span>
            ))}
          </h1>
          <button type="button" onClick={enterProject} className="btn-primary group mt-12 gap-2"
            style={{ width: 'auto', paddingInline: '30px', animation: 'welcome-cta 850ms var(--ease-calm) 1550ms both' }}>
            View Project
            <span aria-hidden="true" className="transition-transform duration-fast group-hover:translate-x-1">→</span>
          </button>
        </div>
      )}
      <MasterplanViewer
        onSelectPlot={(id) => { const p = PLOT_BY_STR_ID.get(id); if (p) router.prefetch(`/plot/${p.plotNumber}`); /* first tap/click: zoom + info panel + PiP */ }}
        onPlotOpenPhotos={(id) => { const p = PLOT_BY_STR_ID.get(id); if (p) router.push(`/plot/${p.plotNumber}`); }}
        onSelectAmenity={(id) => { setTimeout(() => router.push(`/amenity/${id}`), 480); }} />
      {/* Minimized widget (short landscape + map touched): only WhatsApp + Google Maps, top-left. Tap widget to restore header. */}
      {chromeMin && (
        <div role="button" tabIndex={0} aria-label="Show header" onClick={() => setChromeMin(false)} onKeyDown={(e) => { if (e.key === 'Enter') setChromeMin(false); }}
          className="absolute left-3 top-[calc(env(safe-area-inset-top)+10px)] z-30 flex items-center gap-1 rounded-control border border-hairline bg-surface/95 p-1 animate-quiet-fade">
          <a href={`https://wa.me/${BUILDER.whatsappNumber}?text=${encodeURIComponent(`Hello, I am interested in ${BUILDER.project.nameShort}. Please share details.`)}`} target="_blank" rel="noreferrer" aria-label="WhatsApp enquiry" className="flex h-11 w-11 items-center justify-center rounded-control bg-whatsapp"><WhatsAppBadge className="h-6 w-6" /></a>
          <a href={BUILDER.mapsQuery} target="_blank" rel="noreferrer" aria-label="Project location on Google Maps" className="flex h-11 w-11 items-center justify-center rounded-control bg-surface"><img src="/google-maps-pin.png" alt="" className="h-6 w-6 object-contain" /></a>
        </div>
      )}
      {/* Header: quiet flat bar, surface backing (no blur) */}
      <header className="absolute inset-x-0 top-0 z-30 border-b border-hairline bg-surface" style={{ paddingTop: 'env(safe-area-inset-top)', transform: chromeMin ? 'translateY(-105%)' : 'translateY(0)', pointerEvents: chromeMin ? 'none' : 'auto', transition: 'transform var(--duration-base) var(--ease-calm)' }}>
        <div className="flex items-center justify-between gap-2 px-5 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={BUILDER.logo} alt={BUILDER.name} className="h-9 w-auto max-w-[104px] shrink-0 object-contain min-[400px]:h-10 sm:h-14 sm:max-w-[160px]" />
            <div className="hidden min-w-0 sm:block">
              <p className="truncate font-display text-[22px] font-light leading-tight">{BUILDER.name}</p>
              <p className="truncate text-[12px] tracking-[.14em] uppercase text-slate">{BUILDER.tagline}</p>
            </div>
          </div>
          <nav className="flex shrink-0 items-center gap-4 sm:gap-6" aria-label="Contact">
            <a href={BUILDER.phoneHref} aria-label={`Call ${BUILDER.name} ${BUILDER.phoneDisplay}`} className="flex h-11 items-center gap-1.5 text-[12px] tracking-[.12em] uppercase text-charcoal border-b border-hairline hover:border-accent"><Phone size={15} strokeWidth={1.5} /> <span className="hidden sm:inline">Call</span></a>
            <a href={`https://wa.me/${BUILDER.whatsappNumber}?text=${encodeURIComponent(`Hello, I am interested in ${BUILDER.project.nameShort}. Please share details.`)}`} target="_blank" rel="noreferrer" aria-label="WhatsApp enquiry" className="flex h-11 items-center gap-1.5 rounded-control bg-whatsapp px-3 text-[12px] font-medium tracking-[.12em] uppercase text-white"><WhatsAppBadge className="h-5 w-5" /> <span className="hidden min-[400px]:inline">Enquire</span></a>
            <a href={BUILDER.mapsQuery} target="_blank" rel="noreferrer" aria-label="Project location on Google Maps" className="flex h-11 items-center gap-1.5 text-[12px] tracking-[.12em] uppercase text-charcoal border-b border-hairline hover:border-accent"><img src="/google-maps-pin.png" alt="" className="h-5 w-5 shrink-0 object-contain" /> <span className="hidden sm:inline">Location</span></a>
            <IconButton label="Menu" onClick={() => setSheet('menu')}><Menu size={19} strokeWidth={1.5} /></IconButton>
          </nav>
        </div>
      </header>
      {/* filter chips + legend */}
      <div className={`absolute left-4 top-[calc(env(safe-area-inset-top)+86px)] z-20 flex flex-col items-start gap-2 sm:top-[calc(env(safe-area-inset-top)+104px)] [@media(orientation:landscape)_and_(max-height:520px)]:top-auto [@media(orientation:landscape)_and_(max-height:520px)]:bottom-[calc(env(safe-area-inset-bottom)+12px)] ${chromeMin ? 'hidden' : ''}`} role="group" aria-label="Plot filters">
        <div className="flex gap-2">
          <button onClick={() => { useStore.getState().setFilterIds(null); useStore.getState().setRecOnly(false); }} aria-pressed={!filterIds && !recOnly} className={`chip-line px-4 ${!filterIds && !recOnly ? 'active' : ''}`}>All</button>
          <button onClick={() => { useStore.getState().setFilterIds(PLOTS.filter(p => p.status === 'available').map(p => p.id)); useStore.getState().setRecOnly(false); }} aria-pressed={!!filterIds && !recOnly} className={`chip-line px-4 ${filterIds && !recOnly ? 'active' : ''}`}>Available</button>
          <button onClick={() => { const next = !recOnly; useStore.getState().setRecOnly(next); useStore.getState().setShowRecommended(true); useStore.getState().setFilterIds(next ? PLOTS.filter(p => p.recommended && p.status === 'available').map(p => p.id) : PLOTS.filter(p => p.recommended).map(p => p.id)); }} aria-pressed={recOnly} className={`chip-line px-4 ${recOnly ? 'active' : ''}`}>Recommended</button>
          <button onClick={() => setSheet('filters')} aria-label="Search and filter plots" className="hidden min-h-11 items-center gap-1.5 rounded-control border border-hairline bg-surface/95 px-4 text-[12px] tracking-[.1em] uppercase text-charcoal [@media(orientation:landscape)_and_(max-height:520px)]:flex"><Search size={15} strokeWidth={1.5} /> Search{filterIds ? ` · ${filterIds.length}` : ''}</button>
        </div>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control bg-surface/95 px-3 py-1.5 text-[11px] tracking-[.08em] uppercase text-charcoal [@media(orientation:landscape)_and_(max-height:520px)]:hidden">
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 border border-[#00ad43] bg-[#00ad43]" /> Recommended</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 bg-avail" /> Available</span>
          <span className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5" style={{ background: 'repeating-linear-gradient(45deg,#CD1C1C 0 1.5px,#9A958C 1.5px 4px)' }} /> Booked</span>
        </p>
        {IS_DEMO_DATA && <p className="rounded-control bg-surface/95 px-3 py-1 text-[11px] tracking-[.08em] uppercase text-slate [@media(orientation:landscape)_and_(max-height:520px)]:hidden">Sample availability</p>}
      </div>
      <button onClick={() => setSheet('filters')} className={`absolute bottom-[calc(env(safe-area-inset-bottom)+20px)] left-4 z-20 flex h-12 items-center gap-2 rounded-control border border-hairline bg-surface/95 px-5 text-[12px] tracking-[.12em] uppercase text-charcoal [@media(orientation:landscape)_and_(max-height:520px)]:hidden ${chromeMin ? 'hidden' : ''}`} aria-label="Search and filter plots">
        <Search size={17} strokeWidth={1.5} /> Search / Filter{filterIds ? ` · ${filterIds.length}` : ''}
      </button>
      {shortlist.length > 0 && <button onClick={() => setSheet('shortlist')} className="absolute bottom-[calc(env(safe-area-inset-bottom)+20px)] left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 rounded-control border border-hairline bg-surface/95 px-4 py-2 text-[12px] tracking-[.12em] uppercase text-charcoal sm:flex"><Heart size={15} strokeWidth={1.5} /> Shortlist ({shortlist.length})</button>}

      {/* selected plot: zoom stays on masterplan; PiP preview bottom-left opens the full plot page on tap */}
      {plot && sheet == null && (() => {
        const pipImg = imagesForPlot(plot).all[0];
        return (
          <div className="absolute bottom-[calc(52dvh+24px)] left-4 z-30 w-[164px] landscape:bottom-[calc(env(safe-area-inset-bottom)+84px)] sm:w-[200px] [@media(orientation:landscape)_and_(max-height:520px)]:w-[148px] [@media(orientation:landscape)_and_(max-height:520px)]:bottom-[calc(env(safe-area-inset-bottom)+64px)]" style={{ animation: 'reveal-up var(--duration-base) var(--ease-calm) both' }}>
            <button onClick={() => router.push(`/plot/${plot.plotNumber}`)} onPointerEnter={() => router.prefetch(`/plot/${plot.plotNumber}`)} onFocus={() => router.prefetch(`/plot/${plot.plotNumber}`)} aria-label={`View Plot ${plot.plotNumber} details`} className="block w-full overflow-hidden rounded-control border border-hairline bg-surface text-left">
              {pipImg && <img src={pipImg.variants['828']} alt="" className="aspect-[4/3] w-full object-cover [@media(orientation:landscape)_and_(max-height:520px)]:aspect-[16/9]" />}
              <span className="block px-3 py-2.5">
                <span className="font-display text-[20px] font-light leading-none">Plot {plot.plotNumber}</span>
                <span className="mt-1 block text-[12px] text-slate chip-num">{areaLabel(plot)} · {STATUS_LABEL[plot.status]}</span>
                <span className="mt-1 block text-[11px] tracking-[.08em] uppercase text-accent">{plot.status !== 'available' ? 'Similar plots' : 'View photos →'}</span>
              </span>
            </button>
            <button onClick={closePlot} aria-label="Close plot preview" className="absolute -right-2 -top-2 flex h-9 w-9 items-center justify-center rounded-control border border-hairline bg-surface"><X size={15} strokeWidth={1.5} /></button>
          </div>
        );
      })()}

      {/* info panel opens immediately on selection (zoom + panel); images stay only in the PiP */}
      {plot && sheet == null && <>
        <section aria-label={`Plot ${plot.plotNumber} details`} className="absolute inset-x-0 bottom-0 z-20 rounded-t-sheet bg-surface shadow-sheet landscape:hidden" style={{ height: peekH, transition: 'height var(--duration-base) var(--ease-calm)' }}>
          <button onClick={cyclePeek} aria-label="Expand plot details" className="flex w-full justify-center pb-2 pt-3"><span className="sheet-handle" /></button>
          <div className={`h-[calc(100%-22px)] overflow-y-auto px-6 pb-[calc(env(safe-area-inset-bottom)+24px)] ${plot.status === 'reserved' ? 'saturate-[.55]' : ''}`}>{detailBody}</div>
        </section>
        <aside aria-label={`Plot ${plot.plotNumber} details`} className={`absolute bottom-0 right-0 top-0 z-20 hidden w-[35%] max-w-[420px] overflow-y-auto border-l border-hairline bg-surface px-7 pb-8 pt-[96px] landscape:block ${plot.status === 'reserved' ? 'saturate-[.55]' : ''}`}>
          {detailBody}
        </aside>
      </>}

      {sheet === 'gallery' && plot && <PlotGallery plot={plot} onBack={() => setSheet(null)} onEnquire={() => setSheet('enquiry')} />}
      {sheet === 'menu' && <MenuSheet openGallery={() => { if (plot) setSheet('gallery'); else setSheet('plots'); }} />}
      {sheet === 'filters' && <FiltersSheet />}
      {sheet === 'finder' && <FinderSheet />}
      {sheet === 'shortlist' && <ShortlistSheet />}
      {sheet === 'compare' && <CompareSheet />}
      {sheet === 'plots' && <PlotListSheet />}
      {sheet === 'enquiry' && <EnquirySheet plot={plot} />}
      {sheet === 'info' && <InfoSheet />}
      <style>{`@media (orientation: landscape) and (max-height: 600px) { .portrait-sheet { display: none !important; } }`}</style>
      <FullscreenButton className="[@media(orientation:landscape)_and_(max-height:520px)]:bottom-[calc(env(safe-area-inset-bottom)+88px)]" />
    </main>
  );
}
