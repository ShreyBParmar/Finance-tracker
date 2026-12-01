/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
      colors: {
        brand: {
          50: "#f0f4f8",
          100: "#d9e2ec",
          500: "#334e68",
          600: "#243b53",
          700: "#102a43",
          900: "#0b192c",
        },
      },
    },
  },
  plugins: [],
};
