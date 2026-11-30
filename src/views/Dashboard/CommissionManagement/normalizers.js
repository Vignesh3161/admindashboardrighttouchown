const isFiniteNumber = (value) => {
  if (value === null || value === undefined || value === "") return false;
  return Number.isFinite(Number(value));
};

export const firstFinite = (...values) => {
  for (const value of values) {
    if (isFiniteNumber(value)) return Number(value);
  }
  return 0;
};

export const round2 = (value) =>
  Math.round((Number(value) + Number.EPSILON) * 100) / 100;

export const shortId = (value, length = 6) => {
  if (!value) return "—";
  const str = String(value);
  return str.length <= length ? str : str.slice(-length);
};

export const formatCurrency = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "₹0";
  return `₹${number.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
};

export const formatPercent = (value) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0%";
  return `${round2(number)}%`;
};

export const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const isValidObjectId = (value) =>
  /^[a-f0-9]{24}$/i.test(String(value || "").trim());

export const normalizeServiceCommission = (item = {}, serviceById = new Map()) => {
  const rawServiceId = item.serviceId;
  const id =
    typeof rawServiceId === "object"
      ? rawServiceId?._id || rawServiceId?.id
      : rawServiceId || item._id;
  const service =
    serviceById.get(String(id)) ||
    (typeof rawServiceId === "object" ? rawServiceId : null);

  const livePercentage = firstFinite(
    item.livePercentage,
    item.commissionPercentage
  );
  const effectivePercentage = firstFinite(
    item.effectivePercentage,
    item.commissionPercentage,
    livePercentage
  );

  return {
    id: id ? String(id) : "",
    serviceName:
      item.serviceName || service?.serviceName || service?.name || "Service",
    category:
      service?.categoryId?.category ||
      service?.category?.name ||
      service?.categoryName ||
      service?.serviceType ||
      item.serviceType ||
      item.categoryName ||
      "—",
    livePercentage: round2(livePercentage),
    effectivePercentage: round2(effectivePercentage),
    ruleEffectiveFrom: item.ruleEffectiveFrom || item.effectiveFrom || null,
    ruleId: item.ruleId || null,
    isCustom: Boolean(item.ruleId),
    isServiceActive: item.isActive !== false && service?.isActive !== false,
    serviceCost: firstFinite(item.serviceCost, service?.serviceCost),
    discountedPrice: firstFinite(
      item.discountedPrice,
      service?.discountedPrice
    ),
    raw: item,
  };
};

export const computeRuleStats = (items = []) => {
  const total = items.length;
  const custom = items.filter((item) => item.isCustom).length;
  const active = items.filter((item) => item.isServiceActive).length;
  const percentages = items
    .map((item) => Number(item.effectivePercentage))
    .filter((value) => Number.isFinite(value));
  const average = percentages.length
    ? percentages.reduce((sum, value) => sum + value, 0) / percentages.length
    : 0;

  return {
    total,
    custom,
    defaults: total - custom,
    active,
    inactive: total - active,
    average: round2(average),
    highMargin: items.filter((item) => Number(item.effectivePercentage) > 20)
      .length,
    lowMargin: items.filter((item) => Number(item.effectivePercentage) < 10)
      .length,
  };
};

export const buildServiceRateMap = (items = []) => {
  const map = new Map();
  items.forEach((item) => {
    if (item.id) map.set(String(item.id), item.effectivePercentage);
  });
  return map;
};

const lookupRate = (rateMap, serviceId) => {
  if (!rateMap || !serviceId) return null;
  if (typeof rateMap.get === "function") {
    return rateMap.get(String(serviceId));
  }
  return rateMap[String(serviceId)];
};

export const normalizeBooking = (booking = {}, rateByServiceId = new Map()) => {
  const snapshot = booking.financialSnapshot || {};
  const serviceId =
    booking.serviceId?._id ||
    booking.serviceId ||
    booking.service?._id ||
    null;
  const serviceName =
    booking.serviceId?.serviceName ||
    booking.serviceName ||
    booking.service?.serviceName ||
    "Service";
  const customer = booking.customerId || {};
  const customerName =
    [customer.fname, customer.lname].filter(Boolean).join(" ") ||
    customer.name ||
    booking.customerName ||
    customer.mobileNumber ||
    "Customer";
  const customerMobile =
    customer.mobileNumber ||
    booking.customerMobile ||
    booking.mobileNumber ||
    "";

  const snapshotBase =
    Number(snapshot.baseAmountPaise) > 0
      ? Number(snapshot.baseAmountPaise) / 100
      : null;
  const snapshotTotal =
    Number(snapshot.totalAmountPaise) > 0
      ? Number(snapshot.totalAmountPaise) / 100
      : null;
  const snapshotCommission =
    snapshot.commissionAmountPaise !== undefined &&
    snapshot.commissionAmountPaise !== null
      ? Number(snapshot.commissionAmountPaise) / 100
      : null;
  const snapshotTechnician =
    snapshot.technicianAmountPaise !== undefined &&
    snapshot.technicianAmountPaise !== null
      ? Number(snapshot.technicianAmountPaise) / 100
      : null;

  const baseAmount = firstFinite(
    snapshotBase,
    booking.baseAmount,
    booking.serviceAmount,
    booking.serviceCost
  );
  const totalAmount = firstFinite(
    snapshotTotal,
    booking.totalAmount,
    booking.totalPrice,
    booking.amount,
    baseAmount
  );
  const commissionPercentage = firstFinite(
    booking.commissionPercentage,
    snapshot.commissionPercentage
  );
  const commissionAmount = firstFinite(
    booking.commissionAmount > 0 ? booking.commissionAmount : null,
    snapshotCommission,
    (baseAmount * commissionPercentage) / 100
  );
  const technicianAmount = firstFinite(
    booking.technicianAmount > 0 ? booking.technicianAmount : null,
    snapshotTechnician,
    totalAmount - commissionAmount
  );

  const defaultCommissionPct = firstFinite(
    lookupRate(rateByServiceId, serviceId),
    snapshot.commissionPercentage,
    commissionPercentage
  );

  return {
    id: booking._id || booking.bookingId || booking.id,
    bookingRef: booking.bookingId || booking._id || booking.id,
    serviceId: serviceId ? String(serviceId) : "",
    serviceName,
    customerName,
    customerMobile,
    baseAmount: round2(baseAmount),
    totalAmount: round2(totalAmount),
    commissionPercentage: round2(commissionPercentage),
    commissionAmount: round2(commissionAmount),
    technicianAmount: round2(technicianAmount),
    commissionOverridden: Boolean(
      booking.commissionOverridden ?? snapshot.commissionOverridden
    ),
    paymentStatus: booking.paymentStatus || "pending",
    settlementStatus: booking.settlementStatus || "pending",
    bookingStatus: String(booking.status || "").toUpperCase(),
    defaultCommissionPct: round2(defaultCommissionPct),
    createdAt: booking.createdAt || null,
    raw: booking,
  };
};

export const canOverrideBooking = (booking) => {
  if (!booking?.id) {
    return { allowed: false, reason: "Booking ID is missing." };
  }

  const paymentStatus = String(booking.paymentStatus || "").toLowerCase();
  const settlementStatus = String(
    booking.settlementStatus || ""
  ).toLowerCase();
  const bookingStatus = String(booking.bookingStatus || "").toUpperCase();

  if (paymentStatus === "paid") {
    return {
      allowed: false,
      reason: "Commission cannot be changed after payment.",
    };
  }
  if (settlementStatus === "settled") {
    return {
      allowed: false,
      reason: "Commission cannot be changed after settlement.",
    };
  }
  if (["CANCELLED", "REFUNDED", "EXPIRED"].includes(bookingStatus)) {
    return {
      allowed: false,
      reason: "Cancelled, refunded, or expired bookings cannot be overridden.",
    };
  }

  return { allowed: true, reason: "" };
};

export const validatePercentage = (value, max = 100) => {
  if (value === "" || value === null || value === undefined) {
    return "Enter a commission percentage.";
  }
  const number = Number(value);
  if (!Number.isFinite(number)) return "Enter a valid number.";
  if (number < 0) return "Commission cannot be negative.";
  if (number > max) return `Commission cannot exceed ${max}%.`;
  return "";
};

export const buildOverridePayload = (percentage, reason) => ({
  commissionPercentage: Number(percentage),
  reason: String(reason || "").trim(),
});

export const buildRatePayload = (percentage, reason) => ({
  commissionPercentage: Number(percentage),
  reason: String(reason || "").trim(),
});

export const normalizeAuditLog = (log = {}) => {
  const actor = log.actor;
  const actorId =
    typeof actor === "string"
      ? actor
      : actor?._id || actor?.id || null;
  const actorName =
    typeof actor === "object" && actor
      ? [actor.fname, actor.lname].filter(Boolean).join(" ") ||
        actor.name ||
        null
      : null;

  return {
    id: log._id || log.id,
    action: log.action || "UNKNOWN",
    actorId,
    actorName,
    actorRole:
      log.actorRole ||
      (typeof actor === "object" && actor ? actor.role : null) ||
      "System",
    targetType: log.targetType || "—",
    targetId: log.targetId || null,
    reason: log.reason || "",
    before: log.before ?? null,
    after: log.after ?? null,
    metadata: log.metadata ?? null,
    createdAt: log.createdAt || null,
    raw: log,
  };
};

export const actorLabel = (log) => {
  if (!log) return "System";
  if (log.actorName) return log.actorName;
  if (log.actorId) {
    return `${log.actorRole || "System"} • ${shortId(log.actorId)}`;
  }
  return log.actorRole || "System";
};

export const targetLabel = (log) => {
  if (!log) return "—";
  const type = log.targetType || "—";
  return log.targetId ? `${type} • ${shortId(log.targetId)}` : type;
};

export const getAuditRateChange = (log) => {
  const before = log?.before || {};
  const after = log?.after || {};
  const beforePercentage =
    before.commissionPercentage ??
    before.financialSnapshot?.commissionPercentage ??
    null;
  const afterPercentage =
    after.commissionPercentage ??
    after.financialSnapshot?.commissionPercentage ??
    null;
  return {
    beforePercentage:
      beforePercentage === null ? null : round2(beforePercentage),
    afterPercentage:
      afterPercentage === null ? null : round2(afterPercentage),
  };
};

const csvCell = (value) => {
  if (value === null || value === undefined) return '""';
  const text =
    typeof value === "object" ? JSON.stringify(value) : String(value);
  return `"${text.replace(/"/g, '""')}"`;
};

export const toCsv = (headers = [], rows = []) =>
  [
    headers.map(csvCell).join(","),
    ...rows.map((row) => row.map(csvCell).join(",")),
  ].join("\n");

export const downloadTextFile = (
  filename,
  content,
  mimeType = "text/csv;charset=utf-8;"
) => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
