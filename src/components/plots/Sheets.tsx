'use client';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { CalendarDays, Check, ChevronRight, Columns2, Heart, Images, Info, Link2, List, Lock, MapPin, Maximize, Phone, Sparkles, X } from 'lucide-react';
import { BUILDER, IS_DEMO_DATA, COMMERCIAL_COUNT, PLOTS, PROJECT, STATUS_LABEL, areaLabel, type Plot } from '@/config/project';
import { useStore } from '@/store/experience';
import { Sheet, PrimaryButton, SecondaryButton, TextButton, Chip, labelCls, IconButton, WhatsAppLink, Area, BookedNote, SocialLinks, useDialog, statusText, statusTone } from '@/components/ui/ui';
import { useFullscreen } from '@/components/ui/FullscreenButton';
import { rankPlots, featuredPlots, type Prefs } from '@/lib/recommendation';
import { LOGO } from '@/lib/brand';
import { HAS_PHOTOS, copyLink, sharePlot, whatsappGeneral, whatsappLink, whatsappVisit } from '@/lib/share';
import { exactPlotNumber, searchPlots } from '@/lib/searchPlots';
import { facingName, facingPhrase, facingWord } from '@/lib/facing';
import { LanguageSwitch, useT, type Translate } from '@/lib/i18n';

const PlotGallery = dynamic(() => import('@/components/gallery/PlotGallery'), { ssr: false });
const FACINGS = ['East', 'West', 'North', 'South', 'North-East', 'North-West', 'South-East', 'South-West'];
const close = () => useStore.getState().setSheet(null);
/** Close the sheet and fly to the plot. */
const pickPlot = (id: string) => { close(); useStore.getState().select(id); };
const byIds = (ids: string[]) => ids.map((id) => PLOTS.find((p) => p.id === id)).filter((p): p is Plot => !!p);

export default function Sheets({ plot }: { plot: Plot | null }) {
  switch (useStore((s) => s.sheet)) {
    case 'menu': return <MenuSheet />;
    case 'filters': return <FiltersSheet />;
    case 'finder': return <FinderSheet />;
    case 'shortlist': return <ShortlistSheet />;
    case 'compare': return <CompareSheet />;
    case 'plots': return <PlotListSheet />;
    case 'enquiry': return <EnquirySheet plot={plot} />;
    case 'info': return <InfoSheet />;
    case 'gallery': return plot && <PlotGallery plot={plot} onBack={close} onEnquire={() => useStore.getState().setSheet('enquiry')} />;
    default: return null;
  }
}

export function PlotRow({ p, note }: { p: Plot; note?: string }) {
  const { shortlist, toggleShortlist, compare, toggleCompare } = useStore(), t = useT(), saved = shortlist.includes(p.id), comparing = compare.includes(p.id);
  return (
    <div className="flex items-center gap-2 border-b border-hairline py-2">
      <button className="min-h-12 min-w-0 flex-1 rounded-control py-1 text-left" onClick={() => pickPlot(p.id)}>
        <span className="wide-sm chip-num text-[17px]">Plot {p.plotNumber}{p.commercial && <span className="ml-2 rounded-[6px] bg-amber-soft px-1.5 py-0.5 text-[12px] font-semibold">Commercial</span>}</span>
        <span className="chip-num block text-[14px] text-slate">{p.areaSqFt ? `${p.areaSqFt.toLocaleString('en-IN')} sq ft` : t('Area to be confirmed', 'Area confirm करणे बाकी')}{p.primaryFacing ? ` · ${facingPhrase(p.primaryFacing, t)}` : ''} · <span className={statusTone(p.status)}>{statusText(p.status, t)}</span></span>
        {note && <span className="block text-[14px] text-accent">{note}</span>}
      </button>
      <IconButton label={comparing ? t(`Remove Plot ${p.plotNumber} from compare`, `Plot ${p.plotNumber} compare मधून काढा`) : t(`Add Plot ${p.plotNumber} to compare`, `Plot ${p.plotNumber} compare मध्ये add करा`)} onClick={() => toggleCompare(p.id)} aria-pressed={comparing} className={comparing ? '!bg-brand !text-white' : ''}><Columns2 size={17} /></IconButton>
      <IconButton label={saved ? t(`Remove saved Plot ${p.plotNumber}`, `Saved plot ${p.plotNumber} काढा`) : t(`Save Plot ${p.plotNumber}`, `Plot ${p.plotNumber} save करा`)} onClick={() => toggleShortlist(p.id)} aria-pressed={saved}><Heart size={17} fill={saved ? 'currentColor' : 'none'} /></IconButton>
    </div>
  );
}
function SearchBox({ id, q, setQ, exact }: { id: string; q: string; setQ: (v: string) => void; exact: Plot | null }) {
  const t = useT();
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (exact) pickPlot(exact.id); }}>
      <label className={labelCls} htmlFor={id}>{t('Search plots', 'Plot शोधा')}</label>
      <input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Plot number, facing or availability', 'Plot number, दिशा किंवा availability')} className="field-line mt-1.5" autoComplete="off" />
      {exact && <PrimaryButton type="submit" className="mt-3">{t(`Show Plot ${exact.plotNumber}`, `Plot ${exact.plotNumber} दाखवा`)}</PrimaryButton>}
    </form>
  );
}

