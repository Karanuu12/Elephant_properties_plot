import { BUILDER } from '@/config/project';
import { Phone, Mail, Globe, MapPin } from 'lucide-react';

export default function BuilderFooter() {
  return (
    <footer className="border-t border-hairline bg-surface px-6 py-8 text-[14px] leading-relaxed text-charcoal">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={BUILDER.logo} alt={`${BUILDER.name} logo`} className="h-10 w-auto" />
        <div>
          <p className="font-display text-[20px] font-light leading-tight">{BUILDER.name}</p>
          {(() => { const sub = [BUILDER.tagline, BUILDER.customers].filter(Boolean).join(' · '); return sub ? <p className="text-[12px] text-slate">{sub}</p> : null; })()}
        </div>
      </div>
      <div className="mt-6 grid gap-2">
        {BUILDER.phoneDisplay && <a href={BUILDER.phoneHref} className="flex min-h-11 items-center gap-2.5"><Phone size={16} strokeWidth={1.5} /> {BUILDER.phoneDisplay}</a>}
        {BUILDER.email && <a href={`mailto:${BUILDER.email}`} className="flex min-h-11 items-center gap-2.5 break-all"><Mail size={16} strokeWidth={1.5} /> {BUILDER.email}</a>}
        <a href={BUILDER.mapsQuery} target="_blank" rel="noreferrer" className="flex min-h-11 items-start gap-2.5"><MapPin size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" /> <span>{BUILDER.address}</span></a>
        {BUILDER.website && <a href={BUILDER.website} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2.5"><Globe size={16} strokeWidth={1.5} /> {BUILDER.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a>}
      </div>
      <p className="mt-6 border-t border-hairline pt-4 text-[12px] leading-relaxed text-slate">
        © {new Date().getFullYear()} {BUILDER.name}. {BUILDER.project.sanctionRef}. Images are architectural visualisations unless labelled as site photographs. Availability shown as sample data must be confirmed with the developer. This website does not constitute a confirmed reservation.
      </p>
      <p className="mt-1 text-[12px] text-slate">{BUILDER.credit}</p>
    </footer>
  );
}
