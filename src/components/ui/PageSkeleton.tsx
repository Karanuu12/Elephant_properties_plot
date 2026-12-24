import { Spinner } from '@/components/ui/ui';

export default function PageSkeleton({ variant = 'plot' }: { variant?: 'plot' | 'map' | 'simple' }) {
  if (variant === 'simple') {
    return (
      <main className="mx-auto max-w-md px-6 py-12" aria-busy="true">
        <div className="h-8 animate-pulse rounded-control bg-ivory-2" />
        <div className="mt-4 h-12 animate-pulse rounded-control bg-ivory-2" />
        <div className="mt-3 h-12 animate-pulse rounded-control bg-ivory-2" />
        <p className="mt-6 flex items-center gap-2 text-sm text-muted"><Spinner className="h-px w-24" /> Loading…</p>
      </main>
    );
  }
  if (variant === 'map') {
    return (
      <main className="relative h-[100dvh] overflow-hidden bg-background" aria-busy="true">
        <div className="absolute inset-0 animate-pulse bg-ivory-2" />
        <div className="absolute inset-x-0 top-0"><div className="load-line" /></div>
        <p className="absolute inset-0 grid place-items-center text-[12px] tracking-[.14em] uppercase text-slate">Loading masterplan</p>
      </main>
    );
  }
  return (
    <main className="flex h-[100dvh] flex-col bg-surface lg:flex-row" aria-busy="true">
      <div className="relative min-h-0 flex-1 animate-pulse bg-ivory-2">
        <div className="absolute inset-x-0 top-0"><div className="load-line" /></div>
      </div>
      <div className="shrink-0 px-6 py-5 lg:w-[35%] lg:max-w-[440px]">
        <div className="h-6 w-24 animate-pulse rounded-control bg-ivory-2" />
        <div className="mt-4 h-10 w-40 animate-pulse rounded-control bg-ivory-2" />
        <div className="mt-3 h-12 animate-pulse rounded-control bg-ivory-2" />
        <div className="mt-3 h-24 animate-pulse rounded-control bg-ivory-2" />
      </div>
    </main>
  );
}
