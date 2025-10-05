const colors = require('tailwindcss/colors')

module.exports = {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      // Map existing blue/indigo utilities to the orange palette so
      // we can keep using existing class names (bg-blue-500, text-indigo-600, etc.)
      // while switching the visible color to orange.
      colors: {
        blue: colors.orange,
        indigo: colors.orange,
      },
    },
  },
  plugins: [require('@tailwindcss/forms')],
}
