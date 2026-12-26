const Bar = ({ className }: { className: string }) => <div className={`animate-pulse rounded-control bg-mist ${className}`} />;
export default function PageSkeleton({ variant = 'plot' }: { variant?: 'plot' | 'simple' }) {
  if (variant === 'simple') return <main className="mx-auto grid max-w-md gap-4 px-6 py-12" aria-busy="true" aria-label="Loading"><Bar className="h-9 w-48" /><Bar className="h-12" /><Bar className="h-12" /></main>;
  return (
    <main className="min-h-[100dvh] bg-surface lg:grid lg:grid-cols-[1fr_460px]" aria-busy="true" aria-label="Loading">
      <div className="h-[46dvh] min-h-[300px] animate-pulse bg-[#dfe6d6] lg:h-[100dvh]" />
      <div className="grid content-start gap-3 px-5 pt-6 lg:px-7"><Bar className="h-10 w-40" /><Bar className="h-6 w-56" /><Bar className="h-11" /><Bar className="h-48" /></div>
    </main>
  );
}
