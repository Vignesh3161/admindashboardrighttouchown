/**
 * Utility functions for safe JSON parsing and serialization.
 */

/**
 * Safely parse a JSON string or return a fallback without throwing.
 * If input is already an object or array, it returns input directly.
 *
 * @param {any} input - Raw string or object to parse
 * @param {any} [fallback=null] - Value to return on parse error or invalid input
 * @returns {any}
 */
export function safeJsonParse(input, fallback = null) {
  if (input === null || input === undefined) {
    return fallback;
  }
  if (typeof input === "object") {
    return input;
  }
  if (typeof input !== "string") {
    return fallback;
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return fallback;
  }
  try {
    return JSON.parse(trimmed);
  } catch (_err) {
    return fallback;
  }
}
