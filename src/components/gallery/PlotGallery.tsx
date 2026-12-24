'use client';
import { useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronLeft, ChevronRight, Heart, Share2, MessageCircle } from 'lucide-react';
import { imagesForPlot, whatsappLink } from '@/lib/share';
import { PROJECT, STATUS_LABEL, areaLabel, type Plot } from '@/config/project';
import { useStore } from '@/store/experience';
import { sharePlot } from '@/components/plots/Sheets';

export default function PlotGallery({ plot, onBack, onEnquire }: { plot: Plot; onBack: () => void; onEnquire: () => void }) {
  const { plotImages, general } = useMemo(() => imagesForPlot(plot), [plot]);
  const usingGeneral = plotImages.length === 0;
  const images = usingGeneral ? general : plotImages;
  const [idx, setIdx] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const shortlist = useStore(s => s.shortlist), toggleShortlist = useStore(s => s.toggleShortlist);
  const wa = whatsappLink(plot);
  const go = (i: number) => {
    const n = Math.max(0, Math.min(images.length - 1, i));
    setIdx(n);
    const el = scrollRef.current?.children[n] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
  };
  const onScroll = () => {
    const el = scrollRef.current; if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== idx) setIdx(i);
  };
  const srcFor = (g: any, w: string) => g.variants[w] || g.variants['1400'] || g.variants['828'];
  const srcSet = (g: any) => Object.entries(g.variants).map(([w, u]) => `${u} ${w}w`).join(', ');

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-ink text-surface lg:flex-row" role="dialog" aria-label={`Surroundings for Plot ${plot.plotNumber}`}>
      <button onClick={onBack} className="absolute left-4 top-[calc(env(safe-area-inset-top)+12px)] z-20 flex h-11 w-11 items-center justify-center text-surface" aria-label="Back to masterplan"><ArrowLeft size={19} strokeWidth={1.5} /></button>
      <div className="relative min-h-0 flex-1">
        <div ref={scrollRef} onScroll={onScroll} className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto" aria-label="Gallery images">
          {images.map((g, i) => (
            <figure key={g.imageId} className="relative h-full w-full shrink-0 snap-center">
              <img src={srcFor(g, '1400')} srcSet={srcSet(g)} sizes="100vw"
                alt={`${g.title} — ${g.type === 'photo' ? 'Site photograph' : 'Rendered visualisation'}${g.caption ? `. ${g.caption}` : ''}`}
                className="h-full w-full object-cover" loading={i <= 1 ? 'eager' : 'lazy'} draggable={false} />
            </figure>
          ))}
        </div>
        {images.length > 1 && <>
          <button onClick={() => go(idx - 1)} disabled={idx === 0} className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center text-surface disabled:opacity-30 md:flex" aria-label="Previous image"><ChevronLeft size={20} strokeWidth={1.5} /></button>
          <button onClick={() => go(idx + 1)} disabled={idx === images.length - 1} className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center text-surface disabled:opacity-30 md:flex" aria-label="Next image"><ChevronRight size={20} strokeWidth={1.5} /></button>
          <div className="absolute bottom-[76px] right-5 text-[11px] tracking-[.14em] uppercase text-surface chip-num lg:bottom-5" aria-live="polite">{images.length ? `${idx + 1} / ${images.length}` : '0 / 0'}</div>
        </>}
      </div>
      <aside className="flex shrink-0 flex-col justify-between gap-4 border-t border-surface/20 bg-surface px-6 py-5 pb-[calc(env(safe-area-inset-bottom)+16px)] lg:w-[340px] lg:border-l lg:border-t-0 lg:py-8">
        <div>
          <p className="label-caps">{usingGeneral ? 'GENERAL SITE GALLERY' : 'PLOT SURROUNDINGS'}</p>
          <h2 className="mt-2 font-display text-[36px] font-light leading-none">Plot {plot.plotNumber}</h2>
          <p className="mt-3 text-[14px] text-slate chip-num">{areaLabel(plot)} · {STATUS_LABEL[plot.status]}{plot.primaryFacing ? ` · ${plot.primaryFacing} facing` : ''}</p>
          {usingGeneral && <p className="mt-3 text-[13px] text-slate">Plot-specific image locations are not yet available — showing general site images.</p>}
        </div>
        <div className="flex flex-col gap-3">
          {wa ? <a href={wa} target="_blank" rel="noreferrer" className="btn-primary btn-whatsapp gap-2"><MessageCircle size={16} strokeWidth={1.5} /> Enquire on WhatsApp</a>
            : <button disabled className="btn-primary" title="WhatsApp number to be configured">WhatsApp to be configured</button>}
          <div className="flex items-center gap-5">
            <button onClick={onEnquire} className="min-h-11 text-[12px] tracking-[.12em] uppercase border-b border-stone-line text-charcoal">Site visit</button>
            <button onClick={() => toggleShortlist(plot.id)} aria-pressed={shortlist.includes(plot.id)} aria-label="Shortlist this plot" className="flex min-h-11 items-center text-charcoal"><Heart size={17} strokeWidth={1.5} fill={shortlist.includes(plot.id) ? '#9A6B4B' : 'none'} /></button>
            <button onClick={() => sharePlot(plot)} aria-label="Share this plot" className="flex min-h-11 items-center text-charcoal"><Share2 size={17} strokeWidth={1.5} /></button>
          </div>
        </div>
      </aside>
    </div>
  );
}
