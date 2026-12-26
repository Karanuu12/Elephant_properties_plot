'use client';
import { useT } from '@/lib/i18n';
import { SocialLinks } from '@/components/ui/ui';
import { BUILDER } from '@/config/project';
import { LOGO } from '@/lib/brand';
import { Phone, Mail, Globe, MapPin } from 'lucide-react';

export default function BuilderFooter() {
  const t = useT();
  return (
    <footer className="on-brand bg-brand px-5 py-8 lg:px-7 text-[14px] leading-relaxed text-white">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img loading="lazy" {...LOGO.builder} alt={`${BUILDER.name} logo`} className="h-12 w-auto brightness-0 invert" />
        <div>
          {(() => { const sub = [BUILDER.tagline, BUILDER.customers].filter(Boolean).join(' · '); return sub ? <p className="text-[13px] text-white/90">{sub}</p> : null; })()}
        </div>
      </div>
      <div className="mt-6 grid gap-2">
        {BUILDER.phoneDisplay && <a href={BUILDER.phoneHref} className="flex min-h-11 items-center gap-2.5"><Phone size={16} strokeWidth={1.5} /> {BUILDER.phoneDisplay}</a>}
        {BUILDER.email && <a href={`mailto:${BUILDER.email}`} className="flex min-h-11 items-center gap-2.5 break-all"><Mail size={16} strokeWidth={1.5} /> {BUILDER.email}</a>}
        <a href={BUILDER.mapsQuery} target="_blank" rel="noreferrer" className="flex min-h-11 items-start gap-2.5"><MapPin size={16} strokeWidth={1.5} className="mt-0.5 shrink-0" /> <span>{BUILDER.address}</span></a>
        {BUILDER.website && <a href={BUILDER.website} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2.5"><Globe size={16} strokeWidth={1.5} /> {BUILDER.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a>}
      </div>
      <SocialLinks className="mt-4" />
      <p className="mt-6 border-t border-white/25 pt-4 text-[13px] leading-relaxed text-white/90">
        © {new Date().getFullYear()} {BUILDER.name}. {BUILDER.project.sanctionRef}. {t('Homes and trees shown in 3D are samples. Availability is sample data and must be confirmed with the developer. Nothing on this site reserves a plot.', '3D मधील घरे आणि झाडे नमुना आहेत. Availability sample आहे, developer कडून confirm करा. या website वरून plot book होत नाही.')}
      </p>
      <p className="mt-1 text-[13px] text-white/90">{BUILDER.credit}</p>
    </footer>
  );
}
