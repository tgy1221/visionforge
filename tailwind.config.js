// Single Tailwind theme for every page. Pinned to tailwindcss 3.4.17.
// Colours come from scripts/lib/tokens.mjs (also checked for contrast by a unit test);
// shared components and motion live in src/tailwind.css.
import { colors } from './scripts/lib/tokens.mjs';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./*.html', './blog/**/*.html', './assets/**/*.js'],
  theme: {
    extend: {
      colors: {
        ...colors,
        ink: { DEFAULT: colors.ink, 2: colors['ink-2'] },
      },
      fontFamily: {
        sans: ['Archivo', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
};
