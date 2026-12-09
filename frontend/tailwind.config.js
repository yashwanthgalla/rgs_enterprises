const withAlpha = (cssVar) => ({ opacityValue }) => {
  if (opacityValue === undefined) {
    return `var(${cssVar})`;
  }
  const numeric = Number(opacityValue);
  if (Number.isNaN(numeric)) {
    return `var(${cssVar})`;
  }
  const pct = Math.round(numeric * 1000) / 10;
  return `color-mix(in srgb, var(${cssVar}) ${pct}%, transparent)`;
};

/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: withAlpha('--bg-from'),
        surface: {
          DEFAULT: withAlpha('--surface'),
          raised: withAlpha('--surface-raised'),
          sunken: withAlpha('--surface-sunken'),
          glass: 'var(--surface-glass)',
        },
        border: {
          DEFAULT: withAlpha('--border'),
          strong: withAlpha('--border-strong'),
          ink: withAlpha('--border-ink'),
        },
        text: {
          DEFAULT: withAlpha('--text'),
          disabled: withAlpha('--text-disabled'),
        },
        muted: withAlpha('--text-muted'),
        faint: withAlpha('--text-faint'),
        brand: {
          DEFAULT: withAlpha('--brand'),
          hover: withAlpha('--brand-hover'),
          pressed: withAlpha('--brand-pressed'),
          soft: withAlpha('--brand-soft'),
          contrast: withAlpha('--brand-contrast'),
        },
        accent: {
          DEFAULT: withAlpha('--accent'),
          hover: withAlpha('--accent-hover'),
          pressed: withAlpha('--accent-pressed'),
          soft: withAlpha('--accent-soft'),
          contrast: withAlpha('--accent-contrast'),
        },
        badge: {
          DEFAULT: withAlpha('--badge'),
          contrast: withAlpha('--badge-contrast'),
        },
        dock: {
          DEFAULT: withAlpha('--dock'),
          text: withAlpha('--dock-text'),
          muted: withAlpha('--dock-muted'),
        },
        sidebar: {
          DEFAULT: 'var(--sidebar)',
          text: 'var(--sidebar-text)',
          muted: 'var(--sidebar-muted)',
          'active-bg': 'var(--sidebar-active-bg)',
          'active-text': 'var(--sidebar-active-text)',
          active: 'var(--sidebar-active-bg)',
          foreground: 'var(--sidebar-foreground)',
          primary: 'var(--sidebar-primary)',
          'primary-foreground': 'var(--sidebar-primary-foreground)',
          accent: 'var(--sidebar-accent)',
          'accent-foreground': 'var(--sidebar-accent-foreground)',
          border: 'var(--sidebar-border)',
          ring: 'var(--sidebar-ring)',
        },
        primary: {
          DEFAULT: withAlpha('--brand'),
          foreground: withAlpha('--brand-contrast'),
        },
        'status-active': {
          DEFAULT: withAlpha('--status-active'),
          bg: withAlpha('--status-active-bg'),
        },
        'status-maint': {
          DEFAULT: withAlpha('--status-maint'),
          bg: withAlpha('--status-maint-bg'),
        },
        'status-pending': {
          DEFAULT: withAlpha('--status-pending'),
          bg: withAlpha('--status-pending-bg'),
        },
        'status-closed': {
          DEFAULT: withAlpha('--status-closed'),
          bg: withAlpha('--status-closed-bg'),
        },
        'status-danger': {
          DEFAULT: withAlpha('--status-danger'),
          bg: withAlpha('--status-danger-bg'),
        },
        ring: withAlpha('--ring'),

        /* Legacy compatibility aliases mapped to Peach Ember tokens during Step B/C rollout */
        background: withAlpha('--bg-from'),
        foreground: withAlpha('--text'),
        mutedForeground: withAlpha('--text-muted'),
        accentForeground: withAlpha('--accent-contrast'),
        input: withAlpha('--surface-raised'),
        card: withAlpha('--surface'),
        cardForeground: withAlpha('--text'),
        apple: {
          bg: withAlpha('--bg-from'),
          darkBg: withAlpha('--bg-from'),
          surface: withAlpha('--surface'),
          darkSurface: withAlpha('--surface'),
          card: withAlpha('--surface'),
          darkCard: withAlpha('--surface'),
          cardDark: withAlpha('--surface'),
          border: withAlpha('--border'),
          darkBorder: withAlpha('--border'),
          accent: withAlpha('--accent'),
          accentHover: withAlpha('--accent-hover'),
          brand: withAlpha('--brand'),
          brandHover: withAlpha('--brand-hover'),
          button: withAlpha('--brand'),
          buttonHover: withAlpha('--brand-hover'),
          secondary: withAlpha('--text-muted'),
          textPrimary: withAlpha('--text'),
          textSecondary: withAlpha('--text-muted'),
          textMuted: withAlpha('--text-faint'),
          success: withAlpha('--status-active'),
          warning: withAlpha('--status-maint'),
          danger: withAlpha('--status-danger'),
          info: withAlpha('--status-pending'),
        },
      },
      backgroundImage: {
        hero: 'linear-gradient(180deg, var(--hero-from), var(--hero-to))',
      },
      borderRadius: {
        md: '12px',
        lg: '20px',
        xl: '28px',
        modal: '32px',
        pill: '9999px',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        pop: 'var(--shadow-pop)',
        overlay: 'var(--shadow-pop)',
        'apple-sm': 'var(--shadow-card)',
        'apple-md': 'var(--shadow-card)',
        'apple-lg': 'var(--shadow-pop)',
        'apple-modal': 'var(--shadow-pop)',
      },
      fontFamily: {
        sans: ['"Manrope"', '"Inter"', 'sans-serif'],
        display: ['"Manrope"', '"Inter"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      transitionDuration: {
        120: '150ms',
        150: '150ms',
        200: '220ms',
        220: '220ms',
        300: '320ms',
        320: '320ms',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        scaleUp: {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        slideInRight: {
          '0%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(0)' },
        },
      },
      animation: {
        fadeIn: 'fadeIn 220ms ease-out forwards',
        scaleUp: 'scaleUp 220ms ease-out forwards',
        slideInRight: 'slideInRight 220ms ease-out forwards',
      },
    },
  },
  plugins: [],
};
