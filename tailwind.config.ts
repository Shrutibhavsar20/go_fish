import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        felt: {
          950: "#07261c",
          900: "#0d3a2b",
          800: "#175239",
        },
        brass: "#f0c56a",
        coral: "#ff7f50",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(240,197,106,0.3), 0 0 24px rgba(240,197,106,0.25)",
      },
      animation: {
        "soft-pulse": "softPulse 1.8s ease-in-out infinite",
        float: "float 4s ease-in-out infinite",
      },
      keyframes: {
        softPulse: {
          "0%, 100%": { transform: "scale(1)", opacity: "1" },
          "50%": { transform: "scale(1.02)", opacity: "0.92" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-4px)" },
        },
      },
      fontFamily: {
        display: ["Georgia", "serif"],
        body: ["Trebuchet MS", "Verdana", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
