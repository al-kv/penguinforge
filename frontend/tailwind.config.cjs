/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        background: '#09090b',
        surface: '#18181b',
        'surface-strong': '#1f1f23',
        border: '#27272a',
        'border-strong': '#3f3f46',
        muted: '#71717a',
        secondary: '#a1a1aa',
        foreground: '#fafafa',
        accent: '#a1a1aa',
      },
    },
  },
  plugins: [],
}
