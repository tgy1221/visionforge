// Single Tailwind theme for every page. This replaces the per-page
// `tailwind.config = {...}` blocks the Play CDN used to read in the browser.
// Pinned to tailwindcss 3.4.17 — the exact version cdn.tailwindcss.com served —
// so compiled output matches what visitors saw before the migration.
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './404.html', './blog/**/*.html'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#0A0F1E', 900: '#0F1729', 800: '#1A2238', 700: '#212B45' },
        accent: { 50: '#EFF6FF', 400: '#60A5FA', 500: '#3B82F6', 600: '#2563EB' },
        amber: { 400: '#FBBF24', 500: '#F59E0B' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
};
