import type { Metadata } from 'next';
import { Cormorant_Garamond, Manrope } from 'next/font/google';
import './globals.css';

const serif = Cormorant_Garamond({ subsets: ['latin'], weight: ['300', '400', '500'], variable: '--font-cormorant', display: 'swap' });
const sans = Manrope({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-manrope', display: 'swap' });

export const metadata: Metadata = {
  title: 'Elephant Properties Layout, Degaon — Interactive Masterplan',
  description: 'Interactive masterplan for Elephant Properties residential layout at Gat No. 102/1/C & 102/1/D, Degaon, North Solapur.',
};
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' as const };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${serif.variable} ${sans.variable}`}><body>{children}</body></html>;
}
