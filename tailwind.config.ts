import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        neo: {
          50: "#f3f6ff",
          100: "#e6ecff",
          200: "#c9d3ff",
          500: "#3855f5",
          600: "#2d44d4",
          700: "#2336a8",
          accent: "#ff7a45",
        },
      },
      fontFamily: {
        sans: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,24,40,0.05), 0 1px 3px rgba(16,24,40,0.06)",
        pop: "0 8px 24px rgba(56,85,245,0.15)",
      },
    },
  },
  plugins: [],
};

export default config;
