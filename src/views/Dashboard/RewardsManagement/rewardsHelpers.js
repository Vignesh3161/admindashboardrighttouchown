// src/views/Dashboard/RewardsManagement/rewardsHelpers.js
// Number parsing, financial conversion, IST date formatting, and transaction directional logic.

const istDateFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

/**
 * Parses integer value, preserving 0 as a valid number.
 * Returns undefined ONLY for empty string, null, or undefined.
 * Returns undefined if non-numeric.
 */
export const toIntOrUndefined = (v) => {
  if (v === "" || v === null || v === undefined) return undefined;
  const num = Number(v);
  if (!Number.isFinite(num)) return undefined;
  return Math.floor(num);
};

/**
 * Validates integer boundaries for policy forms.
 * Returns an error string or null if valid.
 */
export const validatePolicyField = (field, value) => {
  if (value === "" || value === null || value === undefined) return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return "Must be a non-negative number";
  if (field === "maxRedemptionPct" && num > 100) return "Maximum redemption cannot exceed 100%";
  if (field === "rewardRateBps" && num > 10000) return "Rate cannot exceed 10,000 bps (100%)";
  if (field === "expiryMonths" && (num < 1 || num > 60)) return "Expiry duration must be between 1 and 60 months";
  return null;
};

/**
 * Determines transaction direction, prefix sign, and color scheme.
 * EARN and RESTORE are credits (+).
 * REDEEM, EXPIRE, and REVERSAL are debits (-).
 * RELEASE is neutral hold release.
 */
export const getTransactionSignAndColor = (type, coins = 0) => {
  const t = String(type || "").toUpperCase();
  if (t === "EARN" || t === "RESTORE" || t === "BONUS" || t === "MILESTONE") {
    return {
      sign: "+",
      colorScheme: "green",
      textColor: "green.600",
      displayAmount: `+${Number(coins || 0).toLocaleString("en-IN")}`,
      isCredit: true,
    };
  }
  if (t === "RELEASE") {
    return {
      sign: "",
      colorScheme: "purple",
      textColor: "purple.600",
      displayAmount: Number(coins || 0).toLocaleString("en-IN"),
      isCredit: false,
    };
  }
  // REDEEM, EXPIRE, REVERSAL, CLAWBACK
  return {
    sign: "-",
    colorScheme: t === "EXPIRE" ? "gray" : t === "REVERSAL" || t === "CLAWBACK" ? "red" : "blue",
    textColor: t === "EXPIRE" ? "gray.600" : t === "REVERSAL" || t === "CLAWBACK" ? "red.600" : "blue.600",
    displayAmount: `-${Number(coins || 0).toLocaleString("en-IN")}`,
    isCredit: false,
  };
};

/**
 * Formats ISO date string into Indian Standard Time (Asia/Kolkata).
 */
export const formatISTDateTime = (dateVal) => {
  if (!dateVal) return "—";
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "—";
    return istDateFormatter.format(d);
  } catch {
    return "—";
  }
};

/**
 * Formats a number with Indian numbering grouping (e.g., 10,00,000).
 */
export const formatKpiNumber = (val) => {
  if (val == null || val === "—") return "—";
  const n = Number(val);
  return Number.isFinite(n) ? n.toLocaleString("en-IN") : String(val);
};
