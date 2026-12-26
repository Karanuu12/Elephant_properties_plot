'use client';
import { useEffect, useRef, useState } from 'react';
import type { Caption, Insets, SiteEngine } from '@/scene/engine';
import { PLOTS, PLOT_BY_ID, PLOT_BY_STR_ID, amenityId } from '@/config/project';
import { useStore } from '@/store/experience';
import { PLACES } from '@/lib/places';
import { tr, useT } from '@/lib/i18n';
import PlanView from './PlanView';

/** The running 3D view, for overlays that follow it. Null until it has started. */
export const stage: { engine: SiteEngine | null; frame: Set<() => void>; insets: Insets } = { engine: null, frame: new Set(), insets: { top: 0, right: 0, bottom: 0, left: 0 } };

/** Hosts the 3D view and keeps it in step with the store. Falls back to the flat plan where WebGL is missing. */
export default function SiteStage({ onProgress, onAmenity }: { onProgress: (p: number) => void; onAmenity: (id: string) => void }) {
  const t = useT(), homes = useStore((s) => s.homes), soloHome = useStore((s) => s.soloHome);
  const canvas = useRef<HTMLCanvasElement>(null), [caption, setCaption] = useState<Caption | null>(null), [credit, setCredit] = useState<{ text: string; google: boolean } | null>(null);
  const failed = useStore((s) => s.failed), selectedId = useStore((s) => s.selectedId), amenity = useRef(onAmenity); amenity.current = onAmenity;

  useEffect(() => {
    let engine: SiteEngine | null = null, gone = false; const S = useStore.getState, off: (() => void)[] = [];
    (async () => {
      onProgress(0.05);
      try {
        const { SiteEngine } = await import('@/scene/engine'); if (gone || !canvas.current) return;
        engine = new SiteEngine(canvas.current, {
          progress: onProgress, credit: (text, google) => setCredit({ text, google }), caption: setCaption, frame: () => stage.frame.forEach((f) => f()),
          ready: () => { useStore.setState({ ready: true }); if (S().selectedId) engine!.select(PLOT_BY_STR_ID.get(S().selectedId!)!.plotNumber); else if (S().entered) engine!.enter(); },
          failed: () => useStore.setState({ failed: true, ready: true }),
          touched: () => { if (S().intro) useStore.setState({ intro: false }); }, tourEnded: () => S().setTouring(false),
          hover: (n) => S().setHovered(n ? PLOT_BY_ID.get(n)!.id : null),
          pick: (p) => { if (!p) { if (S().selectedId) S().select(null); } else if ('plot' in p) S().select(PLOT_BY_ID.get(p.plot)!.id); else if (S().selectedId) S().select(null); else amenity.current(amenityId('open' in p ? 'open' : 'mseb', 'open' in p ? p.open : p.mseb)); },
        }, getComputedStyle(document.body).fontFamily);
      } catch (e) { console.error(e); useStore.setState({ failed: true, ready: true }); return; }
      stage.engine = engine; engine.setInsets(stage.insets);
      const looks = () => { const { filterIds } = S(); engine!.setLooks(PLOTS.map((p) => ({ status: p.status, recommended: p.recommended && p.status === 'available', dim: !!filterIds && !filterIds.includes(p.id) }))); }; looks();
      window.addEventListener('plots-updated', looks); off.push(() => window.removeEventListener('plots-updated', looks));
      off.push(useStore.subscribe((s, o) => {
        const e = engine!;
        if (s.entered && !o.entered && s.ready && !s.selectedId) e.enter(); // the camera flies in once the welcome page lifts
        if (s.mode !== o.mode) e.setMode(s.mode, PLACES.filter((p) => p.km < 4.2));
        if (s.selectedId !== o.selectedId && s.ready && !(s.mode === 'nearby' || o.mode === 'nearby' && !s.selectedId)) e.select(s.selectedId ? PLOT_BY_STR_ID.get(s.selectedId)!.plotNumber : null, s.view);
        else if (s.view !== o.view && s.selectedId) e.setView(s.view);
        if (s.homes !== o.homes) { void e.setHomes(s.homes); if (s.homes) s.notify(tr('Sample homes, to show scale. Your home is your own design.', 'ही घरे फक्त नमुना आहेत. तुमचे घर तुमच्या design प्रमाणे.')); }
        if (s.soloHome !== o.soloHome && s.selectedId === o.selectedId) { void e.setSolo(s.soloHome); if (s.soloHome) s.notify(tr('A sample home, to show scale. Your home is your own design.', 'हे घर फक्त नमुना आहे. तुमचे घर तुमच्या design प्रमाणे.')); }
        if (s.evening !== o.evening) e.setEvening(s.evening);
        if (s.touring !== o.touring) { if (s.touring) e.startTour(); else { e.stopTour(false); if (e.homesShown !== s.homes) void e.setHomes(s.homes); } }
        if (s.filterIds !== o.filterIds) looks();
      }));
      const st = S(); if (st.evening) engine.setEvening(true); if (st.homes) void engine.setHomes(true);
      (window as any).__site3d = engine; // used by the browser tests
    })();
    return () => { gone = true; off.forEach((f) => f()); engine?.dispose(); if (stage.engine === engine) stage.engine = null; useStore.setState({ ready: false, touring: false, mode: 'plots' }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (failed) return (
    <div className="absolute inset-0 overflow-auto bg-[#dfe6d6] pb-28 pt-24">
      <p className="px-5 pb-3 text-[14px] text-slate">{t('This device cannot show the 3D view, so here is the plan. Tap a plot for its details.', 'या device वर 3D view दिसत नाही, म्हणून हा plan. माहितीसाठी plot वर tap करा.')}</p>
      <PlanView plot={selectedId ? PLOT_BY_STR_ID.get(selectedId)?.plotNumber : undefined} label={t('Plan of all plots', 'सर्व plots चा plan')} onPick={(n) => useStore.getState().select(PLOT_BY_ID.get(n)!.id)} className="h-auto min-w-[820px]" />
    </div>
  );
  return (
    <div className="absolute inset-0">
      <canvas ref={canvas} tabIndex={0} role="application" className="block h-full w-full" aria-label={t('3D view of the plots on the satellite map. Drag to move, pinch or press plus and minus to zoom. With a keyboard, use the arrow keys, and hold Shift to turn and tilt. The Find button lists every plot.', 'Satellite map वर plots चा 3D view. हलवण्यासाठी drag करा, zoom साठी pinch करा किंवा plus, minus दाबा. Keyboard वर arrow keys वापरा, फिरवण्यासाठी Shift धरा. सर्व plots ची यादी शोधा मध्ये आहे.')} />
      {caption && <p role="status" className="over-map wide-sm pointer-events-none absolute inset-x-6 bottom-[calc(env(safe-area-inset-bottom)+112px)] mx-auto max-w-md animate-reveal-up text-balance text-center text-[20px] leading-snug text-white">{t(caption.en, caption.mr)}</p>}
      {credit && !caption && (
        <p className="over-map pointer-events-none absolute right-3 z-10 max-w-[70%] text-right text-[10px] leading-tight text-white" style={{ bottom: 'calc(var(--chrome-bottom, 96px) + 6px)' }}>
          {(homes || soloHome) && <span className="block pb-0.5 text-[12px] font-medium">{t('Sample homes, to show scale', 'घरे फक्त नमुना म्हणून')}</span>}
          {credit.google && <span className="block text-[14px] font-medium">Google Maps</span>}{credit.text}
        </p>
      )}
    </div>
  );
}