function PlotListSheet() {
  const t = useT(), [q, setQ] = useState(''), exact = exactPlotNumber(q), list = q.trim() ? searchPlots(q, 121) : PLOTS;
  return (
    <Sheet title={t('All plots', 'सर्व Plots')} onClose={close} tall>
      <SearchBox id="plot-search" q={q} setQ={setQ} exact={exact} />
      {q.trim() && !exact && <p role="status" className="mt-4 text-[14px] text-slate">{list.length ? t(`${list.length} matching plots`, `${list.length} plots सापडले`) : t('No plots match. Try a plot number, like 24, or a facing, like east.', 'Plot सापडला नाही. Plot number (जसे 24) किंवा दिशा (जसे पूर्व) टाकून पाहा.')}</p>}
      <div className="mt-2">{list.map((p) => <PlotRow key={p.id} p={p} />)}</div>
    </Sheet>
  );
}

function FiltersSheet() {
  const { setFilter, setSheet } = useStore.getState(), t = useT(), [q, setQ] = useState(''), [status, setStatus] = useState<string[]>([]), [facings, setFacings] = useState<string[]>([]), [corner, setCorner] = useState(false), [rec, setRec] = useState(false), [shops, setShops] = useState(false), [size, setSize] = useState<number | null>(null), [road, setRoad] = useState<number | null>(null);
  const flip = <T,>(l: T[], v: T) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]), sizes: [string, number, number][] = [[t('Up to 1,200 sq ft', '1,200 sq ft पर्यंत'), 0, 1200], [t('1,200 to 2,000 sq ft', '1,200 ते 2,000 sq ft'), 1200, 2000], [t('Over 2,000 sq ft', '2,000 sq ft पेक्षा मोठे'), 2000, 1e9]];
  const matching = useMemo(() => PLOTS.filter((p) =>
    (!status.length || status.includes(p.status)) && (!corner || p.cornerPlot) && (!rec || (p.recommended && p.status === 'available')) && (!shops || p.commercial) && (size == null || ((p.areaSqFt ?? 0) > sizes[size][1] && (p.areaSqFt ?? 0) <= sizes[size][2])) &&
    (road == null || p.sides.some((x) => x.side === 'front' && x.road === road)) && (!facings.length || [p.primaryFacing, ...p.additionalFacings].some((f) => facings.includes(facingWord(f) ?? '')))), [status, corner, rec, shops, size, road, facings]); // eslint-disable-line react-hooks/exhaustive-deps
  const any = status.length || facings.length || corner || rec || shops || size != null || road != null, exact = exactPlotNumber(q), found = q.trim() && !exact ? searchPlots(q, 8) : [];
  const words = [...status.map((s) => STATUS_LABEL[s as Plot['status']]), ...facings.map((f) => facingName(f, t)!), ...(corner ? ['Corner'] : []), ...(rec ? ['Recommended'] : []), ...(shops ? ['Commercial'] : [])];
  const apply = () => { setFilter(any ? matching.map((p) => p.id) : null, any ? `${matching.length} ${matching.length === 1 ? 'plot' : 'plots'}${words.length && words.length < 3 ? `: ${words.join(', ')}` : ''}` : ''); useStore.setState({ intro: false }); close(); };
  const block = (title: string, children: React.ReactNode) => <fieldset className="mt-6"><legend className={labelCls}>{title}</legend><div className="mt-2 flex flex-wrap gap-2">{children}</div></fieldset>;
  return (
    <Sheet title={t('Find a plot', 'Plot शोधा')} onClose={close} footer={<><PrimaryButton onClick={apply} disabled={!matching.length} className="flex-1">{matching.length ? t(`Show ${matching.length} plots`, `${matching.length} plots दाखवा`) : t('No plots match', 'Plot सापडला नाही')}</PrimaryButton><TextButton onClick={() => { setQ(''); setStatus([]); setCorner(false); setRec(false); setShops(false); setFacings([]); setSize(null); setRoad(null); setFilter(null); }}>{t('Reset', 'Reset करा')}</TextButton></>}>
      <SearchBox id="f-num" q={q} setQ={setQ} exact={exact} />
      {q.trim() && !exact && !found.length && <p role="status" className="mt-3 text-[14px] text-slate">{t(`No plots match “${q.trim()}”.`, `“${q.trim()}” साठी plot सापडला नाही.`)}</p>}
      {found.map((p) => <PlotRow key={p.id} p={p} />)}
      {block('Availability', (['available', 'reserved'] as const).map((s) => <Chip key={s} active={status.includes(s)} onClick={() => setStatus(flip(status, s))}>{STATUS_LABEL[s]}</Chip>))}
      {block(t('Facing', 'दिशा'), FACINGS.filter((f) => PLOTS.some((p) => [p.primaryFacing, ...p.additionalFacings].some((x) => facingWord(x) === f))).map((f) => <Chip key={f} active={facings.includes(f)} onClick={() => setFacings(flip(facings, f))}>{facingName(f, t)}</Chip>))}
      {block('Size', sizes.map(([t], i) => <Chip key={t} active={size === i} onClick={() => setSize(size === i ? null : i)}>{t}</Chip>))}
      {block(t('Road in front', 'समोरचा road'), [9, 12, 18].map((r) => <Chip key={r} active={road === r} onClick={() => setRoad(road === r ? null : r)}>{r} m</Chip>))}
      {block(t('Only show', 'फक्त हे दाखवा'), <><Chip active={corner} onClick={() => setCorner(!corner)}>Corner plots</Chip><Chip active={rec} onClick={() => setRec(!rec)}>Recommended</Chip><Chip active={shops} onClick={() => setShops(!shops)}>Commercial plots</Chip></>)}
      <button onClick={() => setSheet('finder')} className="mt-7 flex min-h-12 w-full items-center justify-between rounded-control bg-mist px-4 text-left text-[15px] font-semibold">{t('Not sure? Answer four questions', 'ठरत नाही? चार प्रश्नांची उत्तरे द्या')} <ChevronRight size={18} aria-hidden /></button>
      {IS_DEMO_DATA && <p className="mt-4 text-[13px] text-slate">{t('Sample availability. Please confirm with us.', 'Availability sample आहे. आमच्याकडून confirm करा.')}</p>}
    </Sheet>
  );
}

