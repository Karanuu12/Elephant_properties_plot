'use client';
import { useEffect } from 'react';
import { hydrateLang, useStore } from '@/store/experience';

export default function Toaster() {
  const toast = useStore(s => s.toast);
  useEffect(hydrateLang, []);
  return (
    <div role="status" style={{ bottom: 'calc(max(var(--chrome-bottom, 0px), 20px) + 14px)' }} className="pointer-events-none fixed inset-x-0  z-[80] flex justify-center px-4">
      {toast && <p className="animate-reveal-up max-w-sm text-balance rounded-control bg-ink px-5 py-3 text-center text-[14px] font-medium shadow-float text-surface">{toast}</p>}
    </div>
  );
}
