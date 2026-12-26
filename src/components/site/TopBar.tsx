'use client';
import { Menu, Phone } from 'lucide-react';
import { BUILDER, PLOTS } from '@/config/project';
import { useStore, type Mode } from '@/store/experience';
import { LOGO } from '@/lib/brand';
import { whatsappGeneral } from '@/lib/share';
import { useT } from '@/lib/i18n';
import { WhatsAppIcon } from '@/components/ui/ui';

const areas = PLOTS.map((p) => p.areaSqFt ?? 0).filter(Boolean), sqft = (n: number) => n.toLocaleString('en-IN');
const float = 'flex h-11 items-center justify-center rounded-control bg-surface shadow-float';

/** Logo, Plots | Nearby, and the menu. The project's name sits below it until the map is touched. */
export default function TopBar() {
  const t = useT(), { mode, intro, setMode, setSheet, setEntered, touring, selectedId, evening } = useStore(), title = intro && mode === 'plots' && !touring && !selectedId, pale = title && !evening;
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[62%] transition-opacity duration-slow sm:h-full sm:w-full short:hidden" style={{ opacity: pale ? 1 : 0, background: 'var(--haze)' }} />
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-32 bg-gradient-to-b from-black/45 to-transparent transition-opacity duration-slow" style={{ opacity: pale ? 0 : 1 }} />
      <header data-top className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 px-3 pb-2 pt-[calc(env(safe-area-inset-top)+12px)] sm:px-5 sm:pt-[calc(env(safe-area-inset-top)+18px)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <button onClick={() => setEntered(false)} aria-label={t('Swapna Nagari. Back to the welcome page', 'स्वप्न नगरी. Welcome page वर जा')} className="pointer-events-auto relative ml-1 rounded-control">{(['white', 'magenta'] as const).map((c) => { const on = (c === 'magenta') === pale; return (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={c} {...LOGO[c]} alt="" className={`w-auto transition-[height,opacity] duration-slow ease-calm ${title ? 'h-[100px] sm:h-[150px]' : 'h-[58px] sm:h-[76px]'} short:h-[50px] ${c === 'magenta' ? 'absolute left-0 top-0 short:!opacity-0' : 'logo-shadow short:!opacity-100'}`} style={{ opacity: on ? 1 : 0 }} />); })}</button>
        <nav aria-label="Main" className="pointer-events-auto flex items-center gap-2">
          <a href={BUILDER.phoneHref} aria-label={`${t('Call', 'Call करा')} ${BUILDER.phoneDisplay}`} title={BUILDER.phoneDisplay} className={`${float} hidden w-11 sm:flex`}><Phone size={18} /></a>
          <a href={whatsappGeneral(t) ?? BUILDER.phoneHref} target="_blank" rel="noreferrer" className={`${float} hidden gap-2 px-4 text-[14px] font-semibold md:flex`}><WhatsAppIcon /> WhatsApp</a>
          <div role="group" aria-label={t('Show', 'काय पाहायचे')} className={`${float} p-1`}>
            {([['plots', 'Plots'], ['nearby', t('Nearby', 'जवळपास')]] as [Mode, string][]).map(([m, text]) => (
              <button key={m} aria-pressed={mode === m} onClick={() => mode !== m && setMode(m)} className={`h-9 rounded-[9px] px-3 text-[14px] font-semibold transition-colors duration-fast sm:px-4 ${mode === m ? 'bg-brand text-white' : 'text-ink hover:bg-mist'}`}>{text}</button>
            ))}
          </div>
          <button aria-label={t('Menu', 'Menu')} onClick={() => setSheet('menu')} className={`${float} w-11`}><Menu size={20} /></button>
        </nav>
      </header>
      <div data-title={title || undefined} aria-hidden={!title} className={`pointer-events-none absolute left-4 right-4 top-[calc(env(safe-area-inset-top)+122px)] z-10 max-w-[30rem] pb-4 transition-[opacity,transform] duration-slow ease-calm sm:left-6 sm:top-[calc(env(safe-area-inset-top)+180px)] short:hidden ${pale ? '' : 'over-map text-white'} ${title ? '' : '-translate-y-2 opacity-0'}`}>
        <h1 className="sr-only">{t('Swapna Nagari', 'स्वप्न नगरी')}</h1>
        <p className="max-w-[21rem] text-[15px] leading-[1.45] sm:max-w-sm sm:text-[17px]">{t(`${PLOTS.length} plots from ${sqft(Math.min(...areas))} to ${sqft(Math.max(...areas))} sq ft on Dongaon Road, Solapur. Tap any plot for its details.`, `डोणगाव रोड, सोलापूर येथे ${sqft(Math.min(...areas))} ते ${sqft(Math.max(...areas))} sq ft चे ${PLOTS.length} plots. संपूर्ण माहितीसाठी कोणत्याही plot वर tap करा.`)}</p>
      </div>
    </>
  );
}