const steps = (t: Translate): { key: string; q: string; options: { label: string; set: Partial<Prefs> }[] }[] => [
  { key: 'area', q: t('What size are you looking for?', 'किती मोठा plot हवा आहे?'), options: [{ label: t('Up to 1,500 sq ft', '1,500 sq ft पर्यंत'), set: { minArea: undefined, maxArea: 1500 } }, { label: t('1,500 to 2,500 sq ft', '1,500 ते 2,500 sq ft'), set: { minArea: 1500, maxArea: 2500 } }, { label: t('2,500 sq ft and above', '2,500 sq ft आणि त्यापेक्षा मोठा'), set: { minArea: 2500, maxArea: undefined } }] },
  { key: 'facing', q: t('Which way should it face?', 'कोणती दिशा हवी?'), options: FACINGS.filter((f) => PLOTS.some((p) => facingWord(p.primaryFacing) === f)).map((f) => ({ label: facingName(f, t)!, set: { facing: f } })) },
  { key: 'corner', q: t('Do you want a corner plot?', 'Corner plot हवा आहे का?'), options: [{ label: t('Yes, a corner', 'हो, corner plot'), set: { corner: true } }, { label: t('Either is fine', 'कोणताही चालेल'), set: { corner: undefined } }] },
  { key: 'road', q: t('How wide a road in front?', 'समोर किती मोठा road हवा?'), options: [{ label: t('9 m and above', '9 m आणि त्यापेक्षा मोठा'), set: { minRoadWidth: 29 } }, { label: t('12 m and above', '12 m आणि त्यापेक्षा मोठा'), set: { minRoadWidth: 39 } }, { label: '18 m', set: { minRoadWidth: 59 } }] },
];
function FinderSheet() {
  const t = useT(), STEPS = steps(t), [step, setStep] = useState(0), [prefs, setPrefs] = useState<Prefs>({}), [picked, setPicked] = useState<Record<string, number>>({}), [results, setResults] = useState<ReturnType<typeof rankPlots> | null>(null), def = STEPS[step], last = step === STEPS.length - 1;
  const { setMatches, setFilter } = useStore.getState(), finish = () => { const r = rankPlots(prefs); setResults(r); setMatches(r); };
  if (results) return (
    <Sheet title={t('Your matches', 'तुमच्यासाठी plots')} onClose={close} tall footer={results.length ? <PrimaryButton onClick={() => { setFilter(results.map((r) => r.id), t(`Your ${results.length} matches`, `तुमच्यासाठी ${results.length} plots`)); useStore.setState({ intro: false }); close(); }}>{t('Show them on the map', 'Map वर दाखवा')}</PrimaryButton> : <SecondaryButton className="w-full" onClick={() => { setResults(null); setStep(0); }}>{t('Change my answers', 'उत्तरे बदला')}</SecondaryButton>}>
      {results.length ? results.map((r) => <PlotRow key={r.id} p={PLOTS.find((x) => x.id === r.id)!} note={r.reasons.join('. ')} />) : <p className="text-[16px]">{Object.keys(picked).length ? t('No available plot fits those answers. Try a wider choice.', 'या उत्तरांप्रमाणे available plot नाही. दुसरे पर्याय निवडून पाहा.') : t('Pick at least one answer and we will rank the plots for you.', 'किमान एक उत्तर निवडा, म्हणजे योग्य plots दाखवता येतील.')}</p>}
    </Sheet>
  );
  return (
    <Sheet title={t('Help me choose', 'Plot निवडायला मदत')} onClose={close} footer={<><TextButton onClick={() => (step ? setStep(step - 1) : close())}>{step ? t('Back', 'मागे') : t('Cancel', 'रद्द करा')}</TextButton><TextButton className="ml-auto mr-2" onClick={() => (last ? finish() : setStep(step + 1))}>{t('Skip', 'Skip करा')}</TextButton><PrimaryButton style={{ width: 'auto' }} className="px-7" onClick={() => (last ? finish() : setStep(step + 1))}>{last ? t('See matches', 'Plots पाहा') : t('Next', 'पुढे')}</PrimaryButton></>}>
      <p className="text-[14px] text-slate">{t(`Question ${step + 1} of ${STEPS.length}`, `प्रश्न ${step + 1} / ${STEPS.length}`)}</p>
      <h3 className="wide-sm mt-1 text-[22px] leading-tight">{def.q}</h3>
      <div className="mt-5 grid gap-2">{def.options.map((o, i) => { const on = picked[def.key] === i; return <button key={o.label} aria-pressed={on} onClick={() => { setPrefs((p) => ({ ...p, ...o.set })); setPicked((p) => ({ ...p, [def.key]: i })); }} className={`flex min-h-[52px] items-center justify-between rounded-control px-4 text-left text-[16px] font-semibold transition-colors duration-fast ${on ? 'bg-brand text-white' : 'bg-mist hover:bg-stone-line'}`}>{o.label}{on && <Check size={18} aria-hidden />}</button>; })}</div>
    </Sheet>
  );
}

