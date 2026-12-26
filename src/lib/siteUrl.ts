/** The site's public address, set when it is built. Search engines and link previews need full addresses. */
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, '') || undefined;
export const canonical = (path: string) => (SITE_URL ? { canonical: path } : undefined);
