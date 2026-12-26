import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import localFont from 'next/font/local';
import Toaster from '@/components/ui/Toaster';
import { SITE_URL } from '@/lib/siteUrl';
import './globals.css';

const font = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-body', display: 'swap' });
// Marathi letters only, 1/5 of the full font's size: scripts/build-font.py.
const marathi = localFont({
  src: [{ path: '../assets/anek-devanagari-regular.woff2', weight: '400 599' }, { path: '../assets/anek-devanagari-bold.woff2', weight: '600 900' }],
  variable: '--font-marathi', display: 'swap', adjustFontFallback: false, declarations: [{ prop: 'unicode-range', value: 'U+0900-097F, U+200C-200D, U+25CC' }],
});
// Runs before the first paint: a shared plot link goes straight to the map, without a glimpse of the welcome page.
const early = "if(location.pathname==='/'&&/[?&]plot=/.test(location.search))document.documentElement.setAttribute('data-entered','')";

export const metadata: Metadata = {
  ...(SITE_URL ? { metadataBase: new URL(SITE_URL) } : {}),
  title: { default: 'स्वप्न नगरी (Swapna Nagari) by Elephant Properties: plots in Solapur', template: '%s | Swapna Nagari, Elephant Properties' },
  description: 'See all 121 plots of Swapna Nagari in 3D on the satellite map. Gat No. 102/1/C and 102/1/D, Degaon, North Solapur.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#bd1a8d' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="mr" className={`${font.variable} ${marathi.variable}`} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: early }} /></head><body>{children}<Toaster /></body></html>;
}
