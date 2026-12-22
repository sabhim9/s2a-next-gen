/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: '#071A4A',
          light: '#0E2B70',
          dark: '#041030',
        },
        gold: {
          DEFAULT: '#D4A62A',
          light: '#E7BE4D',
          dark: '#B2881B',
        },
        cyanAccent: {
          DEFAULT: '#06B6D4',
          light: '#22D3EE',
          dark: '#0891B2',
        },
        ink: '#17213C',
        surface: '#F4F7FB',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 10px 30px -12px rgba(7, 26, 74, 0.12)',
        glow: '0 0 0 3px rgba(6, 182, 212, 0.35)',
      },
    },
  },
  plugins: [],
};
