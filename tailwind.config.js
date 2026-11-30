// Single Tailwind theme for every page. Pinned to tailwindcss 3.4.17.
// Colours come from scripts/lib/tokens.mjs (also checked for contrast by a unit test).
// MIGRATION: the old ink-950..700 / accent / amber / display / serif entries stay
// only until every page is rebuilt; Task 14 of the redesign plan removes them.
import { colors } from './scripts/lib/tokens.mjs';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./*.html', './blog/**/*.html', './assets/**/*.js'],
  theme: {
    extend: {
      colors: {
        ...colors,
        ink: { DEFAULT: colors.ink, 2: colors['ink-2'], 950: '#0A0F1E', 900: '#0F1729', 800: '#1A2238', 700: '#212B45' },
        accent: { 50: '#EFF6FF', 400: '#60A5FA', 500: '#3B82F6', 600: '#2563EB' },
        amber: { 400: '#FBBF24', 500: '#F59E0B' },
      },
      fontFamily: {
        sans: ['Archivo', 'system-ui', 'sans-serif'],
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
        serif: ['Newsreader', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
};
