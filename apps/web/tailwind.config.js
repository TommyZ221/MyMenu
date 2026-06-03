/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f5f5f7', 100: '#e8e8ed', 200: '#d2d2d7',
          300: '#aeaeb2', 400: '#86868b', 500: '#6e6e73',
          600: '#515154', 700: '#3a3a3c', 800: '#1d1d1f',
          900: '#000000',
        },
        accent: {
          DEFAULT: '#0071e3',
          hover: '#0077ed',
          active: '#006edb',
        },
      },
      fontFamily: {
        sans: [
          '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto',
          '"Helvetica Neue"', 'Arial', '"Noto Sans SC"', 'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
