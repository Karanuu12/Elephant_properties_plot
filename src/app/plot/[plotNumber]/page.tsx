import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PLOTS, PROJECT, areaLabel } from '@/config/project';
import { canonical } from '@/lib/siteUrl';
import { facingWord } from '@/lib/facing';
import PlotDetail from '@/components/plots/PlotDetail';

type Props = { params: Promise<{ plotNumber: string }> };
const findPlot = async ({ params }: Props) => { const n = Number((await params).plotNumber); return PLOTS.find(p => p.plotNumber === n); };

// Prerendered so link previews (WhatsApp etc.) get the plot's own title. Live status is fetched in the browser.
export const dynamicParams = false;
export const generateStaticParams = () => PLOTS.map(p => ({ plotNumber: String(p.plotNumber) }));

export async function generateMetadata(props: Props): Promise<Metadata> {
  const plot = await findPlot(props);
  if (!plot) return {};
  const facing = facingWord(plot.primaryFacing);
  return {
    title: `Plot ${plot.plotNumber}`, alternates: canonical(`/plot/${plot.plotNumber}`),
    description: [areaLabel(plot), facing && `${facing} facing`, plot.dimensions, PROJECT.projectName].filter(Boolean).join(' · '),
  };
}

export default async function PlotPage(props: Props) {
  const plot = await findPlot(props);
  if (!plot) notFound();
  return <PlotDetail plotNumber={plot.plotNumber} />;
}
