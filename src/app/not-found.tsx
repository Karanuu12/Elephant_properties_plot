import type { Metadata } from 'next';
import Link from 'next/link';
import { T } from '@/lib/i18n';
import { LOGO } from '@/lib/brand';
import { BUILDER } from '@/config/project';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-6 py-10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img loading="lazy" {...LOGO.magenta} alt="स्वप्न नगरी" className="h-28 w-auto self-start" />
      <h1 className="mt-10 wide text-[34px]"><T en="We can’t find that page" mr="हे page सापडले नाही" /></h1>
      <p className="mt-4 text-[16px] text-slate"><T en="The link may be old or mistyped. Call us and we’ll help you find it." mr="Link जुनी किंवा चुकीची असू शकते. आम्हाला call करा, आम्ही मदत करू." /></p>
      <Link href="/" className="btn-primary mt-8"><T en="Open the map" mr="Map उघडा" /></Link>
      <a href={BUILDER.phoneHref} className="btn-secondary mt-3"><T en="Call" mr="Call करा:" /> {BUILDER.phoneDisplay}</a>
    </main>
  );
}
