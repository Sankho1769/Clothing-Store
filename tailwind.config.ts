import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          pink: "#F43F91",
          softPink: "#FDD9E9",
          lemon: "#FFE51A",
          softLemon: "#FFFBE6",
          black: "#111111",
          white: "#FFFFFF",
          neutral: "#F5F5F5",
          border: "#E5E5E5",
          muted: "#737373",
        },
      },
      fontFamily: {
        serif: ["var(--font-playfair)", "Georgia", "serif"],
        sans: ["var(--font-inter)", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        subtle: "0 2px 10px rgba(0, 0, 0, 0.04)",
        elevated: "0 10px 30px rgba(0, 0, 0, 0.08)",
      },
      borderRadius: {
        squircle: "4px",
      },
    },
  },
  plugins: [],
};

export default config;
