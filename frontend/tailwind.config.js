/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#000000',
        card: '#161618',
        'card-elev': '#1E1E22',
        glass: 'rgba(58, 56, 63, 0.85)',
        offwhite: '#E8E4EE',
        lavender: '#CBA6E8',
        limeaccent: '#E1F534',
        mint: '#5FD6A8',
        mutedink: '#A19DAA',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        card: '16px',
        pill: '8px',
        panel: '24px',
      },
    },
  },
  plugins: [],
};
