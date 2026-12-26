'use client';
import { useEffect, useState } from 'react';
import { Maximize, Minimize } from 'lucide-react';
import { useT } from '@/lib/i18n';

/** Full screen where the browser allows it (not on iPhone). */
export function useFullscreen() {
  const [on, setOn] = useState(false), [supported, setSupported] = useState(false);
  useEffect(() => {
    const update = () => setOn(!!document.fullscreenElement); setSupported(!!document.fullscreenEnabled); update();
    document.addEventListener('fullscreenchange', update); return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  const toggle = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { /* refused by the browser */ } };
  return { on, supported, toggle };
}
export default function FullscreenButton({ className = '' }: { className?: string }) {
  const t = useT(), { on, supported, toggle } = useFullscreen(); if (!supported) return null;
  return <button type="button" onClick={toggle} aria-label={on ? t('Exit full screen', 'Full screen बंद करा') : t('Enter full screen', 'Full screen करा')} title={on ? t('Exit full screen', 'Full screen बंद करा') : t('Full screen', 'Full screen')} className={`h-11 w-11 items-center justify-center text-ink ${className}`}>{on ? <Minimize size={18} /> : <Maximize size={18} />}</button>;
}
