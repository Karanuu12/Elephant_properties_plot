'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ChevronUp, ChevronDown, Heart, Share2, Phone } from 'lucide-react';
import { AMENITIES, BUILDER, IS_DEMO_DATA, MANIFEST, PLOTS, STATUS_LABEL, areaLabel, formatAreaDual, type Plot } from '@/config/project';
import { imagesForPlot, whatsappLink } from '@/lib/share';
import { useStore } from '@/store/experience';
import { sharePlot } from '@/components/plots/Sheets';
import ZoomGallery from '@/components/gallery/ZoomGallery';
import BuilderFooter from '@/components/ui/Footer';
import { labelCls, WhatsAppLink } from '@/components/ui/ui';
import FullscreenButton from '@/components/ui/FullscreenButton';
import { sampleDimensionsForPlot } from '@/lib/sampleAmenities';
import { loadOverridesFromServer } from '@/lib/applyOverrides';
import { facingWord } from '@/themes/stone-ink';

const nearAmenities = (plot: Plot) => AMENITIES.filter(a => a.centroid && Math.hypot(a.centroid.x - plot.centroid.x, a.centroid.y - plot.centroid.y) < 750);

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="border-t border-hairline px-6 py-6"><h3 className={labelCls}>{title}</h3><div className="mt-4">{children}</div></section>;
}

