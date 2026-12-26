// Campaign artwork. Imported, so every file gets a fingerprint in its name and phones can keep it for good.
import small from '@/assets/ambassador-720.webp';
import large from '@/assets/ambassador-1160.webp';
import white from '@/assets/swapna-nagari-white.png';
import magenta from '@/assets/swapna-nagari-magenta.png';
import builder from '@/assets/elephant-properties-logo.png';
import instagram from '@/assets/instagram.png';
import facebook from '@/assets/facebook.png';

export const AMBASSADOR = { src: small.src, srcSet: `${small.src} 720w, ${large.src} 1160w`, width: large.width, height: large.height };
const image = ({ src, width, height }: { src: string; width: number; height: number }) => ({ src, width, height });
export const LOGO = { white: image(white), magenta: image(magenta), builder: image(builder) };
export const SOCIAL_ICON: Record<string, string> = { Instagram: instagram.src, Facebook: facebook.src };
