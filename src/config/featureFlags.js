const readRuntimeValue = (key) => {
  if (typeof window === "undefined") return undefined;

  const sources = [window.__ENV__, window._env_];
  for (const source of sources) {
    if (source && source[key] !== undefined) return source[key];
  }

  return window[key];
};

export const parseFeatureFlag = (value, fallback = false) => {
  if (value === undefined || value === null || value === "") return fallback;

  const normalized = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
};

export const isWalletAdjustmentEnabled = () =>
  parseFeatureFlag(
    readRuntimeValue("REACT_APP_ENABLE_WALLET_ADJUSTMENTS") ??
      process.env.REACT_APP_ENABLE_WALLET_ADJUSTMENTS,
    false
  );
