'use client';
import { House, Moon, Play, Scan, Search, Square, X } from 'lucide-react';
import { IS_DEMO_DATA, PLOTS } from '@/config/project';
import { useStore } from '@/store/experience';
import { useT } from '@/lib/i18n';
import { stage } from './SiteStage';

const FILTERS = [
  { label: 'Available', mr: 'Available', swatch: '#7fb04f', test: (p: (typeof PLOTS)[number]) => p.status === 'available' },
  { label: 'Recommended', mr: 'Recommended', swatch: '#e3b04f', test: (p: (typeof PLOTS)[number]) => p.recommended && p.status === 'available' },
  { label: 'Booked', mr: 'Booked', swatch: 'repeating-linear-gradient(135deg,#9aa19b 0 3px,#c9cec8 3px 5px)', test: (p: (typeof PLOTS)[number]) => p.status === 'reserved' },
];

/** The bottom bar: a colour key that also filters, and the five things to do with the map. */
export default function Toolbar() {
  const s = useStore(), t = useT(), known = FILTERS.some((f) => f.label === s.filterLabel);
  const all = () => { s.setFilter(null); if (s.touring) s.setTouring(false); useStore.setState({ selectedId: null, intro: true }); stage.engine?.overview(); };
  const items = [
    { label: t('Homes', 'घरे'), icon: House, on: s.homes, run: () => s.setHomes(!s.homes), toggle: true },
    { label: t('Evening', 'संध्याकाळ'), icon: Moon, on: s.evening, run: () => s.setEvening(!s.evening), toggle: true },
    { label: s.touring ? t('Stop', 'थांबवा') : 'Tour', icon: s.touring ? Square : Play, on: s.touring, run: () => s.setTouring(!s.touring) },
    { label: t('Find', 'शोधा'), icon: Search, on: false, run: () => s.setSheet('filters') },
    { label: t('All plots', 'सर्व Plots'), icon: Scan, on: false, run: all },
  ];
  return (
    <div data-panel="bottom" className="absolute inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+12px)] z-20 mx-auto max-w-[480px]">
      {s.filterIds && !known && (
        <button onClick={() => s.setFilter(null)} className="mx-auto mb-2 flex min-h-11 animate-reveal-up items-center gap-2 rounded-control bg-brand px-4 text-[14px] font-semibold text-white shadow-float" aria-label={t(`Showing ${s.filterLabel || `${s.filterIds.length} plots`}. Clear`, `${s.filterLabel || `${s.filterIds.length} plots`} दिसत आहेत. काढा`)}>{s.filterLabel || `${s.filterIds.length} plots`} <X size={16} /></button>
      )}
      <div className="rounded-[18px] bg-surface p-1.5 shadow-float">
        {!s.touring && <div role="group" aria-label={t(`Colour key. Tap to show only these plots.${IS_DEMO_DATA ? ' Sample availability.' : ''}`, `रंगांचा अर्थ. फक्त ते plots पाहण्यासाठी tap करा.${IS_DEMO_DATA ? ' Availability sample आहे.' : ''}`)} className="flex justify-between border-b border-hairline px-1 pb-1 short:hidden">
          {FILTERS.map((f) => { const on = s.filterLabel === f.label && !!s.filterIds; return (
            <button key={f.label} aria-pressed={on} onClick={() => s.setFilter(on ? null : PLOTS.filter(f.test).map((p) => p.id), f.label)} className={`flex min-h-10 items-center gap-2 rounded-[10px] px-2.5 text-[13px] font-medium transition-colors duration-fast ${on ? 'bg-brand text-white' : 'text-ink hover:bg-mist'}`}>
              <span aria-hidden className="h-3 w-3 rounded-[3px]" style={{ background: f.swatch }} />{t(f.label, f.mr)}{on && <X size={14} aria-hidden />}
            </button>); })}
        </div>}
        <div className="flex">
          {items.map(({ label, icon: Icon, on, run, toggle }) => (
            <button key={label} onClick={run} aria-pressed={toggle ? on : undefined} className={`flex h-14 flex-1 flex-col items-center justify-center gap-1 rounded-control text-[12px] font-semibold transition-colors duration-fast short:h-12 ${on ? 'bg-amber' : 'hover:bg-mist'}`}><Icon size={20} strokeWidth={1.9} aria-hidden />{label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