function ShortlistSheet() {
  const list = byIds(useStore((s) => s.shortlist)), t = useT(), { setFilter } = useStore.getState();
  return (
    <Sheet title={t('Saved plots', 'Saved plots')} onClose={close} tall={list.length > 3} footer={list.length > 0 && <PrimaryButton onClick={() => { setFilter(list.map((p) => p.id), t(`${list.length} saved`, `${list.length} saved plots`)); useStore.setState({ intro: false }); close(); }}>{t('Show on the map', 'Map वर दाखवा')}</PrimaryButton>}>
      {list.length ? list.map((p) => <PlotRow key={p.id} p={p} />) : <p className="text-[16px] text-slate">{t('Nothing saved yet. Open a plot and tap Save to keep it here on this phone.', 'अजून काही save नाही. Plot उघडून Save वर tap करा, तो या phone वर इथे राहील.')}</p>}
    </Sheet>
  );
}
function CompareSheet() {
  const list = byIds(useStore((s) => s.compare)), t = useT(), { toggleCompare } = useStore.getState(), front = (p: Plot) => p.sides.find((s) => s.side === 'front');
  const rows: [string, (p: Plot) => React.ReactNode][] = [
    ['Area', (p) => <span className="block [&>span]:whitespace-normal"><Area plot={p} /></span>], [t('Front', 'समोर'), (p) => `${((front(p)?.len ?? 0) * 3.28084).toFixed(1)} ft`], [t('Facing', 'दिशा'), (p) => facingName(p.primaryFacing, t) ?? '–'],
    ['Type', (p) => (p.commercial ? 'Commercial' : 'Bungalow')], ['Road', (p) => `${front(p)?.road} m`], ['Corner', (p) => (p.cornerPlot ? t('Yes', 'हो') : t('No', 'नाही'))], ['Availability', (p) => <>{statusText(p.status, t)}<BookedNote status={p.status} className="text-[13px]" /></>],
  ];
  return (
    <Sheet title={t('Compare plots', 'Plots compare करा')} onClose={close} tall={list.length > 1}>
      {list.length < 2 ? <><p className="text-[16px] text-slate">{t('Add two to four plots with the compare button on any plot, then see them side by side here.', 'Plot वरील Compare button वापरून दोन ते चार plots add करा, ते इथे शेजारी शेजारी दिसतील.')}</p>{list.map((p) => <PlotRow key={p.id} p={p} />)}</> : (
        <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6"><table className="chip-num w-full text-left text-[15px]">
          <thead><tr><td className="w-20" />{list.map((p) => <th key={p.id} scope="col" className="min-w-[104px] pb-3 pr-3 align-top"><button onClick={() => pickPlot(p.id)} className="wide-sm min-h-11 whitespace-nowrap text-[17px] underline-offset-4 hover:underline">Plot {p.plotNumber}</button><button onClick={() => toggleCompare(p.id)} aria-label={t(`Remove Plot ${p.plotNumber}`, `Plot ${p.plotNumber} काढा`)} className="ml-1 inline-flex h-8 w-8 items-center justify-center align-middle text-slate"><X size={15} /></button></th>)}</tr></thead>
          <tbody>{rows.map(([k, f]) => <tr key={k} className="border-t border-hairline align-top"><th scope="row" className={`${labelCls} py-3 pr-3 text-left`}>{k}</th>{list.map((p) => <td key={p.id} className="py-3 pr-3">{f(p)}</td>)}</tr>)}</tbody>
        </table></div>
      )}
    </Sheet>
  );
}

