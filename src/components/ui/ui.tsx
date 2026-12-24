import React from 'react';
import { X } from 'lucide-react';

export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return <span className={`load-line block ${className}`} role="status" aria-label="Loading" />;
}
export function WhatsAppBadge({ className = 'h-7 w-7' }: { className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden ${className}`} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/whatsapp-logo.png" alt="" className="h-full w-full object-contain" />
    </span>
  );
}
export function WhatsAppLink({ href, children, className = '' }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={`btn-primary btn-whatsapp gap-2 px-4 ${className}`}>
      {children}
    </a>
  );
}
export function PrimaryButton({ children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className={`btn-primary px-4 ${p.className ?? ''}`}>{children}</button>;
}
export function SecondaryButton({ children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className={`btn-secondary px-2 ${p.className ?? ''}`}>{children}</button>;
}
export function TextButton({ children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className={`min-h-11 px-1 text-[13px] tracking-[.08em] uppercase text-charcoal border-b border-hairline hover:border-accent transition-colors duration-fast ${p.className ?? ''}`}>{children}</button>;
}
export function IconButton({ label, children, ...p }: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...p} aria-label={label} title={label}
      className={`flex h-11 w-11 shrink-0 items-center justify-center bg-transparent text-charcoal ${p.className ?? ''}`}>
      {children}
    </button>
  );
}
export function Sheet({ title, onClose, children, tall }: { title: string; onClose: () => void; children: React.ReactNode; tall?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" className="absolute inset-0 bg-ink/25 animate-quiet-fade" onClick={onClose} />
      <div className={`relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-sheet bg-surface shadow-sheet animate-sheet-rise sm:max-w-lg ${tall ? 'h-[92dvh] sm:h-[640px]' : ''}`}>
        <div className="flex justify-center pt-3"><span className="sheet-handle" /></div>
        <div className="flex items-center justify-between border-b border-hairline px-6 pb-4 pt-5">
          <h2 className="font-display text-[28px] font-light leading-none tracking-tight">{title}</h2>
          <IconButton label={`Close ${title}`} onClick={onClose}><X size={18} strokeWidth={1.5} /></IconButton>
        </div>
        <div className="overflow-y-auto px-6 py-6 pb-[calc(env(safe-area-inset-bottom)+24px)]">{children}</div>
      </div>
    </div>
  );
}
export function Chip({ active, children, onClick }: { active?: boolean; children: React.ReactNode; onClick: () => void }) {
  return <button onClick={onClick} aria-pressed={!!active} className={`chip-line px-4 ${active ? 'active' : ''}`}>{children}</button>;
}
export const labelCls = 'label-caps';
