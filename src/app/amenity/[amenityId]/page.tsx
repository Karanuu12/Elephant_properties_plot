import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Phone } from 'lucide-react';
import { AMENITIES, AMENITY_BY_ID, BUILDER, PLOTS, apart, areaLabel, formatAreaDual } from '@/config/project';
import { canonical } from '@/lib/siteUrl';
import { T } from '@/lib/i18n';
import PlanView from '@/components/site/PlanView';
import BuilderFooter from '@/components/ui/Footer';
import { WhatsAppLink } from '@/components/ui/ui';

type Props = { params: Promise<{ amenityId: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => AMENITIES.map((a) => ({ amenityId: a.id }));
export async function generateMetadata({ params }: Props): Promise<Metadata> { const a = AMENITY_BY_ID.get((await params).amenityId); return a ? { title: a.name, description: a.description, alternates: canonical(`/amenity/${a.id}`) } : {}; }

export default async function AmenityPage({ params }: Props) {
  const a = AMENITY_BY_ID.get((await params).amenityId); if (!a) notFound();
  const nearby = [...PLOTS].sort((x, y) => apart(x, a) - apart(y, a)).slice(0, 8), wa = `https://wa.me/${BUILDER.whatsappNumber}?text=${encodeURIComponent(`Hello, I am interested in ${BUILDER.project.nameShort}. Please share details.`)}`;
  return (
    <main className="min-h-[100dvh] bg-surface lg:grid lg:h-[100dvh] lg:grid-cols-[1fr_460px] lg:overflow-hidden">
      <div className="relative h-[46dvh] min-h-[300px] lg:h-full">
        <PlanView focus={a.poly} zoom={2} label={`${a.name} on the plan`} className="h-full w-full" />
        <Link href="/" className="absolute left-3 top-[calc(env(safe-area-inset-top)+12px)] flex h-11 w-11 items-center justify-center rounded-control bg-surface shadow-float" aria-label="Back to the map"><ArrowLeft size={20} /></Link>
      </div>
      <div className="lg:flex lg:min-h-0 lg:flex-col lg:border-l lg:border-hairline">
        <div className="px-5 pb-6 pt-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-7">
          <h1 className="wide text-[30px]"><T en={a.name} mr={a.name.replace(' — ', ', ')} /></h1>
          <p className="chip-num mt-2 text-[18px]">{formatAreaDual(a.areaSqFt)}</p>
          <p className="mt-4 text-[16px] leading-relaxed"><T en={a.description} mr={`${a.id.startsWith('open') ? 'देगाव, उत्तर सोलापूर येथील layout मधील open space' : 'Layout मधील MSEB transformer ची जागा'}, validation layout ${a.id.endsWith('-c') ? 'DDMCS-26-51214' : 'DDMCS-26-51211'} प्रमाणे.`} /></p>
          <h2 className="wide-sm mt-8 text-[18px]"><T en="Closest plots" mr="जवळचे plots" /></h2>
          {nearby.map((p) => <Link key={p.id} href={`/plot/${p.plotNumber}`} className="flex min-h-12 items-center justify-between border-b border-hairline text-[16px]"><span className="font-semibold">Plot {p.plotNumber}</span><span className="chip-num text-slate">{areaLabel(p)}</span></Link>)}
          <div className="-mx-5 mt-8 lg:-mx-7"><BuilderFooter /></div>
        </div>
        <div className="sticky bottom-0 flex gap-2 border-t border-hairline bg-surface px-4 pb-[calc(env(safe-area-inset-bottom)+12px)] pt-3 lg:px-7">
          <a href={BUILDER.phoneHref} className="btn-secondary px-5"><Phone size={17} aria-hidden /> <T en="Call" mr="Call करा" /></a>
          <WhatsAppLink href={wa} className="flex-1"><T en="Ask on WhatsApp" mr="WhatsApp वर विचारा" /></WhatsAppLink>
        </div>
      </div>
    </main>
  );
}
