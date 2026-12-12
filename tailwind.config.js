/** @type {import('tailwindcss').Config} */
// Nexbridge Connect — "Volta & Gold" direction.
// `navy` is kept as a token NAME (used across every page) but is now a cool,
// teal-tinted ink ramp. `brand` is Volta teal (primary action). `gold` is the
// single signal accent. `night` is the deep surface for sidebar / heroes.
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#f3f5f4", 100: "#e6eae9", 200: "#d0d7d5", 300: "#aeb8b6",
          400: "#86918f", 500: "#66716f", 600: "#4f5a58", 700: "#3a4543",
          800: "#232e2c", 900: "#121c1b", 950: "#0a1312",
        },
        brand: {
          50: "#ecf7f4", 100: "#d2ede6", 200: "#a6dacd", 300: "#6fc0ae",
          400: "#3aa28d", 500: "#178671", 600: "#0d6b5b", 700: "#0b5649",
          800: "#0c463d", 900: "#0c3a33", 950: "#04201c",
        },
        gold: {
          50: "#fdf7e8", 100: "#faeac2", 200: "#f5d488", 300: "#f0bd52",
          400: "#e9a52c", 500: "#d98b16", 600: "#b56b0f", 700: "#8f5110",
        },
        night: { DEFAULT: "#071d1a", 800: "#0b2824", 700: "#12342f", 600: "#1b443e" },
        surface: { DEFAULT: "#ffffff", muted: "#f5f6f4", sunken: "#ebeeec" },
        line: { DEFAULT: "#e5e8e6", soft: "#eef0ee", strong: "#d7dcd9" },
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
      borderRadius: { lg: "0.625rem", xl: "0.75rem", "2xl": "1rem", "3xl": "1.375rem" },
      letterSpacing: { tightest: "-0.045em", display: "-0.03em" },
    },
  },
  plugins: [],
};