function EnquirySheet({ plot }: { plot: Plot | null }) {
  const t = useT(), [name, setName] = useState(''), [phone, setPhone] = useState(''), [date, setDate] = useState(''), [msg, setMsg] = useState(''), [status, setStatus] = useState<'idle' | 'sending' | 'ok' | 'error' | 'whatsapp'>('idle'), [err, setErr] = useState('');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setStatus('sending');
    try {
      const res = await fetch('/api/enquiry', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, phone, preferredDate: date || undefined, message: msg || undefined, plotId: plot?.id ?? null }) });
      if (res.ok) return setStatus('ok');
      if (res.status === 400) { setErr(t('Please check your name and phone number.', 'नाव आणि phone number तपासा.')); return setStatus('error'); }
      setStatus('whatsapp');
    } catch { setStatus('whatsapp'); }
  };
  const wa = (plot ? whatsappLink(plot, t) : whatsappGeneral(t)) ?? BUILDER.phoneHref;
  if (status === 'ok') return <Sheet title={t('Thank you', 'धन्यवाद')} onClose={close} footer={<PrimaryButton onClick={close}>{t('Back to the map', 'Map वर परत जा')}</PrimaryButton>}><p className="text-[16px]">{t('We have your request and will call you to fix a time. This does not reserve a plot.', 'तुमची request मिळाली. वेळ ठरवण्यासाठी आम्ही call करू. यामुळे plot book होत नाही.')}</p></Sheet>;
  if (status === 'whatsapp') return (
    <Sheet title={t('One more step', 'अजून एक step')} onClose={close} footer={<WhatsAppLink href={whatsappVisit(plot, { name, phone, date, message: msg }, t) ?? BUILDER.phoneHref}>{t('Send on WhatsApp', 'WhatsApp वर पाठवा')}</WhatsAppLink>}>
      <p className="text-[16px]">{t('Your details are ready as a WhatsApp message. Send it and we will call you to fix a time.', 'तुमची माहिती WhatsApp message मध्ये तयार आहे. ती पाठवा, वेळ ठरवण्यासाठी आम्ही call करू.')}</p>
    </Sheet>
  );
  return (
    <Sheet title={t('Book a site visit', 'Site visit book करा')} onClose={close}>
      {plot && <p className="chip-num rounded-control bg-mist px-4 py-3 text-[15px]"><strong>Plot {plot.plotNumber}</strong> · <Area plot={plot} /></p>}
      <form onSubmit={submit} className="mt-4 grid gap-4">
        <div><label className={labelCls} htmlFor="enq-name">{t('Your name', 'तुमचे नाव')}</label><input id="enq-name" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="field-line mt-1" /></div>
        <div><label className={labelCls} htmlFor="enq-phone">{t('Phone number', 'Phone number')}</label><input id="enq-phone" required value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" inputMode="tel" className="field-line mt-1" /></div>
        <div><label className={labelCls} htmlFor="enq-date">{t('Preferred date (optional)', 'सोयीची तारीख (optional)')}</label><input id="enq-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field-line mt-1" /></div>
        <div><label className={labelCls} htmlFor="enq-msg">{t('Message (optional)', 'Message (optional)')}</label><textarea id="enq-msg" value={msg} onChange={(e) => setMsg(e.target.value)} rows={2} className="field-line mt-1" /></div>
        {status === 'error' && <p className="text-[15px] text-danger" role="alert">{err}</p>}
        <PrimaryButton type="submit" disabled={!name.trim() || phone.replace(/\D/g, '').length < 10 || status === 'sending'}>{status === 'sending' ? t('Sending…', 'पाठवत आहे…') : t('Request a visit', 'Site visit साठी request पाठवा')}</PrimaryButton>
      </form>
      <a href={wa} target="_blank" rel="noreferrer" className="btn-secondary mt-3">{t('Ask on WhatsApp instead', 'त्यापेक्षा WhatsApp वर विचारा')}</a>
      <p className="mt-4 text-[13px] leading-relaxed text-slate">{t('We will only contact you about this enquiry. It does not reserve a plot.', 'आम्ही फक्त या चौकशीसाठी संपर्क करू. यामुळे plot book होत नाही.')}</p>
    </Sheet>
  );
}

