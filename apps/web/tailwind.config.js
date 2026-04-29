/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Warm "library" palette
        ink: {
          50:  '#faf8f4',
          100: '#f3eee2',
          200: '#e5dac3',
          300: '#cdbb95',
          400: '#a6936a',
          500: '#7d6b4a',
          700: '#3f3320',
          900: '#1a1408',
        },
        accent: {
          DEFAULT: '#b35a2f', // worn-leather orange
          dark:    '#8a3f1c',
        },
      },
      fontFamily: {
        display: ['Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
