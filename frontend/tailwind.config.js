/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Brutalist base palette
        brutal: {
          bg: "#0a0a0a",
          surface: "#111111",
          card: "#161616",
          border: "#2a2a2a",
          "border-hover": "#3a3a3a",
          muted: "#6b6b6b",
          text: "#e0e0e0",
          heading: "#ffffff",
        },
        // Accent colors
        accent: {
          green: "#5dcaa5",
          "green-dim": "#3a8a6e",
          orange: "#ef9f27",
          "orange-dim": "#b37a1e",
          red: "#f0997b",
          "red-dim": "#b36e58",
          blue: "#85b7eb",
          "blue-dim": "#5a87b3",
        },
        // Semantic aliases
        success: "#5dcaa5",
        warning: "#ef9f27",
        danger: "#f0997b",
        info: "#85b7eb",
      },
      fontFamily: {
        sans: ['"Space Grotesk"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "Menlo", "Consolas", "monospace"],
        heading: ['"Space Grotesk"', "system-ui", "sans-serif"],
      },
      fontSize: {
        "2xs": ["0.625rem", { lineHeight: "0.875rem" }],
      },
      spacing: {
        18: "4.5rem",
        88: "22rem",
        112: "28rem",
        128: "32rem",
      },
      borderRadius: {
        brutal: "2px",
      },
      boxShadow: {
        brutal: "0 0 0 1px rgba(255, 255, 255, 0.06)",
        "brutal-hover": "0 0 0 1px rgba(255, 255, 255, 0.12)",
        glow: "0 0 20px rgba(93, 202, 165, 0.15)",
        "glow-orange": "0 0 20px rgba(239, 159, 39, 0.15)",
        "glow-red": "0 0 20px rgba(240, 153, 123, 0.15)",
      },
      animation: {
        "cursor-blink": "cursor-blink 1.2s step-end infinite",
        "fade-in": "fade-in 0.3s ease-out",
        "slide-up": "slide-up 0.3s ease-out",
        "slide-right": "slide-right 0.3s ease-out",
        pulse: "pulse-glow 2s ease-in-out infinite",
      },
      keyframes: {
        "cursor-blink": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "slide-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-right": {
          from: { opacity: "0", transform: "translateX(-8px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
        "pulse-glow": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.6" },
        },
      },
      gridTemplateColumns: {
        dashboard: "repeat(auto-fill, minmax(320px, 1fr))",
      },
      maxWidth: {
        "8xl": "88rem",
      },
    },
  },
  plugins: [],
};