function InfoSheet() {
  const t = useT(), picks = featuredPlots(), rows: [string, React.ReactNode][] = [
    ['Developer', BUILDER.name], ['Phone', <a key="p" className="underline underline-offset-4" href={BUILDER.phoneHref}>{BUILDER.phoneDisplay}</a>], [t('Land', 'जमीन'), BUILDER.address], ['Layout', BUILDER.project.sanctionRef], ['Plots', t(`${PLOTS.length} plots, numbered as on the layout plan. ${PLOTS.length - COMMERCIAL_COUNT} for bungalows, ${COMMERCIAL_COUNT} commercial (1 to 4).`, `${PLOTS.length} plots, layout plan प्रमाणे numbers. ${PLOTS.length - COMMERCIAL_COUNT} bungalow plots आणि ${COMMERCIAL_COUNT} commercial plots (1 ते 4).`)],
    ['Registration', PROJECT.registration ? `${PROJECT.registration.label}: ${PROJECT.registration.value}` : t('To be confirmed by the developer', 'Developer कडून confirm करणे बाकी')], [t('On the map', 'Map वर'), <a key="m" className="underline underline-offset-4" href={PROJECT.location.url} target="_blank" rel="noreferrer">{t('Open in Google Maps', 'Google Maps मध्ये उघडा')}</a>],
  ];
  return (
    <Sheet title={t('About the project', 'Project बद्दल')} onClose={close} tall>
      <dl>{rows.map(([k, v]) => <div key={k} className="border-b border-hairline py-3"><dt className={labelCls}>{k}</dt><dd className="mt-0.5 text-[16px]">{v}</dd></div>)}</dl>
      {picks.length > 0 && <><h3 className="wide-sm mt-7 text-[18px]">{t('Recommended by the developer', 'Developer कडून recommended')}</h3>{picks.map((p) => <PlotRow key={p.id} p={p} />)}</>}
      <p className="mt-6 text-[13px] leading-relaxed text-slate">{t('The layout is drawn from the survey drawings and placed on the map using the site’s corner coordinates. Homes and trees are samples to show scale. Please confirm availability and all details with the developer.', 'Layout survey drawings वरून काढला आहे आणि site च्या corner coordinates प्रमाणे map वर ठेवला आहे. घरे आणि झाडे फक्त नमुना आहेत. Availability आणि इतर माहिती developer कडून confirm करा.')}</p>
    </Sheet>
  );
}

