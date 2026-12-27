import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

const { VERCEL, VERCEL_PROJECT_PRODUCTION_URL, NEXT_PUBLIC_SITE_URL, NODE_ENV } = process.env;
const site = NEXT_PUBLIC_SITE_URL || (VERCEL && VERCEL_PROJECT_PRODUCTION_URL ? `https://${VERCEL_PROJECT_PRODUCTION_URL}` : '');
const shared: NextConfig = { reactStrictMode: true, devIndicators: false, env: { NEXT_PUBLIC_SITE_URL: site } }, redirects = async () => [{ source: '/projects/:slug', destination: '/', permanent: false }];
if (NODE_ENV === 'production' && !site) console.warn('NEXT_PUBLIC_SITE_URL is not set: link previews, the sitemap and canonical links need the public address (see DEPLOY.md).');

// Three ways to run, one shared API (src/server/api.ts):
//   npm run dev        route.dev.ts answers /api, changes go to a file on this computer
//   Vercel             route.vercel.ts answers /api, changes go to Upstash Redis
//   Cloudflare, other  static files in out/, worker/index.ts answers /api; headers and redirects are in public/_headers and _redirects
const onVercel: NextConfig = {
  ...shared, redirects, pageExtensions: ['vercel.ts', 'tsx', 'ts'],
  headers: async () => [
    { source: '/:path*', headers: [['X-Content-Type-Options', 'nosniff'], ['Referrer-Policy', 'strict-origin-when-cross-origin'], ['X-Frame-Options', 'SAMEORIGIN'], ['Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()']].map(([key, value]) => ({ key, value })) },
    { source: '/admin', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
  ],
};
export default (phase: string): NextConfig => (phase === PHASE_DEVELOPMENT_SERVER ? { ...shared, redirects, pageExtensions: ['dev.ts', 'tsx', 'ts'] } : VERCEL ? onVercel : { ...shared, output: 'export' });
