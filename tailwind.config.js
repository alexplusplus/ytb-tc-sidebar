/**
 * Design tokens mirrored from the YouTube Time Coder web app
 * (Digital Atrium light theme).
 */
export default {
  content: ['./sidepanel.html', './src/**/*.{vue,ts}'],
  theme: {
    extend: {
      colors: {
        surface: '#f3f7fb',
        'surface-container-lowest': '#ffffff',
        'on-surface': '#2a2f32',
        'on-surface-variant': '#575c60',
        primary: '#0057be',
        'primary-soft': '#6f9fff',
        error: '#b31b25',
        outline: '#a9aeb1',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        ambient: '0 12px 48px #2a2f320f',
      },
    },
  },
  plugins: [],
};
