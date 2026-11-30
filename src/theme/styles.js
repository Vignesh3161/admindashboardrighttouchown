export const globalStyles = {
  colors: {
    gray: {
      50: "#F8FAFC",
      100: "#F1F5F9",
      200: "#E2E8F0",
      300: "#CBD5E1",
      400: "#94A3B8",
      500: "#64748B",
      600: "#475569",
      700: "#334155",
      800: "#1E293B",
      900: "#0F172A",
    },
    brand: {
      50: "#F0FDFA",
      100: "#CCFBF1",
      200: "#99F6E4",
      300: "#5EEAD4",
      400: "#2DD4BF",
      500: "#0F766E", // Premium Primary Teal
      600: "#0D9488",
      700: "#115E59",
      800: "#134E4A",
      900: "#042F2E",
    },
    brandAlpha: {
      5: "rgba(15, 118, 110, 0.05)",
      10: "rgba(15, 118, 110, 0.10)",
      20: "rgba(15, 118, 110, 0.18)",
      30: "rgba(15, 118, 110, 0.28)",
      40: "rgba(15, 118, 110, 0.38)",
      50: "rgba(15, 118, 110, 0.48)",
    },
    navy: {
      50: "#d0dcfb",
      100: "#aac0fe",
      200: "#a3b9f8",
      300: "#728fea",
      400: "#3652ba",
      500: "#1b3bbb",
      600: "#24388a",
      700: "#1b254b",
      800: "#111c44",
      900: "#0b1437",
    },
  },
  styles: {
    global: (props) => ({
      html: {
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        WebkitFontSmoothing: "antialiased",
        MozOsxFontSmoothing: "grayscale",
        textRendering: "optimizeLegibility",
        fontFeatureSettings: "'cv02', 'cv03', 'cv04', 'cv11', 'tnum'",
      },
      body: {
        overflowX: "hidden",
        bg: props.colorMode === "dark" ? "#0F172A" : "#F8FAFC",
        color: props.colorMode === "dark" ? "#F8FAFC" : "#0F172A",
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        WebkitFontSmoothing: "antialiased",
        MozOsxFontSmoothing: "grayscale",
        textRendering: "optimizeLegibility",
        fontFeatureSettings: "'cv02', 'cv03', 'cv04', 'cv11', 'tnum'",
        letterSpacing: "-0.01em",
      },
      ":focus-visible": {
        outline: "2px solid #0F766E",
        outlineOffset: "2px",
      },
      "table tr, table tbody tr, .chakra-table tr, .chakra-table tbody tr": {
        transition: "background 0.15s ease",
      },
      // Bespoke Universal Vertical & Horizontal Capsule Scrollbar System (Teal Theme)
      "*": {
        scrollbarWidth: "thin",
        scrollbarColor: props.colorMode === "dark" ? "#14B8A6 #1E293B" : "#0D9488 #F1F5F9",
      },
      "*::-webkit-scrollbar": {
        width: "7px",
        height: "7px",
      },
      "*::-webkit-scrollbar-track": {
        background: props.colorMode === "dark" ? "#1E293B" : "#F1F5F9",
        borderRadius: "9999px",
      },
      "*::-webkit-scrollbar-track:vertical": {
        margin: "4px 0",
      },
      "*::-webkit-scrollbar-track:horizontal": {
        margin: "0 4px",
      },
      "*::-webkit-scrollbar-thumb": {
        background: "linear-gradient(180deg, #0D9488 0%, #14B8A6 60%, rgba(13, 148, 136, 0.25) 100%)",
        borderRadius: "9999px",
        border: "2px solid transparent",
        backgroundClip: "content-box",
        transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
      },
      "*::-webkit-scrollbar-thumb:vertical": {
        background: "linear-gradient(180deg, #0D9488 0%, #14B8A6 60%, rgba(13, 148, 136, 0.25) 100%)",
        borderRadius: "9999px",
        border: "2px solid transparent",
        backgroundClip: "content-box",
      },
      "*::-webkit-scrollbar-thumb:horizontal": {
        background: "linear-gradient(90deg, #0D9488 0%, #14B8A6 60%, rgba(13, 148, 136, 0.25) 100%)",
        borderRadius: "9999px",
        border: "2px solid transparent",
        backgroundClip: "content-box",
      },
      "*::-webkit-scrollbar-thumb:hover": {
        background: props.colorMode === "dark" ? "#14B8A6" : "#0F766E",
        border: "2px solid transparent",
        backgroundClip: "content-box",
        boxShadow: "0 0 8px rgba(13, 148, 136, 0.45)",
      },
      "*::-webkit-scrollbar-thumb:vertical:hover": {
        background: "linear-gradient(180deg, #0F766E 0%, #0D9488 70%, rgba(15, 118, 110, 0.45) 100%)",
        border: "2px solid transparent",
        backgroundClip: "content-box",
        boxShadow: "0 0 8px rgba(13, 148, 136, 0.45)",
      },
      "*::-webkit-scrollbar-thumb:horizontal:hover": {
        background: "linear-gradient(90deg, #0F766E 0%, #0D9488 70%, rgba(15, 118, 110, 0.45) 100%)",
        border: "2px solid transparent",
        backgroundClip: "content-box",
        boxShadow: "0 0 8px rgba(13, 148, 136, 0.45)",
      },
      "*::-webkit-scrollbar-corner": {
        background: "transparent",
      },
    }),
  },
};
