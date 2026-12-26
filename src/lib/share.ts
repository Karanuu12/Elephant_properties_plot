import { PROJECT, STATUS_LABEL, areaLabel, formatAreaDual, type Plot } from '@/config/project';
import gallery from '@/data/gallery.json';
import { facingPhrase, facingWord } from '@/lib/facing';
import { tr, type Translate } from '@/lib/i18n';
import { useStore } from '@/store/experience';

export interface GalleryImage { imageId: string; title: string; caption: string | null; type: string; variants: Record<string, string>; verificationStatus: string; associatedPlotIds?: string[] }
const GALLERY = gallery as GalleryImage[];
/** False until the client supplies site photos (src/data/gallery.json). */
export const HAS_PHOTOS = GALLERY.length > 0;
export function imagesForPlot(plot: Plot): { plotImages: GalleryImage[]; general: GalleryImage[] } {
  const plotImages = GALLERY.filter((g) => (g.associatedPlotIds ?? []).includes(plot.id));
  return { plotImages, general: GALLERY.filter((g) => !plotImages.includes(g)) };
}

export const plotUrl = (plot: Plot) => (typeof window === 'undefined' ? '' : `${location.origin}/plot/${plot.plotNumber}`);
const wa = (text: string) => { const num = PROJECT.whatsappNumber.replace(/[^\d]/g, ''); return num ? `https://wa.me/${num}?text=${encodeURIComponent(text)}` : null; };
/** Pass withUrl=false while server-rendering/hydrating: the origin is only known in the browser. */
export function whatsappLink(plot: Plot, t: Translate, withUrl = true): string | null {
  const mr = [`नमस्कार, मला स्वप्न नगरी (Elephant Properties) मधील Plot ${plot.plotNumber} मध्ये interest आहे.`, ...(plot.areaSqFt ? [`Area: ${formatAreaDual(plot.areaSqFt)}.`] : []), ...(plot.primaryFacing ? [`${facingPhrase(plot.primaryFacing, (_, m) => m)}.`] : []), 'कृपया अधिक माहिती द्या आणि site visit ठरवा.', ...(withUrl ? [plotUrl(plot)] : [])];
  const bits = [`Hello, I am interested in Plot ${plot.plotNumber} at ${PROJECT.projectName}.`];
  if (plot.areaSqFt) bits.push(`Area: ${formatAreaDual(plot.areaSqFt)}.`);
  if (plot.primaryFacing) bits.push(`Facing: ${facingWord(plot.primaryFacing)}.`);
  bits.push('Please share additional details and arrange a site visit.');
  if (withUrl) bits.push(plotUrl(plot));
  return wa(t(bits.join(' '), mr.join(' ')));
}
export const whatsappGeneral = (t: Translate) => wa(t(`Hello, I am interested in ${PROJECT.projectName}. Please share details.`, 'नमस्कार, मला स्वप्न नगरी (Elephant Properties) मधील plots बद्दल माहिती हवी आहे.'));
/** The visit form as a WhatsApp message, for when it cannot be sent any other way. */
export const whatsappVisit = (plot: Plot | null, f: { name: string; phone: string; date: string; message: string }, t: Translate) => wa([
  t(`Hello, I would like to visit ${PROJECT.projectName}${plot ? `, Plot ${plot.plotNumber}` : ''}.`, `नमस्कार, मला स्वप्न नगरी${plot ? ` मधील Plot ${plot.plotNumber}` : ''} बघायला यायचे आहे.`),
  `${t('Name', 'नाव')}: ${f.name}`, `Phone: ${f.phone}`, ...(f.date ? [`${t('Date', 'तारीख')}: ${f.date}`] : []), ...(f.message ? [f.message] : []),
].join('\n'));

/** Copies a link and says so. */
export async function copyLink(url: string) {
  const { notify } = useStore.getState();
  try { await navigator.clipboard.writeText(url); notify(tr('Link copied', 'Link copy झाली')); } catch { notify(tr('Could not copy the link', 'Link copy झाली नाही')); }
}
export async function sharePlot(plot: Plot) {
  const url = plotUrl(plot), text = `Plot ${plot.plotNumber}, ${tr(PROJECT.projectName, 'स्वप्न नगरी, सोलापूर')}: ${areaLabel(plot)}, ${STATUS_LABEL[plot.status]}`;
  if (navigator.share) { try { await navigator.share({ title: text, url }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; /* closed by the visitor; otherwise copy instead */ } }
  await copyLink(url);
}
