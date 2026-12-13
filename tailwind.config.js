/** @type {import('tailwindcss').Config} */
// Nexbridge Connect — "Volta & Gold" design system with CSS custom property tokens
// supporting Light / Dark mode, custom accent palettes, density, and radius preferences.
const rgbVar = (name) => `rgb(var(--nb-${name}) / <alpha-value>)`;

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: rgbVar("navy-50"),
          100: rgbVar("navy-100"),
          200: rgbVar("navy-200"),
          300: rgbVar("navy-300"),
          400: rgbVar("navy-400"),
          500: rgbVar("navy-500"),
          600: rgbVar("navy-600"),
          700: rgbVar("navy-700"),
          800: rgbVar("navy-800"),
          900: rgbVar("navy-900"),
          950: rgbVar("navy-950"),
        },
        brand: {
          50: rgbVar("brand-50"),
          100: rgbVar("brand-100"),
          200: rgbVar("brand-200"),
          300: rgbVar("brand-300"),
          400: rgbVar("brand-400"),
          500: rgbVar("brand-500"),
          600: rgbVar("brand-600"),
          700: rgbVar("brand-700"),
          800: rgbVar("brand-800"),
          900: rgbVar("brand-900"),
          950: rgbVar("brand-950"),
        },
        gold: {
          50: "#fdf7e8", 100: "#faeac2", 200: "#f5d488", 300: "#f0bd52",
          400: "#e9a52c", 500: "#d98b16", 600: "#b56b0f", 700: "#8f5110",
        },
        night: { DEFAULT: "#071d1a", 800: "#0b2824", 700: "#12342f", 600: "#1b443e" },
        surface: {
          DEFAULT: rgbVar("surface"),
          muted: rgbVar("surface-muted"),
          sunken: rgbVar("surface-sunken"),
        },
        line: {
          DEFAULT: rgbVar("line"),
          soft: rgbVar("line-soft"),
          strong: rgbVar("line-strong"),
        },
      },
      fontFamily: {
        sans: ["Instrument Sans", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "Helvetica", "Arial", "sans-serif"],
        display: ["Bricolage Grotesque", "Instrument Sans", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["Geist Mono", "ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      boxShadow: {
        card: "0 1px 0 rgba(16,28,26,.03), 0 1px 2px rgba(16,28,26,.06)",
        lift: "0 1px 2px rgba(16,28,26,.05), 0 8px 24px -8px rgba(16,28,26,.12)",
        pop: "0 2px 6px rgba(8,28,25,.06), 0 28px 56px -16px rgba(8,28,25,.28)",
        glow: "0 0 0 1px rgba(233,165,44,.35), 0 0 24px rgba(233,165,44,.25)",
      },
      borderRadius: {
        lg: "var(--nb-radius-lg, 0.625rem)",
        xl: "var(--nb-radius-xl, 0.75rem)",
        "2xl": "var(--nb-radius-2xl, 1rem)",
        "3xl": "var(--nb-radius-3xl, 1.375rem)",
      },
      letterSpacing: { tightest: "-0.045em", display: "-0.03em" },
    },
  },
  plugins: [],
};
