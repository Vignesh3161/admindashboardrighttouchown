/**
 * Shared pure pricing math for the Admin Service Editor.
 * Mirrors the backend post-discount selling price formula:
 *   sellingPrice = round2(mrp * (1 - clamp(discountPct, 0, 100) / 100))
 * v4 (default): sellingPrice is the ex-GST base, GST is added on top.
 * v3 (legacy): sellingPrice is GST-inclusive, GST is extracted from it.
 *   calculatedTechPayout = max(0, exGstBase - (exGstBase * commissionPct / 100))
 */
export function clampDiscountPercentage(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
}

export function resolveCommissionPercentage(value) {
  if (value === "" || value === undefined || value === null) return 0;
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(50, Math.max(0, n));
}

const roundCurrency = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export function computeServiceEditorPreview({
  serviceCost = 0,
  serviceDiscountPercentage = 0,
  commissionPercentage = 0,
  gstPercentage = 0,
  gstModel = "inclusive_v3",
  commissionGstPercentage = 0,
  tcsPercentage = 0,
  tcsEnabled = false,
} = {}) {
  const mrpPrice = Math.max(0, Number(serviceCost) || 0);
  const discountPct = clampDiscountPercentage(serviceDiscountPercentage);
  const sellingPrice = roundCurrency(mrpPrice * (1 - discountPct / 100));
  const discountAmount = roundCurrency(mrpPrice - sellingPrice);

  const commission = resolveCommissionPercentage(commissionPercentage);
  const gstRate = Math.max(0, Number(gstPercentage) || 0);
  const exclusive = gstModel === "exclusive_v4";
  const inclusiveBase = exclusive
    ? sellingPrice
    : gstRate > 0
      ? roundCurrency(sellingPrice / (1 + gstRate / 100))
      : sellingPrice;
  const gstIncludedAmount = Math.max(0, roundCurrency(sellingPrice - inclusiveBase));
  const gstAmount = exclusive
    ? roundCurrency((sellingPrice * gstRate) / 100)
    : gstIncludedAmount;
  const customerPrice = exclusive ? roundCurrency(sellingPrice + gstAmount) : sellingPrice;
  const mrpGstAmount = exclusive ? roundCurrency((mrpPrice * gstRate) / 100) : 0;
  const mrpWithGst = exclusive ? roundCurrency(mrpPrice + mrpGstAmount) : mrpPrice;
  const discountAmountGross = Math.max(0, roundCurrency(mrpWithGst - customerPrice));

  const commissionAmount = roundCurrency((inclusiveBase * commission) / 100);
  const commissionGstAmount = exclusive
    ? roundCurrency(
        (commissionAmount * Math.max(0, Number(commissionGstPercentage) || 0)) / 100
      )
    : 0;
  const tcsAmount =
    exclusive && tcsEnabled
      ? roundCurrency((inclusiveBase * Math.max(0, Number(tcsPercentage) || 0)) / 100)
      : 0;
  const technicianPayout = Math.max(
    0,
    roundCurrency(
      exclusive
        ? customerPrice - commissionAmount - commissionGstAmount - tcsAmount
        : inclusiveBase - commissionAmount
    )
  );
  const technicianGstLiability = exclusive ? gstAmount : 0;
  const technicianNetAfterGst = Math.max(
    0,
    roundCurrency(technicianPayout - technicianGstLiability)
  );
  const platformNetRevenue = commissionAmount;
  const platformCashRetained = roundCurrency(
    commissionAmount + commissionGstAmount + tcsAmount
  );

  return {
    mrpPrice,
    mrpWithGst,
    discountPct,
    discountAmount,
    discountAmountGross,
    sellingPrice,
    commission,
    commissionAmount,
    commissionGstPercentage: Math.max(0, Number(commissionGstPercentage) || 0),
    commissionGstAmount,
    tcsPercentage: Math.max(0, Number(tcsPercentage) || 0),
    tcsEnabled: Boolean(tcsEnabled),
    tcsAmount,
    gstRate,
    exclusive,
    inclusiveBase,
    gstIncludedAmount,
    gstAmount,
    customerPrice,
    technicianPayout,
    technicianGstLiability,
    technicianNetAfterGst,
    platformNetRevenue,
    platformCashRetained,
    calculatedTechPayout: technicianPayout,
  };
}
