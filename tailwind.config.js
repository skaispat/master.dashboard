/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          red: '#800000', // Maroon
          gold: '#D4AF37', // Gold
        },
        dark: {
          bg: '#050505',
          card: '#1a1a1a',
        }
      },
      fontFamily: {
        outfit: ['Outfit', 'sans-serif'],
      },
      borderRadius: {
        '4xl': '2rem',
        '5xl': '3rem',
      },
      // Tailwind v4 utilities used by the O2D module (src/pages/o2d), same values as v4
      boxShadow: {
        '2xs': '0 1px rgb(0 0 0 / 0.05)',
        xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
      },
      blur: {
        xs: '4px',
      },
    },
  },
  plugins: [],
}