function MenuSheet() {
  const t = useT(), ref = useDialog(close), { shortlist, compare, setSheet } = useStore(), full = useFullscreen(), go = (s: Parameters<typeof setSheet>[0]) => () => setSheet(s), size = 19;
  const items: [string, React.ReactNode, () => void][] = [
    [t('Help me choose a plot', 'Plot निवडायला मदत करा'), <Sparkles key="i" size={size} />, go('finder')], [t('List of all plots', 'सर्व plots ची यादी'), <List key="i" size={size} />, go('plots')], [shortlist.length ? `Saved plots (${shortlist.length})` : 'Saved plots', <Heart key="i" size={size} />, go('shortlist')], [compare.length ? t(`Compare plots (${compare.length})`, `Plots compare करा (${compare.length})`) : t('Compare plots', 'Plots compare करा'), <Columns2 key="i" size={size} />, go('compare')],
    [t('Book a site visit', 'Site visit book करा'), <CalendarDays key="i" size={size} />, go('enquiry')], [t('About the project', 'Project बद्दल'), <Info key="i" size={size} />, go('info')], ...(HAS_PHOTOS ? [[t('Site photos', 'Site चे photos'), <Images key="i" size={size} />, () => { if (!useStore.getState().selectedId) useStore.getState().select(PLOTS[0].id); setSheet('gallery'); }] as [string, React.ReactNode, () => void]] : []),
    [t('Copy link to this site', 'Website ची link copy करा'), <Link2 key="i" size={size} />, () => copyLink(location.origin)], ...(full.supported ? [[full.on ? t('Exit full screen', 'Full screen बंद करा') : 'Full screen', <Maximize key="i" size={size} />, () => { void full.toggle(); close(); }] as [string, React.ReactNode, () => void]] : []),
  ];
  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 animate-quiet-fade bg-ink/45" onClick={close} aria-hidden />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('Menu', 'Menu')} className="relative flex w-full animate-reveal-up flex-col overflow-y-auto overscroll-contain bg-surface pb-[calc(env(safe-area-inset-bottom)+16px)] outline-none sm:max-w-[400px] sm:shadow-sheet">
        <div className="on-brand flex items-center gap-3 bg-brand px-4 pb-3 pt-[calc(env(safe-area-inset-top)+12px)] sm:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...LOGO.builder} alt={BUILDER.name} className="mr-auto h-9 w-auto brightness-0 invert" />
          <LanguageSwitch dark />
          <IconButton label={t('Close menu', 'Menu बंद करा')} onClick={close}><X size={18} /></IconButton>
        </div>
        <nav className="mt-2 px-4 sm:px-6" aria-label={t('Main menu', 'मुख्य menu')}>
          {items.map(([label, icon, run]) => <button key={label} onClick={run} className="flex min-h-[50px] w-full items-center gap-3.5 border-b border-hairline text-left text-[17px] font-semibold hover:text-accent"><span className="text-accent" aria-hidden>{icon}</span>{label}</button>)}
        </nav>
        <div className="mt-auto px-4 pt-6 sm:px-6">
          <WhatsAppLink href={whatsappGeneral(t) ?? BUILDER.phoneHref}>{t('Ask on WhatsApp', 'WhatsApp वर विचारा')}</WhatsAppLink>
          <div className="mt-2 grid grid-cols-2 gap-2"><a href={BUILDER.phoneHref} className="btn-secondary"><Phone size={17} aria-hidden /> {t('Call us', 'Call करा')}</a><a href={BUILDER.mapsQuery} target="_blank" rel="noreferrer" className="btn-secondary"><MapPin size={17} aria-hidden /> Location</a></div>
          <div className="mt-3 flex items-center justify-between"><SocialLinks /><Link href="/admin" className="flex min-h-11 items-center gap-1.5 text-[14px] text-slate"><Lock size={14} aria-hidden /> {t('Staff login', 'Staff login')}</Link></div>
        </div>
      </div>
    </div>
  );
}

