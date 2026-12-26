/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "var(--color-canvas)",
        surface: "var(--color-surface)",
        hairline: "var(--color-border)",
        ink: "var(--color-text-primary)",
        muted: "var(--color-text-muted)",
        brand: {
          DEFAULT: "var(--color-accent)",
          soft: "var(--color-accent-soft)",
        },
        positive: {
          DEFAULT: "var(--color-positive)",
          bg: "var(--color-positive-bg)",
        },
        negative: {
          DEFAULT: "var(--color-negative)",
          bg: "var(--color-negative-bg)",
        },
        "neutral-badge": {
          DEFAULT: "var(--color-neutral)",
          bg: "var(--color-neutral-bg)",
        },
      },
    },
  },
  plugins: [],
};