export default function PlotDetail({ plot }: { plot: Plot }) {
  const [expanded, setExpanded] = useState(false);
  const [, setPlotVersion] = useState(0);
  useEffect(() => {
    loadOverridesFromServer();
    const onUpd = () => setPlotVersion(v => v + 1);
    window.addEventListener('plots-updated', onUpd);
    return () => window.removeEventListener('plots-updated', onUpd);
  }, []);
  const { plotImages, general } = useMemo(() => imagesForPlot(plot), [plot]);
  const images = plotImages.length ? plotImages : general;
  const shortlist = useStore(s => s.shortlist), toggleShortlist = useStore(s => s.toggleShortlist);
  const compare = useStore(s => s.compare), toggleCompare = useStore(s => s.toggleCompare);
  const wa = whatsappLink(plot);
  const heroUrl = MANIFEST.hero.srcset[2].url;
  const amenities = nearAmenities(plot);

  const panelHead = (
    <div className="px-6 pt-2">
      <div className="flex items-center justify-between">
        <p className={labelCls}>Plot</p>
        <button onClick={() => setExpanded(!expanded)} aria-expanded={expanded} aria-label={expanded ? 'Collapse details' : 'Expand details'} className="flex h-11 w-11 items-center justify-center lg:hidden">{expanded ? <ChevronDown size={19} strokeWidth={1.5} /> : <ChevronUp size={19} strokeWidth={1.5} />}</button>
      </div>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="font-display text-[44px] font-light leading-none chip-num">{plot.plotNumber}</h1>
        <span className="text-[16px] font-normal chip-num">{areaLabel(plot)}</span>
      </div>
      <p className={`mt-3 text-[13px] font-medium tracking-[.08em] uppercase ${plot.status === 'available' ? 'text-avail' : plot.status === 'reserved' ? 'text-reserved' : 'text-slate'}`}>
        {STATUS_LABEL[plot.status]}{plot.primaryFacing ? ` · ${facingWord(plot.primaryFacing)} facing` : ''}
      </p>
      {IS_DEMO_DATA && <p className="mt-2 text-[12px] text-slate">Sample availability — to be confirmed with the developer.</p>}
    </div>
  );

  const panelBody = (
    <div className="lg:pb-4">
      <Section title="Overview">
        <dl>
          {([
            ['Area', formatAreaDual(plot.areaSqFt)],
            ['Dimensions', plot.dimensions ?? sampleDimensionsForPlot(plot.plotNumber, plot.areaSqFt)],
            ['Facing', facingWord(plot.primaryFacing)],
            ['Front road width', plot.roadWidthFt ? `${plot.roadWidthFt} ft` : plot.roadWidthMSource ? `${plot.roadWidthMSource} m` : null],
            ['Corner plot', plot.cornerPlot ? 'Yes' : 'No'],
            ...(plot.priceInr ? [['Price', `₹${plot.priceInr.toLocaleString('en-IN')}`]] : []),
          ] as [string, string | null][]).map(([k, v], i) => v ? (
            <div key={k} style={{ animation: `reveal-up var(--duration-base) var(--ease-calm) ${i * 50}ms both` }} className="border-b border-hairline py-4">
              <dt className={labelCls}>{k}</dt><dd className="mt-1.5 text-[16px] chip-num">{v}</dd>
            </div>
          ) : null)}
        </dl>
      </Section>
      {plot.status !== 'available' && <Section title={`Plot is ${STATUS_LABEL[plot.status].toLowerCase()}`}>
        <p className={`${labelCls} mb-3`}>Similar available plots nearby</p>
        <ul>{[...PLOTS].filter(p => p.status === 'available').sort((a, b) => Math.hypot(a.centroid.x - plot.centroid.x, a.centroid.y - plot.centroid.y) - Math.hypot(b.centroid.x - plot.centroid.x, b.centroid.y - plot.centroid.y)).slice(0, 3).map(p => (
          <li key={p.id}><Link href={`/plot/${p.plotNumber}`} className="flex min-h-12 items-center justify-between border-b border-hairline text-[15px]"><span>Plot {p.plotNumber}</span><span className="text-[13px] text-slate chip-num">{areaLabel(p)}</span></Link></li>
        ))}</ul>
      </Section>}
      <Section title="Location">
        <div className="relative overflow-hidden">
          <img src={heroUrl} alt="Masterplan showing this plot's location" className="w-full" loading="lazy" />
          <img src={plot.enhancedAsset} alt="" className="absolute" style={{ left: `${(plot.crop.left / MANIFEST.hero.width) * 100}%`, top: `${(plot.crop.top / MANIFEST.hero.height) * 100}%`, width: `${(plot.crop.width / MANIFEST.hero.width) * 100}%` }} />
          <span className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 border-2 border-accent bg-accent/30" style={{ left: `${(plot.centroid.x / MANIFEST.hero.width) * 100}%`, top: `${(plot.centroid.y / MANIFEST.hero.height) * 100}%` }} aria-hidden />
        </div>
        <p className="mt-4 text-[13px] leading-relaxed text-slate">{BUILDER.project.location}. Layout sanction ref: {BUILDER.project.sanctionRef}.</p>
      </Section>
      {amenities.length > 0 && <Section title="Amenities nearby">
        <ul className="grid gap-1">{amenities.map(a => <li key={a.id}><Link href={`/amenity/${a.id}`} className="flex min-h-12 items-center justify-between text-[15px]"><span>{a.name}{a.use ? ` · ${a.use}` : ''}</span><span className="text-[13px] text-slate">{a.areaSqFt ? formatAreaDual(a.areaSqFt) : ''}</span></Link></li>)}</ul>
      </Section>}
      <Section title="Documents">
        <p className="text-[14px] leading-relaxed">{BUILDER.project.sanctionRef}. {BUILDER.project.proposalType} — {BUILDER.project.location}. Other approval documents and registration details are to be confirmed by the developer.</p>
      </Section>
      <div className="flex items-center gap-6 border-t border-hairline px-6 py-5">
        <button onClick={() => toggleShortlist(plot.id)} aria-pressed={shortlist.includes(plot.id)} className="flex min-h-11 items-center gap-2 text-[12px] tracking-[.12em] uppercase"><Heart size={16} strokeWidth={1.5} fill={shortlist.includes(plot.id) ? '#9A6B4B' : 'none'} /> {shortlist.includes(plot.id) ? 'Shortlisted' : 'Shortlist'}</button>
        <button onClick={() => sharePlot(plot)} className="flex min-h-11 items-center gap-2 text-[12px] tracking-[.12em] uppercase"><Share2 size={16} strokeWidth={1.5} /> Share</button>
        <button onClick={() => toggleCompare(plot.id)} aria-pressed={compare.includes(plot.id)} className={`min-h-11 text-[12px] tracking-[.12em] uppercase border-b ${compare.includes(plot.id) ? 'border-accent text-accent' : 'border-hairline'}`}>Compare</button>
      </div>
      <BuilderFooter />
    </div>
  );

  return (
    <div className="flex h-[100dvh] flex-col bg-surface lg:flex-row">
      <FullscreenButton className="bottom-[calc(env(safe-area-inset-bottom)+84px)]" />
      <div className="relative min-h-0 flex-1">
        <Link href={`/?plot=${plot.id}`} className="absolute left-4 top-[calc(env(safe-area-inset-top)+12px)] z-20 flex h-11 w-11 items-center justify-center bg-surface/95" aria-label="Back to masterplan"><ArrowLeft size={19} strokeWidth={1.5} /></Link>
        <ZoomGallery images={images} labelPrefix={() => plotImages.length ? 'Plot surroundings' : 'Nearby'} />
      </div>
      <div className={`flex min-h-0 shrink-0 flex-col bg-surface lg:h-full lg:w-[35%] lg:max-w-[440px] lg:flex-1 lg:border-l lg:border-hairline ${expanded ? 'h-[54dvh]' : 'h-[176px]'} ${plot.status === 'reserved' ? 'saturate-[.6]' : ''}`} style={{ transition: 'height var(--duration-base) var(--ease-calm)' }}>
        <div className="min-h-0 flex-1 overflow-y-auto pt-3">
          {panelHead}
          <div className="lg:hidden">{expanded && panelBody}</div>
          <div className="hidden lg:block">{panelBody}</div>
        </div>
        <div className="flex shrink-0 items-center gap-5 border-t border-hairline bg-surface px-6 py-4 pb-[calc(env(safe-area-inset-bottom)+16px)]">
          <a href={BUILDER.phoneHref} className="flex min-h-12 items-center gap-2 text-[12px] tracking-[.12em] uppercase border-b border-hairline text-charcoal hover:border-accent"><Phone size={16} strokeWidth={1.5} /> Call</a>
          <WhatsAppLink href={wa ?? BUILDER.phoneHref} className="flex-1">Enquire on WhatsApp</WhatsAppLink>
        </div>
      </div>
    </div>
  );
}
