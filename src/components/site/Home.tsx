'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { preconnect } from 'react-dom';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { PLOT_BY_ID, PLOT_BY_STR_ID } from '@/config/project';
import { useStore, hydrateLists } from '@/store/experience';
import { loadChanges } from '@/lib/applyOverrides';
import SiteStage, { stage } from '@/components/site/SiteStage';
import Welcome from '@/components/site/Welcome';
import { useT } from '@/lib/i18n';
import Loading from '@/components/site/Loading';
import TopBar from '@/components/site/TopBar';
import Toolbar from '@/components/site/Toolbar';
import MapControls from '@/components/site/MapControls';
import PlotCard from '@/components/site/PlotCard';
import SideLabels from '@/components/site/SideLabels';

const Nearby = dynamic(() => import('@/components/site/Nearby'), { ssr: false });
const Sheets = dynamic(() => import('@/components/plots/Sheets'), { ssr: false });

const plotInUrl = () => { const v = new URLSearchParams(location.search).get('plot'), p = v && (PLOT_BY_STR_ID.get(v) ?? PLOT_BY_ID.get(Number(v))); return p ? p.id : null; };

/** Keeps the open plot in the address, so it can be shared and the phone's Back button closes it. */
function usePlotInUrl() {
  useLayoutEffect(() => {
    let pushed = false; const { select } = useStore.getState(), first = plotInUrl(); if (first) select(first); else if (useStore.getState().selectedId) select(null);
    const off = useStore.subscribe((s, o) => {
      if (s.selectedId === o.selectedId || s.selectedId === plotInUrl()) return;
      if (!s.selectedId) { if (pushed) { pushed = false; history.back(); } else history.replaceState(null, '', location.pathname); return; }
      const url = `${location.pathname}?plot=${s.selectedId}`; if (plotInUrl()) history.replaceState(null, '', url); else { pushed = true; history.pushState(null, '', url); }
    });
    const back = () => { const id = plotInUrl(); if (!id) pushed = false; if (id !== useStore.getState().selectedId) select(id); };
    window.addEventListener('popstate', back); return () => { off(); window.removeEventListener('popstate', back); };
  }, []);
}

/** Tells the 3D view which part of the screen the bars and cards leave free. */
function useInsets(root: React.RefObject<HTMLElement | null>, key: string) {
  useEffect(() => {
    const el = root.current!, measure = () => {
      const W = el.clientWidth, H = el.clientHeight, i = { top: 0, right: 0, bottom: 0, left: 0 };
      const title = el.querySelector<HTMLElement>('[data-title]'), top = el.querySelector<HTMLElement>('[data-top]'); i.top = title?.offsetHeight ? title.offsetTop + title.offsetHeight : top?.offsetHeight ?? 0;
      let card = false;
      el.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => {
        if (p.dataset.more) { card = true; Object.assign(i, { bottom: stage.insets.bottom, left: stage.insets.left }); return; } // reading the details: leave the view alone
        if (p.dataset.panel === 'card' && p.offsetWidth < W * 0.7) { i.left = p.offsetLeft + p.offsetWidth; card = true; } else i.bottom = Math.max(i.bottom, H - p.offsetTop);
      });
      stage.insets = i; document.documentElement.style.setProperty('--chrome-bottom', `${card && i.left ? 0 : i.bottom}px`); stage.engine?.setInsets(i);
    };
    const watch = new ResizeObserver(measure), look = () => { watch.disconnect(); watch.observe(el); el.querySelectorAll('[data-panel],[data-title]').forEach((p) => watch.observe(p)); measure(); }, added = new MutationObserver(look);
    added.observe(el, { childList: true }); look(); // the Nearby panel arrives a moment later
    return () => { watch.disconnect(); added.disconnect(); document.documentElement.style.removeProperty('--chrome-bottom'); };
  }, [root, key]);
}

export default function Home() {
  preconnect(process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY ? 'https://tile.googleapis.com' : 'https://services.arcgisonline.com', { crossOrigin: 'anonymous' }); // the satellite pictures
  const root = useRef<HTMLElement>(null), router = useRouter(), [progress, setProgress] = useState(0.02), [, redraw] = useState(0), [hint, setHint] = useState(false);
  const t = useT(), { entered, ready, failed, selectedId, sheet, mode, view, touring, intro, filterIds, hoveredId } = useStore(), plot = selectedId ? PLOT_BY_STR_ID.get(selectedId) : null;
  usePlotInUrl(); useInsets(root, [selectedId, mode, touring, intro, !!filterIds, ready].join());
  useEffect(() => {
    hydrateLists(); void loadChanges(); const update = () => redraw((v) => v + 1); window.addEventListener('plots-updated', update);
    const key = (e: KeyboardEvent) => { const s = useStore.getState(); if (e.key === 'Escape' && !s.sheet) { if (s.touring) s.setTouring(false); else if (s.selectedId) s.select(null); } };
    window.addEventListener('keydown', key); return () => { window.removeEventListener('plots-updated', update); window.removeEventListener('keydown', key); };
  }, []);
  // Show how to move around once per device, after the camera has landed.
  useEffect(() => {
    if (!entered || !ready || failed || !matchMedia('(pointer: coarse)').matches) return; try { if (localStorage.getItem('plotsell-hint')) return; } catch { return; }
    const a = setTimeout(() => setHint(true), 3000), b = setTimeout(() => setHint(false), 11000); return () => { clearTimeout(a); clearTimeout(b); };
  }, [entered, ready, failed]);
  useEffect(() => { if (hint && (!intro || sheet)) { setHint(false); try { localStorage.setItem('plotsell-hint', '1'); } catch {} } }, [hint, intro, sheet]);
  const hovered = !plot && hoveredId ? PLOT_BY_STR_ID.get(hoveredId) : null;

  return (
    <main ref={root} className="relative h-[100dvh] overflow-hidden bg-[#f6e9f1]">
      <Welcome />
      <Loading progress={progress} done={ready} />
      <SiteStage onProgress={setProgress} onAmenity={(id) => router.push(`/amenity/${id}`)} />
      {plot && !failed && <SideLabels key={plot.id} plot={plot} view={view} />}
      <TopBar />
      {mode === 'nearby' && !failed && <Nearby />}
      {!failed && !touring && <MapControls zoom={mode === 'nearby'} />}
      {mode === 'plots' && !plot && <Toolbar />}
      {plot && <PlotCard plot={plot} />}
      {hint && !plot && <p className="over-map pointer-events-none absolute inset-x-0 z-10 animate-reveal-up text-center text-[15px] font-semibold text-white" style={{ bottom: 'calc(var(--chrome-bottom, 140px) + 46px)' }}>{t('Drag to move. Pinch to zoom.', 'Map drag करा, pinch करून zoom करा.')}<br />{t('Twist two fingers to turn.', 'दोन बोटांनी फिरवा.')}</p>}
      {hovered && <p className="chip-num pointer-events-none absolute bottom-5 left-5 z-10 hidden rounded-control bg-surface px-3 py-2 text-[14px] shadow-float lg:block"><strong>Plot {hovered.plotNumber}</strong> {hovered.areaSqFt?.toLocaleString('en-IN')} sq ft</p>}
      {sheet && <Sheets plot={plot ?? null} />}
    </main>
  );
}
