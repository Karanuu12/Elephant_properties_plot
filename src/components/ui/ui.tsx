'use client';
import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { BUILDER, squareMetres, type Plot } from '@/config/project';
import { SOCIAL_ICON } from '@/lib/brand';
import { useT, type Translate } from '@/lib/i18n';

export const labelCls = 'label-caps';

export function WhatsAppIcon({ size = 18 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.96L2 22l5.2-1.5A9.93 9.93 0 1 0 12.04 2Zm0 1.8a8.12 8.12 0 1 1-4.15 15.1l-.3-.18-3.02.87.86-2.95-.2-.31A8.12 8.12 0 0 1 12.04 3.8Zm-3.2 3.98c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1s.9 2.43 1.03 2.6c.13.17 1.75 2.8 4.32 3.8 2.14.85 2.57.68 3.04.64.46-.04 1.5-.61 1.7-1.2.21-.6.21-1.1.15-1.21-.06-.1-.23-.17-.48-.3-.25-.12-1.5-.73-1.72-.82-.23-.08-.4-.12-.57.13-.16.25-.65.82-.8.98-.14.17-.29.19-.54.06-.25-.12-1.06-.39-2.02-1.24a7.5 7.5 0 0 1-1.4-1.73c-.14-.25-.01-.39.11-.51.12-.11.25-.3.38-.44.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.12-.56-1.36-.77-1.86-.2-.48-.41-.42-.56-.43h-.55Z" /></svg>;
}
/** The one main action on every surface. */
export function WhatsAppLink({ href, children, className = '' }: { href: string; children: React.ReactNode; className?: string }) {
  return <a href={href} target="_blank" rel="noreferrer" className={`btn-primary px-4 ${className}`}><WhatsAppIcon />{children}</a>;
}
type Btn = React.ButtonHTMLAttributes<HTMLButtonElement>;
export const PrimaryButton = ({ children, className = '', ...p }: Btn) => <button {...p} className={`btn-primary px-4 ${className}`}>{children}</button>;
export const SecondaryButton = ({ children, className = '', ...p }: Btn) => <button {...p} className={`btn-secondary px-4 ${className}`}>{children}</button>;
export const TextButton = ({ children, className = '', ...p }: Btn) => <button {...p} className={`inline-flex min-h-11 items-center gap-1.5 px-1 text-[15px] font-semibold text-accent underline-offset-4 hover:underline ${className}`}>{children}</button>;
export function IconButton({ label, children, className = '', ...p }: { label: string } & Btn) {
  return <button {...p} aria-label={label} title={label} className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-mist text-ink transition-colors duration-fast hover:bg-stone-line ${className}`}>{children}</button>;
}
export const Chip = ({ active, children, onClick }: { active?: boolean; children: React.ReactNode; onClick: () => void }) => <button onClick={onClick} aria-pressed={!!active} className="chip-line px-4">{children}</button>;

/** Dialog behaviour: focus moves in and is kept in, Escape or the phone's Back button closes it, and focus returns afterwards. */
export function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null), close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null, el = ref.current!; el.focus({ preventScroll: true });
    const Watcher = (window as unknown as { CloseWatcher?: new () => { onclose: (() => void) | null; destroy(): void } }).CloseWatcher;
    let watcher: InstanceType<NonNullable<typeof Watcher>> | undefined; try { watcher = Watcher && new Watcher(); if (watcher) watcher.onclose = () => close.current(); } catch { /* older browsers: Escape below */ }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !watcher) { e.preventDefault(); close.current(); }
      if (e.key !== 'Tab') return;
      const all = [...el.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea')].filter((n) => n.offsetParent), first = all[0], last = all.at(-1), at = document.activeElement;
      if (e.shiftKey && (at === first || at === el)) { e.preventDefault(); last?.focus(); } else if (!e.shiftKey && at === last) { e.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); watcher?.destroy(); before?.focus?.({ preventScroll: true }); };
  }, []);
  return ref;
}

export function Sheet({ title, onClose, children, tall, footer }: { title: string; onClose: () => void; children: React.ReactNode; tall?: boolean; footer?: React.ReactNode }) {
  const ref = useDialog(onClose), t = useT();
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 animate-quiet-fade bg-ink/45" onClick={onClose} aria-hidden />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`relative flex max-h-[90dvh] w-full animate-sheet-rise flex-col overflow-hidden rounded-t-sheet bg-surface shadow-sheet outline-none sm:max-w-lg sm:rounded-sheet ${tall ? 'h-[90dvh] sm:h-[660px]' : ''}`}>
        <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
          <h2 className="wide text-[24px]">{title}</h2>
          <IconButton label={t(`Close ${title}`, `${title} बंद करा`)} onClick={onClose}><X size={18} /></IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-6 pt-2 sm:px-6">{children}</div>
        {footer && <div className="flex items-center gap-3 border-t border-hairline px-5 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3.5 sm:px-6">{footer}</div>}
      </div>
    </div>
  );
}
/** Two or three choices in one control. */
export function Segmented<T extends string>({ label, value, options, onChange, className = '' }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={`flex rounded-control bg-mist p-1 ${className}`}>
      {options.map(([v, text]) => <button key={v} onClick={() => onChange(v)} aria-pressed={v === value} className={`min-h-10 flex-1 whitespace-nowrap rounded-[9px] px-2.5 text-[14px] font-semibold transition-colors duration-fast ${v === value ? 'bg-brand text-white' : 'text-ink hover:bg-stone-line'}`}>{text}</button>)}
    </div>
  );
}
/** Availability as shown to visitors. */
export const statusText = (s: Plot['status'], t: Translate) => ({ available: '✅ Available', reserved: 'Booked', sold: '❌ Sold', not_released: t('Not released', 'अजून release नाही'), unknown: t('Status to be confirmed', 'Status confirm करणे बाकी') })[s];
export const BookedNote = ({ status, className = '' }: { status: Plot['status']; className?: string }) => (status === 'reserved' ? <p className={`font-semibold text-reserved ${className}`}>Oops, already booked😓</p> : null);
/** Square feet, with square metres small in brackets. */
export function Area({ plot }: { plot: Plot }) {
  const t = useT(); if (!plot.areaSqFt) return <>{t('Area to be confirmed', 'Area confirm करणे बाकी')}</>;
  return <span className="whitespace-nowrap">{plot.areaSqFt.toLocaleString('en-IN')} sq ft <span className="text-[.76em] font-normal text-slate">({squareMetres(plot)} sq m)</span></span>;
}
export function SocialLinks({ className = '' }: { className?: string }) {
  return <div className={`flex gap-3 ${className}`}>{(BUILDER.social as { name: string; icon: string; url: string }[]).map((s) => (
    // eslint-disable-next-line @next/next/no-img-element
    <a key={s.name} href={s.url} target="_blank" rel="noreferrer" aria-label={s.name} title={s.name} className="block h-12 w-12 shrink-0 transition-transform duration-fast active:scale-95"><img src={SOCIAL_ICON[s.name]} alt="" width={48} height={48} className="h-12 w-12" /></a>))}</div>;
}
export const statusTone = (s: string) => (s === 'available' ? 'text-avail' : s === 'reserved' ? 'text-reserved' : 'text-slate');
