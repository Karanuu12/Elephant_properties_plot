'use client';
import { LOGO } from '@/lib/brand';
import { useT } from '@/lib/i18n';

/** Covers the map until it is ready, then lifts by itself. The welcome page lies on top of it. */
export default function Loading({ progress, done }: { progress: number; done: boolean }) {
  const t = useT();
  return (
    <div role="status" aria-label={t('Loading the 3D map', '3D map उघडत आहे')} aria-hidden={done} className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-brand px-8 text-center text-white transition-[opacity,visibility] duration-700 ease-calm" style={{ opacity: done ? 0 : 1, visibility: done ? 'hidden' : 'visible' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...LOGO.white} alt={t('Swapna Nagari', 'स्वप्न नगरी')} className="h-36 w-auto sm:h-48 short:h-28" />
      <p className="mt-6 text-[16px] text-white/85">{t('Opening the 3D map', '3D map उघडत आहे')}</p>
      <span className="mt-5 block h-[3px] w-40 overflow-hidden rounded-full bg-white/25"><span className="block h-full origin-left rounded-full bg-gold-light transition-transform duration-500 ease-calm" style={{ transform: `scaleX(${progress})` }} /></span>
    </div>
  );
}
