'use client';
import { useEffect, useRef } from 'react';
import { Minus, Plus } from 'lucide-react';
import FullscreenButton from '@/components/ui/FullscreenButton';
import { useT } from '@/lib/i18n';
import { stage } from './SiteStage';

/** One-finger alternative to twisting and tilting: drag the compass. Tap it to face north. */
export default function MapControls({ zoom }: { zoom: boolean }) {
  const t = useT(), needle = useRef<SVGGElement>(null), drag = useRef<{ x: number; y: number; far: boolean } | null>(null);
  useEffect(() => {
    const f = () => needle.current?.setAttribute('transform', `rotate(${(-(stage.engine?.heading ?? 0) * 180) / Math.PI} 24 24)`);
    stage.frame.add(f); f(); return () => { stage.frame.delete(f); };
  }, []);
  const turn = (a: number, b: number) => stage.engine?.turn(a, b);
  return (
    <div className="absolute right-3 z-20 flex flex-col items-center gap-2 sm:right-5" style={{ bottom: 'calc(var(--chrome-bottom, 110px) + 34px)' }}>
      <button aria-label={t('Compass. Drag to turn and tilt the map, or use the arrow keys. Tap to face north.', 'Compass. Map फिरवण्यासाठी drag करा किंवा arrow keys वापरा. उत्तर दिशेसाठी tap करा.')} title={t('Drag to turn and tilt. Tap for north.', 'फिरवण्यासाठी drag करा. उत्तर दिशेसाठी tap करा.')}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY, far: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.far && Math.hypot(dx, dy) < 5) return; d.far = true; d.x = e.clientX; d.y = e.clientY; turn(dx * 0.011, -dy * 0.008); }}
        onPointerUp={() => setTimeout(() => { drag.current = null; })} onPointerCancel={() => { drag.current = null; }}
        onClick={() => { if (!drag.current?.far) stage.engine?.faceNorth(); }}
        onKeyDown={(e) => { const k = ({ ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] } as Record<string, [number, number]>)[e.key]; if (k) { e.preventDefault(); turn(...k); } }}
        className="touch-none rounded-full bg-surface shadow-float active:scale-95">
        <svg width="48" height="48" viewBox="0 0 48 48" aria-hidden><circle cx="24" cy="24" r="20.5" fill="none" stroke="#f0d9e7" strokeWidth="1.5" /><g ref={needle}><path d="M24 10 29 24H19Z" fill="#bd1a8d" /><path d="M24 38 19 24h10Z" fill="#dcbfd0" /></g></svg>
      </button>
      <div className={`${zoom ? 'flex' : 'hidden sm:flex short:hidden'} flex-col overflow-hidden rounded-control bg-surface shadow-float`}>
        <button aria-label={t('Zoom in', 'Zoom in')} onClick={() => stage.engine?.zoom(0.62)} className="flex h-11 w-11 items-center justify-center hover:bg-mist"><Plus size={18} /></button>
        <button aria-label={t('Zoom out', 'Zoom out')} onClick={() => stage.engine?.zoom(1.6)} className="flex h-11 w-11 items-center justify-center border-t border-hairline hover:bg-mist"><Minus size={18} /></button>
        <FullscreenButton className="hidden border-t border-hairline hover:bg-mist sm:flex" />
      </div>
    </div>
  );
}
