/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["Bebas Neue", "system-ui", "sans-serif"],
        sans: ["DM Sans", "system-ui", "sans-serif"],
      },
      colors: {
        pitch: {
          950: "#050a0e",
          900: "#0a1620",
          800: "#0f2233",
          700: "#153044",
          accent: "#00e5a0",
          gold: "#f5c518",
          line: "#1e3a5f",
        },
      },
      boxShadow: {
        glow: "0 0 40px rgba(0, 229, 160, 0.15)",
        'glow-accent': "0 0 20px rgba(0, 229, 160, 0.4)",
      },
    },
  },
  plugins: [],
};
