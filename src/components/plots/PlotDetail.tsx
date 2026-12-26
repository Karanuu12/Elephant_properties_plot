'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Box, Columns2, Heart, Phone, Share2 } from 'lucide-react';
import { AMENITIES, BUILDER, IS_DEMO_DATA, PLOTS, PLOT_BY_ID, apart, areaLabel, formatAreaDual } from '@/config/project';
import { imagesForPlot, whatsappLink, sharePlot } from '@/lib/share';
import { useStore, hydrateLists } from '@/store/experience';
import { PlotFacts, roadLine } from '@/components/site/PlotCard';
import PlanView from '@/components/site/PlanView';
import ZoomGallery from '@/components/gallery/ZoomGallery';
import BuilderFooter from '@/components/ui/Footer';
import { Area, BookedNote, WhatsAppLink, statusText, statusTone } from '@/components/ui/ui';
import { loadChanges } from '@/lib/applyOverrides';
import { useT } from '@/lib/i18n';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="mt-8"><h2 className="wide-sm text-[18px]">{title}</h2><div className="mt-2">{children}</div></section>;

/** Takes a number, not the plot itself: a plot handed over from the server is a copy that staff changes never reach. */
export default function PlotDetail({ plotNumber }: { plotNumber: number }) {
  const plot = PLOT_BY_ID.get(plotNumber)!, t = useT(), [, redraw] = useState(0), [mounted, setMounted] = useState(false), { shortlist, toggleShortlist, compare, toggleCompare } = useStore(), saved = shortlist.includes(plot.id), comparing = compare.includes(plot.id);
  useEffect(() => { setMounted(true); useStore.getState().setEntered(true); hydrateLists(); void loadChanges(); const f = () => redraw((v) => v + 1); window.addEventListener('plots-updated', f); return () => window.removeEventListener('plots-updated', f); }, []);
  const { plotImages } = imagesForPlot(plot), amenities = AMENITIES.filter((a) => a.id.startsWith('open')).map((a) => ({ a, m: apart(a, plot) })).sort((x, y) => x.m - y.m);
  const similar = PLOTS.filter((p) => p.status === 'available' && p !== plot).map((p) => ({ p, d: apart(p, plot) + Math.abs((p.areaSqFt ?? 0) - (plot.areaSqFt ?? 0)) / 12 })).sort((a, b) => a.d - b.d).slice(0, 3).map((x) => x.p);
  return (
    <main className="min-h-[100dvh] bg-surface lg:grid lg:h-[100dvh] lg:grid-cols-[1fr_460px] lg:overflow-hidden">
      <div className="relative h-[46dvh] min-h-[300px] lg:h-full">
        {plotImages.length ? <ZoomGallery images={plotImages} labelPrefix={() => t('Around the plot', 'Plot च्या आसपास')} /> : <PlanView plot={plot.plotNumber} zoom={2} label={t(`Plot ${plot.plotNumber} highlighted on the plan`, `Plan वर plot ${plot.plotNumber}`)} className="h-full w-full" />}
        <Link href={`/?plot=${plot.id}`} className="absolute left-3 top-[calc(env(safe-area-inset-top)+12px)] flex h-11 w-11 items-center justify-center rounded-control bg-surface shadow-float" aria-label={t('Back to the map', 'Map वर परत जा')}><ArrowLeft size={20} /></Link>
        <Link href={`/?plot=${plot.id}`} className="absolute bottom-4 left-1/2 flex min-h-12 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-control bg-brand px-5 text-[15px] font-semibold text-white shadow-float"><Box size={18} aria-hidden /> {t('See it in 3D', '3D मध्ये पाहा')}</Link>
      </div>
      <div className="lg:flex lg:min-h-0 lg:flex-col lg:border-l lg:border-hairline">
        <div className="px-5 pb-6 pt-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-7">
          <h1 className="wide text-[36px]">Plot {plot.plotNumber}</h1>
          <p className="chip-num mt-1 text-[21px] font-bold"><Area plot={plot} /></p>
          <p className="mt-1 text-[15px] text-slate"><span className={`font-semibold ${statusTone(plot.status)}`}>{statusText(plot.status, t)}</span>{plot.commercial && ' · Commercial plot'} · {roadLine(plot, t)}</p>
          <BookedNote status={plot.status} className="mt-1 text-[16px]" />
          {IS_DEMO_DATA && <p className="mt-1 text-[13px] text-slate">{t('Sample availability. Please confirm with us.', 'Availability sample आहे. आमच्याकडून confirm करा.')}</p>}
          <div className="mt-5 grid grid-cols-3 gap-2">
            <button onClick={() => toggleShortlist(plot.id)} aria-pressed={saved} className="chip-line"><Heart size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden /> {saved ? 'Saved' : 'Save'}</button>
            <button onClick={() => toggleCompare(plot.id)} aria-pressed={comparing} className="chip-line"><Columns2 size={16} aria-hidden /> {comparing ? t('Added', 'Add झाला') : 'Compare'}</button>
            <button onClick={() => sharePlot(plot)} className="chip-line"><Share2 size={16} aria-hidden /> Share</button>
          </div>
          {plot.status !== 'available' && <Section title={t('Similar plots that are available', 'असेच available plots')}>{similar.map((p) => <Link key={p.id} href={`/plot/${p.plotNumber}`} className="flex min-h-12 items-center justify-between border-b border-hairline text-[16px]"><span className="font-semibold">Plot {p.plotNumber}</span><span className="chip-num text-slate">{areaLabel(p)}</span></Link>)}</Section>}
          <Section title={t('Plot details', 'Plot ची संपूर्ण माहिती')}><PlotFacts plot={plot} /></Section>
          <Section title={t('Open spaces', 'Open spaces')}>{amenities.map(({ a, m }) => <Link key={a.id} href={`/amenity/${a.id}`} className="flex min-h-12 items-center justify-between gap-3 border-b border-hairline py-2 text-[16px]"><span>{formatAreaDual(a.areaSqFt)}</span><span className="chip-num whitespace-nowrap text-slate">{t(`${Math.round(m / 5) * 5} m away`, `${Math.round(m / 5) * 5} m अंतरावर`)}</span></Link>)}</Section>
          <Section title={t('Papers', 'कागदपत्रे')}><p className="text-[15px] leading-relaxed">{t(`Plot ${plot.planNumber} on the Gat No. 102/1/${plot.gat} plan. ${BUILDER.project.sanctionRef}. Other approvals and registration details are to be confirmed by the developer.`, `Gat No. 102/1/${plot.gat} च्या plan मध्ये plot ${plot.planNumber}. ${BUILDER.project.sanctionRef}. इतर approvals आणि registration ची माहिती developer कडून confirm करा.`)}</p></Section>
          <div className="-mx-5 mt-8 lg:-mx-7"><BuilderFooter /></div>
        </div>
        <div className="sticky bottom-0 flex gap-2 border-t border-hairline bg-surface px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 lg:px-7">
          <a href={BUILDER.phoneHref} className="btn-secondary px-5"><Phone size={17} aria-hidden /> {t('Call', 'Call करा')}</a>
          <WhatsAppLink href={whatsappLink(plot, t, mounted) ?? BUILDER.phoneHref} className="flex-1">{t('Ask on WhatsApp', 'WhatsApp वर विचारा')}</WhatsAppLink>
        </div>
      </div>
    </main>
  );
}
