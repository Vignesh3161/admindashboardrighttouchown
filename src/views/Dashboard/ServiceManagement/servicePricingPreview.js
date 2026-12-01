/**
 * Shared pure pricing math for the Admin Service Editor.
 * Mirrors the backend inclusive-GST + post-discount selling price formula:
 *   sellingPrice = round2(mrp * (1 - clamp(discountPct, 0, 100) / 100))
 *   inclusiveBase = gstRate > 0 ? sellingPrice / (1 + gstRate / 100) : sellingPrice
 *   gstIncludedAmount = max(0, sellingPrice - inclusiveBase)
 *   calculatedTechPayout = max(0, inclusiveBase - (inclusiveBase * commissionPct / 100))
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

export function computeServiceEditorPreview({
  serviceCost = 0,
  serviceDiscountPercentage = 0,
  commissionPercentage = 0,
  gstPercentage = 0,
} = {}) {
  const mrpPrice = Math.max(0, Number(serviceCost) || 0);
  const discountPct = clampDiscountPercentage(serviceDiscountPercentage);
  const sellingPrice = Math.round(mrpPrice * (1 - discountPct / 100) * 100) / 100;
  const discountAmount = Math.round((mrpPrice - sellingPrice) * 100) / 100;

  const commission = resolveCommissionPercentage(commissionPercentage);
  const gstRate = Math.max(0, Number(gstPercentage) || 0);
  const inclusiveBase = gstRate > 0 ? sellingPrice / (1 + gstRate / 100) : sellingPrice;
  const gstIncludedAmount = Math.max(0, sellingPrice - inclusiveBase);
  const calculatedTechPayout = Math.max(
    0,
    inclusiveBase - (inclusiveBase * commission) / 100
  );

  return {
    mrpPrice,
    discountPct,
    discountAmount,
    sellingPrice,
    commission,
    gstRate,
    inclusiveBase,
    gstIncludedAmount,
    calculatedTechPayout,
  };
}
