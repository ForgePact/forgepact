/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#070b16',
        navy: '#0a101f',
        panel: '#0e1526',
        panel2: '#121b31',
        line: 'rgba(148,163,199,0.14)',
        mist: '#94a3c7',
        fog: '#c3cbdf',
        paper: '#eef1f8',
        violet: { DEFAULT: '#7c6cf0', soft: '#a79bff' },
        cyan: { DEFAULT: '#2dd4bf', soft: '#5eead4' },
        amber: '#e8b34b',
        rose: '#e0655f',
      },
      fontFamily: {
        display: ['Sora', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 0 rgba(255,255,255,0.04) inset, 0 18px 40px -24px rgba(0,0,0,0.8)',
        glow: '0 0 0 1px rgba(124,108,240,0.35), 0 12px 40px -12px rgba(124,108,240,0.45)',
      },
      keyframes: {
        rise: { from: { opacity: '0', transform: 'translateY(14px)' }, to: { opacity: '1', transform: 'none' } },
        pulseDot: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.35' } },
      },
      animation: {
        rise: 'rise .7s cubic-bezier(.22,.8,.3,1) both',
        pulseDot: 'pulseDot 2s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
