const { theme } = require('./src/theme/tailwind-tokens');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: theme.colors,
      fontFamily: theme.fontFamily,
      spacing: theme.spacing,
      borderRadius: theme.borderRadius,
    },
  },
  plugins: [],
};
