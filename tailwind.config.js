/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Jetons exacts du prototype Klipiz (thème sombre).
        bg: "#121216",
        surface: "#1c1c22",
        surface2: "#26262e",
        text: "#f5f2ea",
        dim: "#a7a3b8",
        border: "#34343e",
        accent: "#ffc800",
        accentText: "#121216",
        coral: "#ff5a3c",
        // Alias historiques, même valeurs que le prototype.
        nuit: "#121216",
        jaune: "#ffc800",
        creme: "#fff8ee",
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "14px",
      },
    },
  },
  plugins: [],
};
