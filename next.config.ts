import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

const shared: NextConfig = { reactStrictMode: true, devIndicators: false };

// The live site is a folder of static files (out/) plus a small Worker for /api. Its headers and redirects are in
// public/_headers and public/_redirects. In development, files ending in .dev.ts stand in for the Worker.
if (process.env.NODE_ENV === 'production' && !process.env.NEXT_PUBLIC_SITE_URL) console.warn('NEXT_PUBLIC_SITE_URL is not set: link previews, the sitemap and canonical links need the public address (see DEPLOY.md).');

export default (phase: string): NextConfig => (phase === PHASE_DEVELOPMENT_SERVER
  ? { ...shared, pageExtensions: ['dev.ts', 'tsx', 'ts'], redirects: async () => [{ source: '/projects/:slug', destination: '/', permanent: false }] }
  : { ...shared, output: 'export' });
