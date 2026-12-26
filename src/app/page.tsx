import type { Metadata } from 'next';
import Home from '@/components/site/Home';
import { canonical } from '@/lib/siteUrl';

export const metadata: Metadata = { alternates: canonical('/') };
export default function Page() { return <Home />; }
