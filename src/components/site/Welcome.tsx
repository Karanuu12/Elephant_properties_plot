'use client';
import { useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { BUILDER, COMMERCIAL_COUNT, PLOTS } from '@/config/project';
import { AMBASSADOR, LOGO } from '@/lib/brand';
import { useStore } from '@/store/experience';
import { LanguageSwitch, useT } from '@/lib/i18n';
import { SocialLinks } from '@/components/ui/ui';

/** The first page: the campaign artwork and one button. The 3D map loads behind it. */
export default function Welcome() {
  const t = useT(), entered = useStore((s) => s.entered), setEntered = useStore((s) => s.setEntered);
  useEffect(() => { document.documentElement.toggleAttribute('data-entered', entered); }, [entered]);
  return (
    <section aria-label={t('Welcome', 'स्वागत')} inert={entered} className="welcome on-brand fixed inset-0 z-[75] overflow-hidden bg-brand text-white transition-[opacity,visibility] duration-700 ease-calm" style={entered ? { opacity: 0, visibility: 'hidden' } : undefined}>
      <div aria-hidden className="absolute inset-0 text-brand-deep">
        {([[-6, 31, 1, 60], [-7, 47, .9, 8], [93, 27, .95, 200], [91, 45, 1.1, 150], [84, 9, .7, 115], [-4, 66, .8, 250], [94, 70, .85, 240]] as const).map(([x, y, k, r]) => (
          <svg key={`${x}${y}`} viewBox="-18 -40 102 60" className="absolute w-[clamp(84px,8vw,130px)] overflow-visible" style={{ left: `${x}%`, top: `${y}%`, transform: `rotate(${r}deg) scale(${k})` }}><path d="M0 0C14-26 48-34 82-22 60 6 26 16 0 0Zm0 0-16 5" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>))}
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...AMBASSADOR} sizes="(min-width: 640px) 90vh, 112vw" fetchPriority="high" alt={t('Our brand ambassador in a pink saree, welcoming you', 'स्वागत करताना आमच्या brand ambassador')}
        className="welcome-figure absolute bottom-0 left-1/2 max-w-none -translate-x-1/2 sm:left-auto sm:right-[2vw] sm:translate-x-0" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-brand via-brand/85 to-transparent sm:hidden short:hidden" />
      <div className="relative flex h-full flex-col px-5 pb-[calc(env(safe-area-inset-bottom)+18px)] pt-[calc(env(safe-area-inset-top)+16px)] sm:w-[54%] sm:px-[5vw] sm:pb-[6vh] sm:pt-[6vh] short:w-[54%] short:px-8 short:py-4">
        <div className="flex items-center justify-between gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img {...LOGO.builder} alt={BUILDER.name} className="h-10 w-auto brightness-0 invert sm:h-14 short:h-9" />
          <LanguageSwitch dark />
        </div>
        <div className="mt-[2.6dvh] text-center sm:my-auto sm:text-left short:my-auto">
          <h1 className="animate-reveal-up">{/* eslint-disable-next-line @next/next/no-img-element */}
            <img {...LOGO.white} alt={t('Swapna Nagari', 'स्वप्न नगरी')} className="mx-auto h-[min(18dvh,152px)] w-auto sm:mx-0 sm:h-[min(30vh,300px)] short:h-[27vh]" /></h1>
          <p className="wide-sm mt-[1.8dvh] animate-reveal-up text-balance text-[clamp(19px,5.6vw,23px)] leading-[1.35] sm:mt-[4vh] sm:text-[clamp(24px,2.7vw,40px)] short:mt-3 short:text-[19px]" style={{ animationDelay: '90ms' }}>
            {t('The right plot for a home of your own.', 'हक्काच्या घरासाठी हक्काचा Plot मिळणार')} <span className="block text-gold-light">{t('Your dream comes true now!', 'आता स्वप्न पूर्ण होणार!')}</span></p>
          <p className="mt-[1dvh] animate-reveal-up text-balance text-[15px] max-sm:[@media(max-height:780px)]:hidden text-white/90 sm:mt-[2vh] sm:text-[19px] short:mt-1.5 short:text-[14px]" style={{ animationDelay: '160ms' }}>{t(`${PLOTS.length - COMMERCIAL_COUNT} N.A. bungalow plots and ${COMMERCIAL_COUNT} commercial plots, Dongaon Road, Solapur`, `${PLOTS.length - COMMERCIAL_COUNT} N.A. Bungalow Plots आणि ${COMMERCIAL_COUNT} Commercial Plots, डोणगाव रोड, सोलापूर`)}</p>
        </div>
        <div className="mt-auto flex animate-reveal-up items-center gap-3 sm:mt-0 sm:max-w-[460px] short:mt-0" style={{ animationDelay: '260ms' }}>
          <button onClick={() => setEntered(true)} className="btn-primary !min-h-14 flex-1 whitespace-nowrap px-3 !text-[18px] short:!min-h-12">{t('View project', 'Project पाहा')} <ArrowRight size={20} aria-hidden /></button>
          <SocialLinks />
        </div>
      </div>
    </section>
  );
}
