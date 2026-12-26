'use client';
import { useStore } from '@/store/experience';

/** The site speaks Marathi with everyday English words (Plot, Booked, Corner), or plain English. Every text is written as a pair. */
export type Translate = (en: string, mr: string) => string;
export const useT = (): Translate => { const lang = useStore((s) => s.lang); return (en, mr) => (lang === 'mr' ? mr : en); };
/** Outside React, or for text made at the moment of a tap. */
export const tr: Translate = (en, mr) => (useStore.getState().lang === 'mr' ? mr : en);
/** For pages rendered on the server. */
export const T = ({ en, mr }: { en: string; mr: string }) => <>{useT()(en, mr)}</>;

export function LanguageSwitch({ className = '', dark }: { className?: string; dark?: boolean }) {
  const lang = useStore((s) => s.lang), setLang = useStore((s) => s.setLang);
  return (
    <div role="group" aria-label="भाषा / Language" className={`flex rounded-control p-1 ${dark ? 'bg-black/25' : 'bg-mist'} ${className}`}>
      {([['mr', 'मराठी'], ['en', 'English']] as const).map(([l, name]) => <button key={l} lang={l} aria-pressed={lang === l} onClick={() => setLang(l)} className={`min-h-9 flex-1 whitespace-nowrap rounded-[9px] px-3 text-[14px] font-semibold transition-colors duration-fast ${lang === l ? (dark ? 'bg-white text-brand' : 'bg-brand text-white') : dark ? 'text-white hover:bg-white/10' : 'text-ink hover:bg-stone-line'}`}>{name}</button>)}
    </div>
  );
}
