import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        meetflow: {
          navy: "#0F172A",
          ink: "#1E293B",
          mist: "#E2E8F0",
          mint: "#D6F5E8",
          amber: "#FFDFA5",
          coral: "#FF9E7A",
          teal: "#0D9488"
        }
      },
      boxShadow: {
        panel: "0 12px 30px rgba(15, 23, 42, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
