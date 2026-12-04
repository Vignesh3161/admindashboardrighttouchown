export const toPaise = (value) => {
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.round(n);
};

export const toPaiseFromRupees = (value) => {
  if (value == null || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
};

export const getRequestedPaise = (item = {}) => {
  const financials = item.financials || {};
  const candidates = [
    item.requestedAmountPaise,
    item.amountPaise,
    financials.requestedAmountPaise,
    toPaiseFromRupees(item.amount),
    toPaiseFromRupees(financials.requestedAmount),
    toPaiseFromRupees(item.requestedAmount),
  ];
  for (const value of candidates) {
    const paise = toPaise(value);
    if (paise != null && paise > 0) return paise;
  }
  return 0;
};

export const getDeductionPaise = (item = {}) => {
  const financials = item.financials || {};
  const commission = toPaise(item.commissionDeductionPaise ?? financials.commissionDeductionPaise ?? toPaiseFromRupees(item.commissionDeduction ?? financials.commissionDeduction)) || 0;
  const penalty = toPaise(item.penaltyDeductionPaise ?? financials.penaltyDeductionPaise ?? toPaiseFromRupees(item.penaltyDeduction ?? financials.penaltyDeduction)) || 0;
  const tds = toPaise(item.tdsDeductedPaise ?? financials.tdsDeductedPaise ?? toPaiseFromRupees(item.tdsDeducted ?? financials.tdsDeducted)) || 0;
  const other = toPaise(item.otherDeductionsPaise ?? financials.otherDeductionsPaise ?? toPaiseFromRupees(item.otherDeductions ?? financials.otherDeductions)) || 0;
  return commission + penalty + tds + other;
};

export const getNetPaise = (item = {}) => {
  const financials = item.financials || {};
  const candidates = [
    item.netPayoutAmountPaise,
    financials.netPayoutAmountPaise,
    toPaiseFromRupees(item.netPayoutAmount),
    toPaiseFromRupees(financials.netPayoutAmount),
  ];
  for (const value of candidates) {
    const paise = toPaise(value);
    if (paise != null && paise > 0) return paise;
  }
  const requested = getRequestedPaise(item);
  const deductions = getDeductionPaise(item);
  return Math.max(0, requested - deductions);
};

export const normalizeWithdrawal = (item = {}) => {
  const financials = item.financials || {};
  const requestedAmountPaise = getRequestedPaise(item);
  const netPayoutAmountPaise = getNetPaise(item);
  const commissionDeductionPaise = toPaise(
    item.commissionDeductionPaise ?? financials.commissionDeductionPaise
  ) || 0;
  const penaltyDeductionPaise = toPaise(
    item.penaltyDeductionPaise ?? financials.penaltyDeductionPaise
  ) || 0;
  const otherDeductionsPaise = toPaise(
    item.otherDeductionsPaise ?? financials.otherDeductionsPaise
  ) || 0;
  const tdsDeductedPaise =
    toPaise(
      item.tdsDeductedPaise ??
        financials.tdsDeductedPaise ??
        toPaiseFromRupees(item.tdsDeducted ?? financials.tdsDeducted)
    ) || 0;
  const tdsSection = item.tdsSection ?? financials.tdsSection ?? null;
  const tdsRateBps = item.tdsRateBps ?? financials.tdsRateBps ?? 0;
  const payoutCode = item.payoutCode ?? financials.payoutCode ?? null;
  const proofUrl = item.proofUrl ?? financials.proofUrl ?? null;
  const totalDeductionsPaise =
    commissionDeductionPaise +
    penaltyDeductionPaise +
    tdsDeductedPaise +
    otherDeductionsPaise;

  return {
    ...item,
    payoutCode,
    proofUrl,
    requestedAmountPaise,
    netPayoutAmountPaise,
    commissionDeductionPaise,
    penaltyDeductionPaise,
    tdsDeductedPaise,
    tdsRateBps,
    tdsSection,
    otherDeductionsPaise,
    hasLegacyDeductions: Boolean(item.hasLegacyDeductions || totalDeductionsPaise > 0),
    financials: {
      ...financials,
      payoutCode,
      proofUrl,
      requestedAmountPaise,
      requestedAmount: requestedAmountPaise / 100,
      netPayoutAmountPaise,
      netPayoutAmount: netPayoutAmountPaise / 100,
      commissionDeductionPaise,
      commissionDeduction: commissionDeductionPaise / 100,
      penaltyDeductionPaise,
      penaltyDeduction: penaltyDeductionPaise / 100,
      tdsDeductedPaise,
      tdsDeducted: tdsDeductedPaise / 100,
      tdsRateBps,
      tdsSection,
      otherDeductionsPaise,
      otherDeductions: otherDeductionsPaise / 100,
    },
  };
};
