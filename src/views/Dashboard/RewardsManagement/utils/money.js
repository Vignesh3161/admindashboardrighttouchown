/**
 * 🪙 Integer Money and Rewards Arithmetic Utilities.
 * Avoids IEEE 754 floating point inaccuracies (e.g., 1.15 * 100 !== 115).
 * 1 Rupee = 100 Paise.
 * 100 Coins = ₹1 (1 Coin = 1 Paise promotional discount).
 * 100 Basis Points (bps) = 1.00%.
 */

/**
 * Converts a percentage string or number (e.g. "1.5" or 1.5) to integer basis points (150).
 * Supports up to 2 decimal places.
 * @param {string|number} pct
 * @returns {number} Integer basis points (0..10000)
 */
export function percentToBps(pct) {
  if (pct == null || pct === "") return 0;
  const s = String(pct).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) {
    const parsed = parseFloat(s);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.min(10000, Math.round(parsed * 100));
  }
  const parts = s.split(".");
  const whole = parseInt(parts[0], 10) || 0;
  let fraction = 0;
  if (parts.length > 1) {
    fraction = parseInt(parts[1].padEnd(2, "0").slice(0, 2), 10) || 0;
  }
  return Math.min(10000, whole * 100 + fraction);
}

/**
 * Converts basis points (e.g. 150) to formatted percentage string (e.g. "1.5").
 * @param {number} bps
 * @returns {string}
 */
export function bpsToPercent(bps) {
  const n = parseInt(bps, 10);
  if (!Number.isFinite(n) || n <= 0) return "0";
  const whole = Math.floor(n / 100);
  const rem = n % 100;
  if (rem === 0) return String(whole);
  if (rem % 10 === 0) return `${whole}.${rem / 10}`;
  return `${whole}.${String(rem).padStart(2, "0")}`;
}

/**
 * Converts rupees (number or string, e.g. "1999.00" or 1999) to integer paise (199900).
 * @param {string|number} rupees
 * @returns {number}
 */
export function rupeesToPaise(rupees) {
  if (rupees == null || rupees === "") return 0;
  const s = String(rupees).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(s)) {
    const parsed = parseFloat(s);
    if (!Number.isFinite(parsed) || parsed < 0) return 0;
    return Math.round(parsed * 100);
  }
  const parts = s.split(".");
  const whole = parseInt(parts[0], 10) || 0;
  let fraction = 0;
  if (parts.length > 1) {
    fraction = parseInt(parts[1].padEnd(2, "0").slice(0, 2), 10) || 0;
  }
  return whole * 100 + fraction;
}

/**
 * Converts paise (e.g. 199900) to formatted rupee string (e.g. "₹1,999.00" or "1999.00").
 * @param {number} paise
 * @param {boolean} [withSymbol=true]
 * @returns {string}
 */
export function paiseToRupees(paise, withSymbol = true) {
  const n = parseInt(paise, 10);
  if (!Number.isFinite(n) || n === 0) return withSymbol ? "₹0.00" : "0.00";
  const isNegative = n < 0;
  const abs = Math.abs(n);
  const whole = Math.floor(abs / 100);
  const fraction = String(abs % 100).padStart(2, "0");
  const formattedWhole = Number(whole).toLocaleString("en-IN");
  const formatted = `${isNegative ? "-" : ""}${formattedWhole}.${fraction}`;
  return withSymbol ? `₹${formatted}` : formatted;
}

/**
 * Simulates earn calculation matching backend rewardService:
 * floor(basePaise * rateBps / 10000), capped at maxCoinsPerBooking.
 * @param {object} params
 * @param {number|string} params.bookingAmountRupees
 * @param {number} params.rateBps
 * @param {number} [params.minEligiblePaise=0]
 * @param {number|null} [params.maxCoinsCap=null]
 * @returns {{ coins: number, rupeeValue: number, isCapped: boolean, isUnderMinimum: boolean }}
 */
export function simulateEarn({
  bookingAmountRupees,
  rateBps,
  minEligiblePaise = 0,
  maxCoinsCap = null,
}) {
  const basePaise = rupeesToPaise(bookingAmountRupees);
  const minPaise = parseInt(minEligiblePaise, 10) || 0;

  if (basePaise < minPaise) {
    return {
      coins: 0,
      rupeeValue: 0,
      isCapped: false,
      isUnderMinimum: true,
    };
  }

  const rawCoins = Math.floor((basePaise * (parseInt(rateBps, 10) || 0)) / 10000);
  const cap = maxCoinsCap != null && maxCoinsCap > 0 ? parseInt(maxCoinsCap, 10) : null;
  const isCapped = cap != null && rawCoins > cap;
  const finalCoins = isCapped ? cap : rawCoins;

  return {
    coins: finalCoins,
    rupeeValue: finalCoins / 100,
    isCapped,
    isUnderMinimum: false,
  };
}

/**
 * Simulates redemption ceiling:
 * maxRedemptionPct of bill amount, bounded by customer wallet coins.
 * @param {object} params
 * @param {number|string} params.billAmountRupees
 * @param {number} params.maxRedemptionPct
 * @param {number} [params.walletCoins=0]
 * @returns {{ maxCoinsAllowed: number, usableCoins: number, discountRupees: number }}
 */
export function simulateRedeem({
  billAmountRupees,
  maxRedemptionPct,
  walletCoins = 0,
}) {
  const billPaise = rupeesToPaise(billAmountRupees);
  const pct = Math.max(0, Math.min(100, parseInt(maxRedemptionPct, 10) || 0));
  // 1 coin = 1 paise discount
  const maxCoinsAllowed = Math.floor((billPaise * pct) / 100);
  const available = Math.max(0, parseInt(walletCoins, 10) || 0);
  const usableCoins = Math.min(available, maxCoinsAllowed);

  return {
    maxCoinsAllowed,
    usableCoins,
    discountRupees: usableCoins / 100,
  };
}
