/**
 * Canonical Environment-Driven API, Origin, and Socket URL Resolver
 *
 * Resolution sources (no hardcoded backend domains/IPs in source code):
 * - In development (`NODE_ENV === "development"`):
 *   1. process.env.REACT_APP_API_BASE_URL (live value from .env / shell)
 *   2. Runtime injection (window.__ENV__, window._env_, window)
 * - In production / test:
 *   1. Runtime injection (window.__ENV__, window._env_, window) generated at boot/start
 *   2. process.env.REACT_APP_API_BASE_URL (baked at build time)
 * - Fallback when neither is set: window.location.origin (same-origin) or "".
 */

export const sanitizeUrl = (url) => {
  if (!url || typeof url !== "string") return "";
  return url.trim().replace(/\/api\/?$/i, "").replace(/\/+$/, "");
};

const readRuntimeKey = (key) => {
  if (typeof window === "undefined") return "";
  const val =
    (window.__ENV__ && window.__ENV__[key]) ||
    (window._env_ && window._env_[key]) ||
    window[key] ||
    "";
  return typeof val === "string" ? val.trim() : "";
};

const readEnvValue = (key) => {
  const runtimeVal = readRuntimeKey(key);
  const buildVal =
    typeof process !== "undefined" && process.env && typeof process.env[key] === "string"
      ? process.env[key].trim()
      : "";

  if (typeof process !== "undefined" && process.env?.NODE_ENV === "development") {
    return buildVal || runtimeVal;
  }
  return runtimeVal || buildVal;
};

const applyBrowserProtocolSafety = (url) => {
  const sanitized = sanitizeUrl(url);
  if (!sanitized) return "";

  if (typeof window !== "undefined" && window.location) {
    const isHttps = window.location.protocol === "https:";
    if (isHttps && sanitized.startsWith("http://")) {
      const isLocal =
        /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(sanitized);
      const isRawIp = /^http:\/\/\d+\.\d+\.\d+\.\d+(:[0-9]+)?(\/|$)/.test(sanitized);
      if (!isLocal && !isRawIp) {
        return sanitized.replace(/^http:\/\//i, "https://");
      }
    }
  }

  return sanitized;
};

export const resolveApiBaseUrl = () => {
  const configured = readEnvValue("REACT_APP_API_BASE_URL");
  if (configured) {
    return applyBrowserProtocolSafety(configured);
  }

  if (
    typeof window !== "undefined" &&
    window.location &&
    window.location.origin &&
    window.location.origin !== "null"
  ) {
    return sanitizeUrl(window.location.origin);
  }

  return "";
};

export const resolveApiOrigin = () => {
  const baseUrl = resolveApiBaseUrl();
  if (!baseUrl) return "";
  try {
    return new URL(baseUrl).origin;
  } catch (e) {
    return baseUrl;
  }
};

export const resolveSocketUrl = () => {
  const socketUrl = readEnvValue("REACT_APP_SOCKET_URL");
  if (socketUrl) {
    const safeUrl = applyBrowserProtocolSafety(socketUrl);
    try {
      return new URL(safeUrl).origin;
    } catch (e) {
      return safeUrl;
    }
  }
  return resolveApiOrigin();
};

export const getApiBaseUrl = () => resolveApiBaseUrl();
export const getApiOrigin = () => resolveApiOrigin();
export const getApiEndpoint = (endpoint = "") => {
  const base = resolveApiBaseUrl();
  const cleanEndpoint = (endpoint || "").replace(/^\/+/, "").replace(/^api\//, "");
  return base ? `${base}/api/${cleanEndpoint}` : `/api/${cleanEndpoint}`;
};

export const API_BASE_URL = resolveApiBaseUrl();
export const API_ORIGIN = resolveApiOrigin();

export default resolveApiBaseUrl;
