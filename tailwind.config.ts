import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Arial", "Helvetica", "sans-serif"],
      },
      colors: {
        ink: "#14231f",
        forest: "#155e4b",
        mint: "#dff4e9",
        paper: "#f7f8f4",
      },
      boxShadow: {
        soft: "0 18px 60px rgba(20, 35, 31, 0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
