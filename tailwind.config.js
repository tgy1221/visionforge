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
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
        // No monospace on the site any more: font-mono is Inter with tabular figures (see src/tailwind.css).
        mono: ['Inter', 'system-ui', 'sans-serif'],
      },
      // One step up site-wide (2026-12-06): small text was hard to read.
      fontSize: {
        xs: ['0.875rem', { lineHeight: '1.25rem' }],
        sm: ['1rem', { lineHeight: '1.5rem' }],
        base: ['1.125rem', { lineHeight: '1.75rem' }],
        lg: ['1.25rem', { lineHeight: '1.75rem' }],
      },
    },
  },
};
