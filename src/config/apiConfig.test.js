import {
  resolveApiBaseUrl,
  resolveApiOrigin,
  resolveSocketUrl,
  sanitizeUrl,
  getApiEndpoint,
} from "./apiConfig";

describe("apiConfig (strictly env-driven)", () => {
  const originalEnv = process.env;

  const setWindowLocation = (href) => {
    delete window.location;
    window.location = new URL(href);
  };

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.REACT_APP_API_BASE_URL;
    delete process.env.REACT_APP_SOCKET_URL;
    delete window.__ENV__;
    delete window._env_;
    delete window.REACT_APP_API_BASE_URL;
    delete window.REACT_APP_SOCKET_URL;
  });

  afterEach(() => {
    process.env = originalEnv;
    delete window.__ENV__;
    delete window._env_;
    delete window.REACT_APP_API_BASE_URL;
    delete window.REACT_APP_SOCKET_URL;
  });

  test("sanitizeUrl strips trailing slashes and /api suffix", () => {
    expect(sanitizeUrl("http://localhost:7372/api/")).toBe("http://localhost:7372");
    expect(sanitizeUrl("http://localhost:7372/api")).toBe("http://localhost:7372");
    expect(sanitizeUrl("http://localhost:7372///")).toBe("http://localhost:7372");
    expect(sanitizeUrl("   https://example.com/api   ")).toBe("https://example.com");
  });

  test("uses window.__ENV__.REACT_APP_API_BASE_URL in production/test", () => {
    setWindowLocation("https://admin.example.com/#/auth/signin");
    window.__ENV__ = { REACT_APP_API_BASE_URL: "https://custom-api.example.com" };

    expect(resolveApiBaseUrl()).toBe("https://custom-api.example.com");
    expect(resolveApiOrigin()).toBe("https://custom-api.example.com");
    expect(resolveSocketUrl()).toBe("https://custom-api.example.com");
  });

  test("prefers process.env.REACT_APP_API_BASE_URL over stale window.__ENV__ in development", () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "development",
      REACT_APP_API_BASE_URL: "http://localhost:7372",
    };
    window.__ENV__ = { REACT_APP_API_BASE_URL: "https://stale-old-host.example.com" };
    setWindowLocation("http://localhost:3000");

    expect(resolveApiBaseUrl()).toBe("http://localhost:7372");
    expect(resolveSocketUrl()).toBe("http://localhost:7372");
  });

  test("respects raw IP HTTP env value without rewriting to any hardcoded domain", () => {
    setWindowLocation("https://admin.example.com/#/auth/signin");
    window.__ENV__ = { REACT_APP_API_BASE_URL: "http://192.168.1.50:7372" };

    expect(resolveApiBaseUrl()).toBe("http://192.168.1.50:7372");
  });

  test("auto-upgrades http to https for domain names when page is on https", () => {
    setWindowLocation("https://custom.domain.com");
    window.__ENV__ = { REACT_APP_API_BASE_URL: "http://api.domain.com" };

    expect(resolveApiBaseUrl()).toBe("https://api.domain.com");
  });

  test("allows localhost HTTP even on https pages and local development", () => {
    setWindowLocation("http://localhost:3000");
    process.env = { ...originalEnv, REACT_APP_API_BASE_URL: "http://localhost:7372" };

    expect(resolveApiBaseUrl()).toBe("http://localhost:7372");
  });

  test("falls back to window.location.origin when no env variable is provided", () => {
    setWindowLocation("https://dashboard.example.com/#/owner/dashboard");

    expect(resolveApiBaseUrl()).toBe("https://dashboard.example.com");
    expect(getApiEndpoint("user/me")).toBe("https://dashboard.example.com/api/user/me");
  });

  test("supports optional REACT_APP_SOCKET_URL override", () => {
    setWindowLocation("https://dashboard.example.com");
    window.__ENV__ = {
      REACT_APP_API_BASE_URL: "https://api.example.com",
      REACT_APP_SOCKET_URL: "https://ws.example.com:8443/socket",
    };

    expect(resolveApiBaseUrl()).toBe("https://api.example.com");
    expect(resolveSocketUrl()).toBe("https://ws.example.com:8443");
  });
});
