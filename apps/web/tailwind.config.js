/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#fef3e8', 100: '#fce4c8', 200: '#f8c889', 300: '#f4a548',
          400: '#ef8a1f', 500: '#d96f12', 600: '#b85a0e', 700: '#97480d',
          800: '#7a3a0e', 900: '#652f0e',
        },
      },
    },
  },
  plugins: [],
};
