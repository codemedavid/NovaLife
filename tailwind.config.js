/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      fontFamily: {
        serif: ['PlayfairDisplay_600SemiBold'],
        'serif-medium': ['PlayfairDisplay_500Medium'],
        'serif-bold': ['PlayfairDisplay_700Bold'],
        sans: ['PlusJakartaSans_400Regular'],
        'sans-medium': ['PlusJakartaSans_500Medium'],
        'sans-semibold': ['PlusJakartaSans_600SemiBold'],
        'sans-bold': ['PlusJakartaSans_700Bold'],
      },
      colors: {
        surface: '#F6F4EF',
        stone: '#EFECE5',
        card: '#FFFFFF',
        border: '#E6E2D8',
        forest: {
          DEFAULT: '#10281E',
          soft: '#193B2D',
        },
        ink: {
          DEFAULT: '#0F1A14',
          secondary: '#394840',
          muted: '#59665F',
        },
        champagne: {
          DEFAULT: '#D4AF6A',
          soft: '#E9D3A3',
        },
        'amber-bg': '#FBF3E4',
        'amber-text': '#9A5B0B',
        'blue-bg': '#EBF4FB',
        'blue-text': '#1D5B8C',
        'rose-bg': '#FBEFEF',
        'rose-text': '#A82630',
        brand: {
          50: '#F2F8F4',
          100: '#E2F1E8',
          200: '#C2E3D0',
          300: '#98D1B3',
          400: '#5EB689',
          500: '#24825A',
          600: '#1B6B49',
          700: '#15543A',
          800: '#10402C',
          900: '#10281E',
        },
      },
    },
  },
  plugins: [],
};
