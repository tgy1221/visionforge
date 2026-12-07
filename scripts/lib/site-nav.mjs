// The one navigation every page carries. Hrefs are site-root relative; blog pages prefix "../".
import { MAIN_PAGES, BLOG_PAGES } from './site-pages.mjs';

export const BAR = [
  ['Small business', 'small-business.html'], ['Clinics', 'clinics.html'], ['Sellers', 'sellers.html'],
  ['Factories', 'factories.html'], ['AI ads', 'ai-ads.html'], ['About', 'about.html'],
];
// Shown in the bar from 1280 px (class bar-xl).
export const BAR_XL = [['Blog', 'blog/index.html']];
export const MENU_EXTRA = [
  ['Interactive 3D', 'interactive-3d.html'], ['3D & 4D', '3d-4d.html'], ['Physical AI', 'physical-ai.html'],
];
// privacy.html keeps its own small language-switch nav.
export const NAV_PAGES = [...MAIN_PAGES.filter((p) => p !== 'privacy.html'), ...BLOG_PAGES];
