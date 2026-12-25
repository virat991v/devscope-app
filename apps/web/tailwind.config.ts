import type { Config } from "tailwindcss";
// Tokens from ../../DESIGN.md (dark, tps.world palette + anysite system)
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: { extend: {
    colors: { ink: "#0A0A0A", electric: "#0017FF", cream: "#F2EDE3",
      charcoal: "#2B2B2B", charcoal2: "#3A3A3A", muted: "#A8A8A8",
      success: "#4ADE80", warning: "#F5B544", error: "#F26D6D" },
    fontFamily: { sans: ["var(--font-grotesk)", "sans-serif"],
      serif: ["var(--font-serif)", "serif"], mono: ["var(--font-mono)", "monospace"] },
    borderRadius: { card: "10px", control: "8px" },
  } },
  plugins: [],
};
export default config;
