const toFiniteNumber = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

export const resolvePenaltyPaise = (record) => {
  if (!record || typeof record !== "object") return 0;

  const sources = [record, record.financials].filter(
    (source) => source && typeof source === "object"
  );

  for (const source of sources) {
    const paise = toFiniteNumber(source.penaltyDeductionPaise);
    if (paise !== null) return Math.round(paise);
  }

  for (const source of sources) {
    const rupees = toFiniteNumber(source.penaltyAmount);
    if (rupees !== null) return Math.round(rupees * 100);
  }

  for (const source of sources) {
    const rupees = toFiniteNumber(source.penaltyDeduction);
    if (rupees !== null) return Math.round(rupees * 100);
  }

  return 0;
};

export const resolveLedgerPenaltyRupees = (value) => {
  const num = toFiniteNumber(value);
  return num === null ? 0 : num;
};
