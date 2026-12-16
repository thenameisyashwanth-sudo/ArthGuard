import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', '"Noto Sans Tamil"', 'system-ui', 'sans-serif'],
        serif: ['"Inter"', '"Noto Serif Tamil"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
        tamil: ['"Noto Sans Tamil"', '"IBM Plex Sans"', 'sans-serif'],
      },
      colors: {
        canvas: '#F5F7FB',
        surface: '#FFFFFF',
        subtle: '#EFF2F8',
        ink: '#18233D',
        muted: '#56637C',
        border: '#DDE2ED',
        accent: {
          DEFAULT: '#304FC7',
          foreground: '#FFFFFF',
          soft: '#E9EFFF',
        },
        saffron: {
          DEFAULT: '#B45309',
          soft: '#FEF3C7',
        },
        crimson: {
          DEFAULT: '#9F1239',
          soft: '#FFE4E6',
        },
        emerald: {
          DEFAULT: '#166534',
          soft: '#DCFCE7',
        },
      },
    },
  },
  plugins: [],
};

export default config;
