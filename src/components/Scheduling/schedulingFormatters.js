// src/components/Scheduling/schedulingFormatters.js
// Human-friendly data formatters and translators for scheduling & dispatch data

/**
 * Format date and time in an intuitive, human-friendly readable string
 * e.g. "Today at 2:30 PM", "Yesterday at 11:15 AM", or "12 Nov 2026, 4:00 PM"
 */
export const BUSINESS_TIMEZONE = "Asia/Kolkata";

export const formatIstDateKey = (dateVal = new Date()) => {
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-CA", { timeZone: BUSINESS_TIMEZONE });
  } catch {
    return "";
  }
};

export const formatFriendlyDateTime = (dateVal) => {
  if (!dateVal) return "—";
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return String(dateVal);

    const now = new Date();
    const dKey = formatIstDateKey(d);
    const todayKey = formatIstDateKey(now);
    const yesterdayKey = formatIstDateKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));

    const timeStr = d.toLocaleTimeString("en-IN", {
      timeZone: BUSINESS_TIMEZONE,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });

    if (dKey && dKey === todayKey) return `Today at ${timeStr} IST`;
    if (dKey && dKey === yesterdayKey) return `Yesterday at ${timeStr} IST`;

    return `${d.toLocaleDateString("en-IN", {
      timeZone: BUSINESS_TIMEZONE,
      day: "numeric",
      month: "short",
      year: "numeric",
    })}, ${timeStr} IST`;
  } catch (e) {
    return String(dateVal);
  }
};

/**
 * Format relative time (e.g. "2 mins ago", "1 hour ago", "Just now")
 */
export const formatFriendlyRelativeTime = (dateVal) => {
  if (!dateVal) return "—";
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "—";

    const diffMs = Date.now() - d.getTime();
    if (diffMs < 0) return "Upcoming";

    const diffSecs = Math.floor(diffMs / 1000);
    if (diffSecs < 60) return "Just now";

    const diffMins = Math.floor(diffSecs / 60);
    if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? "s" : ""} ago`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hr${diffHours > 1 ? "s" : ""} ago`;

    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;

    return d.toLocaleDateString("en-IN", {
      timeZone: BUSINESS_TIMEZONE,
      day: "numeric",
      month: "short",
    });
  } catch (e) {
    return "—";
  }
};

/**
 * Clean INR Currency Formatter (handles both paise and rupees)
 */
export const formatFriendlyCurrency = (amountPaiseOrRupees, isPaise = false) => {
  if (amountPaiseOrRupees == null) return "₹0.00";
  const num = Number(amountPaiseOrRupees);
  if (isNaN(num)) return "₹0.00";

  const rupees = isPaise ? num / 100 : num;
  return `₹${rupees.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

/**
 * Clean human-readable address formatter from string or object
 */
export const formatFriendlyAddress = (addr) => {
  if (!addr) return "Customer address not specified";
  if (typeof addr === "string") return addr;

  const parts = [];
  if (addr.houseNumber || addr.doorNumber) parts.push(`Door ${addr.houseNumber || addr.doorNumber}`);
  if (addr.addressLine) parts.push(addr.addressLine);
  if (addr.addressLine1 || addr.street) parts.push(addr.addressLine1 || addr.street);
  if (addr.addressLine2) parts.push(addr.addressLine2);
  if (addr.landmark) parts.push(`Near ${addr.landmark}`);
  if (addr.area || addr.locality || addr.city) {
    parts.push(addr.area || addr.locality || addr.city);
  }
  if (addr.state) parts.push(addr.state);
  if (addr.postalCode || addr.pincode) parts.push(`PIN: ${addr.postalCode || addr.pincode}`);
  if (addr.country) parts.push(addr.country);

  return parts.length > 0 ? parts.join(", ") : "Address on file";
};

const firstText = (...values) => {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
};

const isValidPhone = (val) => {
  if (!val) return false;
  const str = String(val).trim();
  if (/^[0-9a-fA-F]{24}$/.test(str)) return false;
  const cleaned = str.replace(/[^\d+]/g, "");
  return cleaned.length >= 7 && cleaned.length <= 16;
};

const personFullName = (person) => {
  if (!person) return "";
  if (typeof person === "string" && person.trim()) {
    const trimmed = person.trim();
    if (!/^[0-9a-fA-F]{24}$/.test(trimmed)) {
      return trimmed;
    }
    return "";
  }
  if (typeof person !== "object") return "";
  const direct = firstText(
    person.name,
    person.fullName,
    person.displayName,
    person.customerName,
    person.technicianName,
    person.clientName,
    person.reportedBy,
    person.userName,
    person.contactName
  );
  if (direct && !/^[0-9a-fA-F]{24}$/.test(direct)) return direct;

  const firstName = firstText(person.fname, person.firstName);
  const lastName = firstText(person.lname, person.lastName);
  const combined = `${firstName} ${lastName}`.trim();
  if (combined && !/^[0-9a-fA-F]{24}$/.test(combined)) return combined;

  return (
    personFullName(person.userId) ||
    personFullName(person.user) ||
    personFullName(person.profile) ||
    personFullName(person.customer) ||
    personFullName(person.customerDetails) ||
    personFullName(person.customerSnapshot) ||
    personFullName(person.customerId)
  );
};

const personPhoneNumber = (person) => {
  if (!person) return "";
  if (typeof person === "string" && person.trim()) {
    const trimmed = person.trim();
    if (isValidPhone(trimmed)) return trimmed;
    return "";
  }
  if (typeof person !== "object") return "";
  const raw = firstText(
    person.mobileNumber,
    person.mobile,
    person.phone,
    person.phoneNumber,
    person.customerPhone,
    person.customerMobile,
    person.contactNumber,
    person.contactPhone,
    person.contact,
    person.userId?.mobileNumber,
    person.userId?.phone,
    person.userId?.mobile,
    person.user?.mobileNumber,
    person.user?.phone,
    person.user?.mobile,
    person.profile?.mobileNumber,
    person.profile?.phone,
    person.customerDetails?.mobileNumber,
    person.customerDetails?.phone,
    person.customerSnapshot?.mobileNumber,
    person.customerSnapshot?.phone
  );
  if (isValidPhone(raw)) return raw;
  return "";
};

export const getBookingCustomerPhone = (booking, customerLookup = null) => {
  if (!booking) return "";

  const custId =
    typeof booking.customerId === "string"
      ? booking.customerId
      : booking.customerId?._id
      ? String(booking.customerId._id)
      : null;
  const lookupUser =
    customerLookup && custId
      ? typeof customerLookup.get === "function"
        ? customerLookup.get(custId)
        : customerLookup[custId]
      : null;

  const phone =
    personPhoneNumber(booking.customerSnapshot) ||
    personPhoneNumber(booking.customerId) ||
    personPhoneNumber(lookupUser) ||
    personPhoneNumber(booking.customerDetails) ||
    personPhoneNumber(booking.customer) ||
    personPhoneNumber(booking.user) ||
    personPhoneNumber(booking.userId) ||
    personPhoneNumber(booking.client) ||
    firstText(
      booking.customerPhone,
      booking.customerMobile,
      booking.mobileNumber,
      booking.mobile,
      booking.phone,
      booking.phoneNumber,
      booking.contactNumber,
      booking.contactPhone,
      booking.addressSnapshot?.phone,
      booking.addressSnapshot?.mobileNumber,
      booking.addressSnapshot?.mobile,
      booking.addressSnapshot?.contactNumber,
      booking.address?.phone,
      booking.address?.mobileNumber,
      booking.address?.mobile,
      booking.address?.contactNumber,
      booking.addressId?.phone,
      booking.addressId?.mobileNumber,
      booking.addressId?.mobile
    );

  return isValidPhone(phone) ? phone : "";
};

export const getBookingCustomerName = (booking, customerLookup = null) => {
  if (!booking) return "Customer";

  const custId =
    typeof booking.customerId === "string"
      ? booking.customerId
      : booking.customerId?._id
      ? String(booking.customerId._id)
      : null;
  const lookupUser =
    customerLookup && custId
      ? typeof customerLookup.get === "function"
        ? customerLookup.get(custId)
        : customerLookup[custId]
      : null;

  const name =
    personFullName(booking.customerSnapshot) ||
    personFullName(booking.customerId) ||
    personFullName(lookupUser) ||
    personFullName(booking.customerDetails) ||
    personFullName(booking.customer) ||
    personFullName(booking.user) ||
    personFullName(booking.userId) ||
    personFullName(booking.client) ||
    personFullName(booking.clientDetails) ||
    firstText(
      booking.customerName,
      booking.clientName,
      booking.reportedBy,
      booking.userName,
      booking.name,
      booking.addressSnapshot?.name,
      booking.addressSnapshot?.fullName,
      booking.addressSnapshot?.recipientName,
      booking.addressSnapshot?.contactName,
      booking.address?.name,
      booking.address?.fullName,
      booking.address?.customerName,
      booking.address?.recipientName,
      booking.addressId?.name,
      booking.addressId?.fullName,
      booking.addressId?.recipientName
    );

  if (name && !/^[0-9a-fA-F]{24}$/.test(name)) return name;

  const phone = getBookingCustomerPhone(booking, customerLookup);
  if (phone) return `Customer (${phone})`;

  const email =
    booking?.customerId?.email ||
    lookupUser?.email ||
    booking?.customerSnapshot?.email ||
    booking?.customer?.email ||
    booking?.customerEmail;
  if (email) return email;

  return "Customer";
};

export const getBookingCustomerEmail = (booking, customerLookup = null) => {
  if (!booking) return "";
  const custId =
    typeof booking.customerId === "string"
      ? booking.customerId
      : booking.customerId?._id
      ? String(booking.customerId._id)
      : null;
  const lookupUser =
    customerLookup && custId
      ? typeof customerLookup.get === "function"
        ? customerLookup.get(custId)
        : customerLookup[custId]
      : null;

  return firstText(
    booking?.customerId?.email,
    lookupUser?.email,
    booking?.customerSnapshot?.email,
    booking?.customer?.email,
    booking?.customerEmail,
    booking?.user?.email,
    booking?.userId?.email
  );
};

const normalizeStatusKey = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");

export const getLatestAssignmentAttempt = (booking) => {
  const attempts = Array.isArray(booking?.assignmentAttempts)
    ? booking.assignmentAttempts
    : [];
  return attempts.length ? attempts[attempts.length - 1] : null;
};

export const getAssignmentReleaseLabel = (reason) => {
  const key = normalizeStatusKey(reason);
  const labels = {
    on_the_way_timeout: "On-the-way timeout",
    schedule_travel_no_show: "Scheduled travel no-show",
    technician_cancel: "Technician cancelled",
    customer_cancel: "Customer cancelled",
    booking_expired: "Booking expired",
    technician_no_action: "Technician no action",
    no_technician_accept: "No technician accepted",
    slot_hold_expired: "Slot hold expired",
  };
  return labels[key] || (reason ? String(reason).replace(/_/g, " ") : "");
};

export const getExpiredBookingDescription = (booking) => {
  const latestAssignment = getLatestAssignmentAttempt(booking);
  if (
    booking?.cancelReason === "technician_no_action" ||
    latestAssignment?.status === "released"
  ) {
    return "The assigned technician was released and no replacement accepted before the booking expired.";
  }
  if (booking?.cancelReason === "slot_hold_expired") {
    return "The slot hold expired before a technician accepted the booking.";
  }
  return "No technician accepted before the booking expired.";
};

export const getBookingTechnicianInfo = (booking) => {
  if (!booking) return null;
  const latestAssignment = getLatestAssignmentAttempt(booking);
  const statusKey = normalizeStatusKey(booking.status);
  const assignmentStatusKey = normalizeStatusKey(booking.assignmentStatus);
  const isCompleted = statusKey === "completed";
  const isHistoricalStatus = ["expired", "cancelled", "canceled"].includes(
    statusKey
  );
  const resolveIsCurrent = (hasTechnician) =>
    Boolean(hasTechnician) &&
    !isHistoricalStatus &&
    (isCompleted || assignmentStatusKey !== "released");
  const hasCurrentTechnician = Boolean(
    booking.technicianId ||
      booking.technician ||
      booking.assignedTechnician ||
      booking.technicianDetails ||
      booking.acceptedTechnician ||
      booking.provider
  );
  const isCurrent = resolveIsCurrent(hasCurrentTechnician);

  const sources = [
    booking.technician,
    booking.technicianId,
    booking.assignedTechnician,
    booking.technicianDetails,
    booking.acceptedTechnician,
    booking.provider,
  ];

  for (const source of sources) {
    if (!source || typeof source !== "object") continue;
    const name = personFullName(source);
    const phone = personPhoneNumber(source);
    if (name || phone) {
      return {
        name: name || "Technician",
        phone,
        mobileNumber: phone,
        id: firstText(source._id, source.id, source.technicianId),
        raw: source,
        isCurrent,
        isCompleted,
        latestAssignment,
      };
    }
  }

  const snapshot = booking.technicianSnapshot || {};
  const name = firstText(
    snapshot.name,
    booking.technicianName,
    booking.assignedTechnicianName
  );
  const phone = firstText(
    snapshot.mobile,
    snapshot.phone,
    booking.technicianMobile,
    booking.technicianPhone
  );

  if (!name && !phone) return null;

  return {
    name: name || "Technician",
    phone,
    mobileNumber: phone,
    id: firstText(
      snapshot._id,
      snapshot.id,
      typeof booking.technicianId === "string" ? booking.technicianId : "",
      booking.technicianId?._id,
      latestAssignment?.technicianId ? String(latestAssignment.technicianId) : ""
    ),
    raw: snapshot,
    isCurrent: resolveIsCurrent(Boolean(name || phone)),
    isCompleted,
    latestAssignment,
  };
};

export const getBookingScheduleInfo = (booking) => {
  if (!booking) return { date: null, timeLabel: "" };
  const date =
    booking.scheduledAt ||
    booking.slotStartAt ||
    booking.bookingDate ||
    booking.scheduledDate ||
    booking.date ||
    booking.slotDate ||
    booking.scheduledFor ||
    booking.serviceDate ||
    booking.appointmentDate ||
    booking.scheduledDateLocal ||
    booking.execution?.scheduledAt ||
    booking.execution?.date ||
    booking.createdAt ||
    null;

  let timeLabel = firstText(
    booking.slotLabel,
    booking.scheduledTimeLocal,
    booking.slotValue,
    booking.bookingTime,
    booking.slotTime,
    booking.scheduledTime,
    booking.timeSlot,
    booking.timeslot,
    booking.time
  );

  if (!timeLabel && booking.slot) {
    if (typeof booking.slot === "string") {
      timeLabel = booking.slot;
    } else if (typeof booking.slot === "object") {
      if (booking.slot.label) {
        timeLabel = booking.slot.label;
      } else if (booking.slot.from && booking.slot.to) {
        timeLabel = `${booking.slot.from} - ${booking.slot.to}`;
      } else if (booking.slot.startTime && booking.slot.endTime) {
        timeLabel = `${booking.slot.startTime} - ${booking.slot.endTime}`;
      } else if (booking.slot.start && booking.slot.end) {
        timeLabel = `${booking.slot.start} - ${booking.slot.end}`;
      } else if (booking.slot.slot) {
        timeLabel = String(booking.slot.slot);
      }
    }
  }

  if (!timeLabel && booking.execution?.slot) {
    const es = booking.execution.slot;
    if (typeof es === "string") timeLabel = es;
    else if (typeof es === "object") {
      timeLabel = es.label || `${es.from || es.start || ""} - ${es.to || es.end || ""}`.trim();
    }
  }

  return { date, timeLabel };
};

export const getBookingAmount = (booking) => {
  if (!booking) return 0;
  const paiseCandidates = [
    booking.financialSnapshot?.totalAmountPaise,
    booking.totalAmountPaise,
    booking.paidAmountPaise,
  ];
  for (const value of paiseCandidates) {
    const amount = Number(value);
    if (Number.isFinite(amount) && amount > 0) return amount / 100;
  }

  const rupeeCandidates = [
    booking.baseAmount,
    booking.amount,
    booking.finalAmount,
    booking.totalAmount,
    booking.grandTotal,
    booking.paidAmount,
    booking.pricing?.totalAmount,
    booking.pricing?.finalAmount,
    booking.serviceId?.serviceCost,
  ];
  for (const value of rupeeCandidates) {
    const amount = Number(value);
    if (Number.isFinite(amount) && amount > 0) return amount;
  }
  return 0;
};

export const normalizeBroadcastAudit = (raw) => {
  if (!raw) return null;
  const root =
    raw?.result && typeof raw.result === "object"
      ? raw.result
      : raw?.data && typeof raw.data === "object"
      ? raw.data
      : raw;
  if (!root) return null;

  const payload = root.broadcastAudit || root.audit || root;
  const candidateSource = Array.isArray(payload)
    ? payload
    : payload?.candidates || payload?.offers || payload?.deliveries || [];

  const candidates = (Array.isArray(candidateSource) ? candidateSource : []).map(
    (candidate) => ({
      ...candidate,
      offeredAt:
        candidate.offeredAt ||
        candidate.notifiedAt ||
        candidate.sentAt ||
        candidate.createdAt ||
        null,
      respondedAt:
        candidate.respondedAt ||
        candidate.acceptedAt ||
        candidate.releasedAt ||
        candidate.rejectedAt ||
        candidate.declinedAt ||
        candidate.expiredAt ||
        null,
    })
  );

  return {
    ...(Array.isArray(payload) ? {} : payload),
    bookingId: root.bookingId || payload?.bookingId,
    status: root.status || payload?.status,
    bookingType: root.bookingType || payload?.bookingType,
    version:
      root.activeBroadcastVersion ||
      payload?.activeBroadcastVersion ||
      payload?.version ||
      1,
    assignedTechnicianId:
      root.assignedTechnicianId || payload?.assignedTechnicianId,
    candidates,
    broadcasts: Array.isArray(root.broadcasts) ? root.broadcasts : [],
    offers: Array.isArray(root.offers) ? root.offers : [],
    dispatchOutbox: Array.isArray(root.dispatchOutbox) ? root.dispatchOutbox : [],
    auditLogs: Array.isArray(root.auditLogs) ? root.auditLogs : [],
    timeline: Array.isArray(root.timeline) ? root.timeline : [],
  };
};

/**
 * Human-friendly explanation of dispatch errors
 */
export const formatFriendlyDispatchError = (err) => {
  if (!err) return { title: "Unknown error", details: "No error details logged." };

  let raw = "";
  if (typeof err === "object") {
    raw = err.message || err.error || err.lastError || err.reason || JSON.stringify(err);
  } else {
    raw = String(err);
  }

  const low = raw.toLowerCase();

  if (low.includes("econnrefused") || low.includes("redis")) {
    return {
      title: "Connection Issue",
      details: "Could not reach the auto-dispatch service. Check status and restart auto-dispatch under Advanced.",
      raw,
    };
  }

  if (low.includes("duplicate") || low.includes("conflict") || low.includes("409") || low.includes("already queued")) {
    return {
      title: "Already Sending",
      details: "This booking is already queued and being sent to technicians.",
      raw,
    };
  }

  if (low.includes("not found") || low.includes("404")) {
    return {
      title: "Booking Not Found",
      details: "The associated booking record may have been removed or archived.",
      raw,
    };
  }

  if (low.includes("no technician") || low.includes("out of range") || low.includes("no eligible")) {
    return {
      title: "No Eligible Technicians Nearby",
      details: "No verified technicians matched the required service skill and area for this job.",
      raw,
    };
  }

  if (low.includes("timeout") || low.includes("timed out")) {
    return {
      title: "Delivery Timed Out",
      details: "The alert timed out waiting for confirmation. Tap Retry to send again.",
      raw,
    };
  }

  return {
    title: "Alert Not Delivered",
    details: raw.length > 90 ? `${raw.slice(0, 90)}...` : raw,
    raw,
  };
};

/**
 * Google Maps link generator for coordinates
 */
export const getGoogleMapsUrl = (lat, lng) => {
  if (!lat || !lng) return "";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lng}`)}`;
};

/**
 * Translate candidate response status into a human-friendly badge configuration
 */
export const getFriendlyCandidateStatus = (statusStr) => {
  const s = String(statusStr || "offered").toLowerCase();

  if (s === "accepted" || s === "winner" || s === "assigned" || s === "confirmed") {
    return { label: "Accepted", color: "teal", icon: "check", desc: "Technician accepted the job offer" };
  }
  if (s === "declined" || s === "rejected" || s === "refused") {
    return { label: "Rejected", color: "red", icon: "times", desc: "Technician rejected the job offer" };
  }
  if (s === "released") {
    return { label: "Released", color: "gray", icon: "times", desc: "Technician was released from this booking" };
  }
  if (s === "expired" || s === "timeout" || s === "timedout" || s === "timed_out") {
    return { label: "Expired", color: "orange", icon: "clock", desc: "No response within the offer window" };
  }
  if (s === "suppressed" || s === "busy" || s === "unavailable") {
    return { label: "Busy / On Job", color: "gray", icon: "ban", desc: "Technician is currently engaged on another service" };
  }
  if (s === "cancelled" || s === "canceled") {
    return { label: "Cancelled", color: "gray", icon: "times", desc: "Offer was cancelled before a response" };
  }
  if (s === "pending" || s === "awaiting" || s === "sent" || s === "offered" || s === "notified" || s === "delivered") {
    return { label: "Offer Sent", color: "gray", icon: "bullhorn", desc: "Offer is waiting for the technician to respond" };
  }
  return { label: "Offer Sent", color: "gray", icon: "bullhorn", desc: "Offer dispatched to technician app" };
};

/**
 * Detect whether a booking is instant or scheduled, with safe fallbacks.
 */
export const getBookingTypeMeta = (booking) => {
  const scheduledMeta = {
    key: "scheduled",
    label: "Scheduled",
    color: "purple",
    description: "Booked for a future time slot",
  };
  const instantMeta = {
    key: "instant",
    label: "Instant",
    color: "cyan",
    description: "Technician matching starts immediately",
  };

  if (!booking) return scheduledMeta;

  const markers = [
    booking.bookingType,
    booking.bookingMode,
    booking.scheduleType,
    booking.dispatchType,
    booking.serviceMode,
    booking.timePreference,
  ]
    .filter((value) => typeof value === "string")
    .join(" ")
    .toLowerCase();

  const explicitInstant =
    booking.isInstant === true ||
    booking.instant === true ||
    booking.instantBooking === true ||
    /instant|immediate|on[\s_-]?demand|right[\s_-]?now|asap/.test(markers);

  const explicitScheduled =
    booking.isScheduled === true ||
    booking.scheduled === true ||
    /sched|slot|appointment|future|later/.test(markers);

  if (explicitInstant) return instantMeta;
  if (explicitScheduled) return scheduledMeta;

  const createdTime = new Date(
    booking.createdAt || booking.created_at || booking.bookedAt || 0
  ).getTime();
  const scheduledTime = new Date(
    booking.bookingDate ||
      booking.scheduledDate ||
      booking.scheduledAt ||
      booking.slotStartAt ||
      booking.slotDate ||
      booking.scheduledFor ||
      0
  ).getTime();

  if (createdTime && scheduledTime) {
    return scheduledTime - createdTime > 60 * 60 * 1000
      ? scheduledMeta
      : instantMeta;
  }

  if (!scheduledTime) return instantMeta;
  if (scheduledTime > Date.now() + 60 * 60 * 1000) return scheduledMeta;

  return instantMeta;
};

/**
 * Normalize broadcast wave counts for consistent tracking across views.
 */
export const unwrapSchedulingPayload = (response) => {
  if (!response || typeof response !== "object") return {};

  let body = response;
  if (Object.prototype.hasOwnProperty.call(response, "data")) {
    if (response.data == null) return {};
    body = response.data;
  }

  if (!body || typeof body !== "object") return {};
  if (body.result !== undefined && body.result !== null) return body.result;
  if (body.data !== undefined && body.data !== null) return body.data;
  return body;
};

export const getTechnicianCandidateId = (candidate) =>
  candidate?.technicianId || candidate?._id || candidate?.id || "";

const candidateDistanceValue = (candidate) => {
  if (
    candidate?.distanceKm === null ||
    candidate?.distanceKm === undefined ||
    candidate?.distanceKm === ""
  ) {
    return Infinity;
  }
  const distance = Number(candidate.distanceKm);
  return Number.isFinite(distance) ? distance : Infinity;
};

const sortCandidatesByDistance = (a, b) => {
  const aDistance = candidateDistanceValue(a);
  const bDistance = candidateDistanceValue(b);
  if (aDistance === bDistance) return 0;
  return aDistance < bDistance ? -1 : 1;
};

const normalizeCandidateList = (list, currentTechnicianId) => {
  const currentId = String(currentTechnicianId || "");
  const seen = new Set();

  return (Array.isArray(list) ? list : [])
    .filter((candidate) => candidate && typeof candidate === "object")
    .map((candidate) => {
      const candidateId = String(getTechnicianCandidateId(candidate) || "");
      return candidateId ? { ...candidate, technicianId: candidateId } : null;
    })
    .filter((candidate) => {
      if (!candidate) return false;
      if (currentId && candidate.technicianId === currentId) return false;
      if (seen.has(candidate.technicianId)) return false;
      seen.add(candidate.technicianId);
      return true;
    })
    .sort(sortCandidatesByDistance);
};

/**
 * Check if a candidate technician is strictly within the serviceable radius.
 * Excludes technicians with explicit radius disqualifications or distance exceeding radius.
 */
export const isTechnicianWithinRadius = (candidate) => {
  if (!candidate || typeof candidate !== "object") return false;
  const reasons = Array.isArray(candidate.reasons) ? candidate.reasons : [];
  const hasRadiusViolation = reasons.some((r) => {
    const s = String(r || "").toUpperCase();
    return (
      s === "RADIUS_EXCEEDED" ||
      s === "TECHNICIAN_OUTSIDE_RADIUS" ||
      s === "OUTSIDE_SERVICE_RADIUS" ||
      s.includes("RADIUS_EXCEEDED") ||
      s.includes("OUTSIDE_RADIUS")
    );
  });
  if (hasRadiusViolation) return false;

  // Check if distanceKm exceeds configured service radius (default 35km if not specified)
  if (
    typeof candidate.distanceKm === "number" &&
    Number.isFinite(candidate.distanceKm)
  ) {
    const maxRadius =
      typeof candidate.serviceRadiusKm === "number" &&
      candidate.serviceRadiusKm > 0
        ? candidate.serviceRadiusKm
        : 35;
    if (candidate.distanceKm > maxRadius) return false;
  }
  return true;
};

export const normalizeEligibleTechniciansResponse = (
  response,
  currentTechnicianId = "",
  options = { radiusOnly: true }
) => {
  const payload = unwrapSchedulingPayload(response);
  const eligible = normalizeCandidateList(payload?.eligible, currentTechnicianId);
  const ineligible = normalizeCandidateList(
    payload?.ineligible,
    currentTechnicianId
  );

  if (options?.radiusOnly !== false) {
    return {
      eligible: eligible.filter(isTechnicianWithinRadius),
      ineligible: ineligible.filter(isTechnicianWithinRadius),
    };
  }

  return { eligible, ineligible };
};

export const getBroadcastSummary = (broadcastAudit) => {
  const candidates =
    broadcastAudit?.candidates ||
    broadcastAudit?.offers ||
    broadcastAudit?.deliveries ||
    [];

  const counts = {
    accepted: 0,
    rejected: 0,
    expired: 0,
    busy: 0,
    cancelled: 0,
    pending: 0,
  };

  candidates.forEach((candidate) => {
    const status = String(
      candidate?.status || candidate?.state || candidate?.response || "offered"
    ).toLowerCase();

    if (["accepted", "winner", "assigned", "confirmed"].includes(status)) {
      counts.accepted += 1;
    } else if (["declined", "rejected", "refused"].includes(status)) {
      counts.rejected += 1;
    } else if (
      ["expired", "timeout", "timedout", "timed_out"].includes(status)
    ) {
      counts.expired += 1;
    } else if (["suppressed", "busy", "unavailable"].includes(status)) {
      counts.busy += 1;
    } else if (["cancelled", "canceled", "released"].includes(status)) {
      counts.cancelled += 1;
    } else {
      counts.pending += 1;
    }
  });

  const rawTotal =
    broadcastAudit?.totalOffers ??
    broadcastAudit?.offersCount ??
    candidates.length;

  const totalOffers = Number.isFinite(Number(rawTotal))
    ? Number(rawTotal)
    : candidates.length;

  const acceptedRaw = broadcastAudit?.acceptedCount ?? counts.accepted;
  const accepted =
    Number(acceptedRaw) > 0
      ? Number(acceptedRaw)
      : broadcastAudit?.winnerId
      ? 1
      : 0;

  const rejected = Number(
    broadcastAudit?.declinedCount ??
      broadcastAudit?.rejectedCount ??
      counts.rejected
  );
  const expired = Number(
    broadcastAudit?.expiredCount ??
      broadcastAudit?.timedOutCount ??
      counts.expired
  );
  const busy = Number(
    broadcastAudit?.suppressedCount ?? broadcastAudit?.busyCount ?? counts.busy
  );

  const cancelled = Number(
    broadcastAudit?.cancelledCount ??
      broadcastAudit?.releasedCount ??
      counts.cancelled
  );

  const explicitPending = broadcastAudit?.pendingCount;
  const pending =
    explicitPending != null
      ? Number(explicitPending)
      : totalOffers > 0
      ? Math.max(
          0,
          totalOffers - accepted - rejected - expired - busy - cancelled
        )
      : counts.pending;

  return {
    totalOffers,
    accepted,
    rejected,
    expired,
    busy,
    cancelled,
    pending,
  };
};

/**
 * Unified Customer No-Show Claim Extractor supporting flat schema fields
 * (customerNoShow*) and legacy nested objects (customerNoShow / noShow).
 */
export const getNoShowClaimInfo = (booking) => {
  if (!booking || typeof booking !== "object") {
    return {
      hasClaim: false,
      status: "none",
      compensationStatus: "none",
      compensationPaise: 0,
      compensationRupees: 0,
      reason: "",
      note: "",
      reportedAt: null,
      respondBy: null,
      reviewedAt: null,
      paidAt: null,
      providerReference: "",
      resolution: "",
    };
  }
  const nested = booking.customerNoShow || booking.noShow || {};
  const status = String(
    booking.customerNoShowStatus || nested.status || "none"
  ).toLowerCase();
  const compStatus = String(
    booking.customerNoShowCompensationStatus ||
      nested.compensationStatus ||
      "none"
  ).toLowerCase();
  const paiseRaw =
    booking.customerNoShowCompensationPaise ??
    nested.compensationPaise ??
    nested.amountPaise ??
    (nested.amount != null ? Number(nested.amount) * 100 : 0);
  const compensationPaise = Number.isFinite(Number(paiseRaw)) ? Number(paiseRaw) : 0;

  const reportedAt = booking.customerNoShowReportedAt || nested.reportedAt || null;
  const hasClaim = Boolean(
    (status && status !== "none") ||
      (compStatus && compStatus !== "none") ||
      reportedAt ||
      compensationPaise > 0
  );

  return {
    hasClaim,
    status,
    compensationStatus: compStatus,
    compensationPaise,
    compensationRupees: compensationPaise / 100,
    reason: booking.customerNoShowReason || nested.reason || "",
    note: booking.customerNoShowCompensationNote || nested.note || "",
    reportedAt,
    respondBy: booking.customerNoShowRespondBy || nested.respondBy || null,
    reviewedAt: booking.customerNoShowReviewedAt || nested.reviewedAt || null,
    paidAt: booking.customerNoShowPaidAt || nested.paidAt || null,
    providerReference: booking.customerNoShowProviderReference || nested.providerReference || "",
    resolution: booking.customerNoShowResolution || nested.resolution || "",
  };
};

/**
 * Normalize Zone Health Dashboard payload across backend shapes.
 */
export const normalizeZoneHealthDashboard = (raw) => {
  const payload = unwrapSchedulingPayload(raw);
  const zones = Array.isArray(payload?.zones) ? payload.zones : [];
  const districtHealth = payload?.districtHealth || {};
  const systemHealth = payload?.systemHealth || {};
  const totalZones =
    payload?.totalZones ??
    (zones.length > 0
      ? zones.length
      : Number(districtHealth.activeDistricts || 0) +
        Number(districtHealth.inactiveDistricts || 0) +
        Number(districtHealth.invalidDistricts || 0));
  const underSuppliedCount =
    payload?.underSuppliedCount ?? zones.filter((z) => z?.isUnderSupplied).length;
  const geoEngineStatus =
    payload?.geoEngineStatus ||
    (systemHealth.mongoSpatialStatus === "OPERATIONAL" ? "OPERATIONAL" : "UNKNOWN");
  const slotFulfillmentRatio =
    payload?.slotFulfillmentRatio !== undefined ? payload.slotFulfillmentRatio : null;

  return {
    zones,
    totalZones,
    underSuppliedCount,
    geoEngineStatus,
    slotFulfillmentRatio,
    districtHealth,
    systemHealth,
  };
};

/**
 * Normalize Dispatch Queue page payload across backend shapes.
 */
export const normalizeDispatchQueuePage = (raw, fallbackLimit = 25) => {
  const root = raw?.data && typeof raw.data === "object" ? raw.data : raw || {};
  const payload = unwrapSchedulingPayload(raw);
  const items = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.docs)
        ? payload.docs
        : [];
  const p = payload?.pagination || root?.pagination || root || {};
  const total = Number(p.total ?? payload?.total ?? root?.total ?? items.length) || 0;
  const limit = Number(p.limit ?? payload?.limit ?? root?.limit ?? fallbackLimit) || fallbackLimit;
  const page = Number(p.page ?? payload?.page ?? root?.page ?? 1) || 1;
  const totalPages =
    Number(p.totalPages ?? payload?.totalPages ?? root?.totalPages) ||
    Math.max(1, Math.ceil(total / limit));

  return {
    items,
    pagination: { total, page, limit, totalPages },
  };
};

const ELIGIBILITY_REASON_LABELS = {
  TECHNICIAN_OFFLINE: "Offline right now",
  GPS_STALE: "Live GPS stale",
  NO_FRESH_GPS: "No recent GPS ping",
  GPS_REQUIRED: "Live GPS required",
  OUT_OF_RANGE: "Outside service radius",
  RADIUS_EXCEEDED: "Outside service radius",
  ACTIVE_JOB_IN_PROGRESS: "Busy on another active job",
  SLOT_CONFLICT: "Time slot already booked",
  slot_conflict: "Time slot already booked",
  DAILY_SCHEDULED_CAP: "Reached daily job limit",
  TECHNICIAN_NOT_VERIFIED: "Profile/KYC not verified",
  DISTRICT_PERMISSION_DENIED: "District not enabled",
  ZONE_PERMISSION_DENIED: "Zone not enabled",
  SERVICE_SKILL_MISSING: "Missing service skill",
};

export const formatEligibilityReason = (reason) => {
  if (!reason) return "";
  const exact = ELIGIBILITY_REASON_LABELS[reason] || ELIGIBILITY_REASON_LABELS[String(reason).toUpperCase()];
  if (exact) return exact;
  return String(reason)
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
};

/**
 * Format appointment countdown / missed duration in plain English.
 * Uses days once past 24 hours (e.g. "Missed 11 days ago").
 */
export const formatMissedTimeLabel = (scheduledAt, nowMs = Date.now()) => {
  if (!scheduledAt) return null;
  const apptTime = new Date(scheduledAt).getTime();
  if (Number.isNaN(apptTime)) return null;
  const diffMs = apptTime - nowMs;

  if (diffMs < 0) {
    const overdueMins = Math.floor(Math.abs(diffMs) / 60000);
    if (overdueMins >= 1440) {
      const days = Math.floor(overdueMins / 1440);
      return {
        label: `Missed ${days} ${days === 1 ? "day" : "days"} ago`,
        isOverdue: true,
        isUrgent: false,
      };
    }
    if (overdueMins >= 60) {
      const hrs = Math.floor(overdueMins / 60);
      const rem = overdueMins % 60;
      return {
        label: `Missed ${hrs}h${rem ? ` ${rem}m` : ""} ago`,
        isOverdue: true,
        isUrgent: false,
      };
    }
    return {
      label: overdueMins <= 1 ? "Missed just now" : `Missed ${overdueMins}m ago`,
      isOverdue: true,
      isUrgent: false,
    };
  }

  const mins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return {
    label: `Starts in ${hrs ? `${hrs}h ` : ""}${rem}m`,
    isOverdue: false,
    isUrgent: mins <= 120,
  };
};

/**
 * Produce one plain-language status chip and one next-step line per booking row.
 */
export const getBookingPlainStatus = (booking, nowMs = Date.now()) => {
  const raw = String(booking?.status || "").trim().toLowerCase();
  const techInfo = getBookingTechnicianInfo(booking);
  const currentTech = techInfo?.isCurrent ? techInfo : null;
  const previousTech = techInfo && !techInfo.isCurrent ? techInfo : null;
  const isClosed = ["completed", "cancelled", "canceled", "expired"].includes(raw);
  const isStarted = ["on_the_way", "reached", "arrived", "in_progress", "started", "work_started"].includes(raw);
  const scheduleInfo = getBookingScheduleInfo(booking);
  const apptTime = booking?.scheduledAt || scheduleInfo.date ? new Date(booking?.scheduledAt || scheduleInfo.date).getTime() : NaN;
  const isScheduledType = getBookingTypeMeta(booking).key === "scheduled";
  const isMissed =
    !isClosed &&
    !isStarted &&
    isScheduledType &&
    Number.isFinite(apptTime) &&
    apptTime < nowMs;

  if (raw === "cancelled" || raw === "canceled") {
    return {
      label: "Cancelled",
      colorScheme: "gray",
      nextStep: "Cancelled — no further action needed.",
      isClosed: true,
      isStarted: false,
      isMissed: false,
    };
  }
  if (raw === "expired") {
    return {
      label: "No technician found",
      colorScheme: "orange",
      nextStep: "Expired, no technician found.",
      isClosed: true,
      isStarted: false,
      isMissed: false,
    };
  }
  if (raw === "completed") {
    return {
      label: "Completed",
      colorScheme: "teal",
      nextStep: techInfo?.name ? `Completed by ${techInfo.name}.` : "Service completed.",
      isClosed: true,
      isStarted: true,
      isMissed: false,
    };
  }

  const noShow = getNoShowClaimInfo(booking);
  if (noShow.hasClaim) {
    const ns =
      noShow.compensationStatus && noShow.compensationStatus !== "none"
        ? noShow.compensationStatus
        : noShow.status;
    if (["paid", "settled", "posted"].includes(ns)) {
      return {
        label: "No-show settled",
        colorScheme: "gray",
        nextStep: "Compensation marked paid.",
        isClosed: false,
        isStarted: true,
        isMissed: false,
      };
    }
    if (ns === "approved") {
      return {
        label: "No-show approved",
        colorScheme: "orange",
        nextStep: "Approved — mark paid with bank UTR.",
        isClosed: false,
        isStarted: true,
        isMissed: false,
      };
    }
    if (["rejected", "declined"].includes(ns)) {
      return {
        label: "No-show rejected",
        colorScheme: "red",
        nextStep: "No-show claim declined.",
        isClosed: false,
        isStarted: true,
        isMissed: false,
      };
    }
    return {
      label: "No-show reported",
      colorScheme: "orange",
      nextStep: "Customer reported absent — review claim.",
      isClosed: false,
      isStarted: true,
      isMissed: false,
    };
  }

  if (["in_progress", "started", "work_started"].includes(raw)) {
    return {
      label: "In progress",
      colorScheme: "blue",
      nextStep: currentTech?.name ? `${currentTech.name} is working on site.` : "Service work is underway.",
      isClosed: false,
      isStarted: true,
      isMissed: false,
    };
  }
  if (["reached", "arrived"].includes(raw)) {
    return {
      label: "Reached",
      colorScheme: "cyan",
      nextStep: currentTech?.name ? `${currentTech.name} reached the customer.` : "Technician arrived at location.",
      isClosed: false,
      isStarted: true,
      isMissed: false,
    };
  }
  if (raw === "on_the_way") {
    return {
      label: "On the way",
      colorScheme: "cyan",
      nextStep: currentTech?.name ? `${currentTech.name} is travelling to customer.` : "Technician is on the way.",
      isClosed: false,
      isStarted: true,
      isMissed: false,
    };
  }

  if (currentTech) {
    if (isMissed) {
      return {
        label: "Missed start time",
        colorScheme: "red",
        nextStep: "Start time passed — check in with technician or swap.",
        isClosed: false,
        isStarted: false,
        isMissed: true,
      };
    }
    return {
      label: "Technician confirmed",
      colorScheme: "green",
      nextStep: `${currentTech.name} is confirmed for this job.`,
      isClosed: false,
      isStarted: false,
      isMissed: false,
    };
  }

  if (isMissed) {
    return {
      label: "Needs admin attention",
      colorScheme: "red",
      nextStep: "Start time passed with no technician. Reschedule or cancel.",
      isClosed: false,
      isStarted: false,
      isMissed: true,
    };
  }

  if (previousTech) {
    return {
      label: "Needs another technician",
      colorScheme: "orange",
      nextStep: "Technician dropped out. Assign another.",
      isClosed: false,
      isStarted: false,
      isMissed: false,
    };
  }

  const isEscalated =
    booking?.scheduledPool?.adminReviewStatus === "open" ||
    (isScheduledType && Number.isFinite(apptTime) && apptTime - nowMs <= 2 * 60 * 60 * 1000);

  if (isEscalated) {
    return {
      label: "Needs admin attention",
      colorScheme: "red",
      nextStep: "Waiting for a technician. Assign one if it is under 2 hours away.",
      isClosed: false,
      isStarted: false,
      isMissed: false,
    };
  }

  if (raw === "broadcasted") {
    return {
      label: "Sent to technicians",
      colorScheme: "orange",
      nextStep: "Looking for a technician nearby.",
      isClosed: false,
      isStarted: false,
      isMissed: false,
    };
  }

  return {
    label: isScheduledType ? "Waiting for a technician to accept" : "Looking for a technician",
    colorScheme: "orange",
    nextStep: isScheduledType
      ? "Waiting for a technician. Assign one if it is under 2 hours away."
      : "Waiting for a nearby technician to accept.",
    isClosed: false,
    isStarted: false,
    isMissed: false,
  };
};

const formatSlaDuration = (minutes) => {
  const mins = Math.max(1, Math.round(Number(minutes) || 0));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) {
    const rem = mins % 60;
    return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  }
  const days = Math.floor(hrs / 24);
  const remHrs = hrs % 24;
  return remHrs > 0 ? `${days}d ${remHrs}h` : `${days}d`;
};

const withSlaPresentation = (state) => {
  if (!state || !state.code) return null;
  const rawSeverity = state.severity || (state.code === "travel_stalled" ? "warning" : "critical");
  const normalizedSeverity = rawSeverity === "urgent" ? "critical" : rawSeverity;
  return {
    ...state,
    severity: normalizedSeverity,
    colorScheme: state.colorScheme || (normalizedSeverity === "warning" ? "orange" : "red"),
  };
};

/**
 * Canonical SLA / overtime detector for active Instant and Scheduled bookings.
 * Returns null if booking is closed, unassigned, or within normal SLA bounds.
 */
export const getBookingSlaStatus = (booking, nowMs = Date.now()) => {
  if (!booking || typeof booking !== "object") return null;
  if (booking.slaState && booking.slaState.code) {
    return withSlaPresentation(booking.slaState);
  }

  const rawStatus = String(booking.status || "").trim().toLowerCase();
  if (!["accepted", "on_the_way", "reached", "in_progress", "started"].includes(rawStatus)) {
    return null;
  }

  const typeMeta = getBookingTypeMeta(booking);
  const isInstant = typeMeta.key === "instant";
  const toMs = (v) => {
    if (!v) return null;
    const t = new Date(v).getTime();
    return Number.isFinite(t) ? t : null;
  };

  const assignedMs = toMs(
    booking.assignedAt || booking.scheduledPool?.claimedAt || booking.updatedAt || booking.createdAt
  );
  const scheduledMs = toMs(booking.slotStartAt || booking.scheduledAt);
  const onTheWayMs = toMs(booking.onTheWayAt);
  const reachedMs = toMs(booking.reachedAt);
  const inProgressMs = toMs(booking.inProgressAt);

  if (rawStatus === "accepted") {
    if (isInstant && assignedMs !== null) {
      const elapsedMins = Math.round((nowMs - assignedMs) / 60000);
      if (elapsedMins >= 10) {
        return withSlaPresentation({
          code: "accepted_no_action",
          label: `No action · ${formatSlaDuration(elapsedMins)}`,
          detail: `Accepted ${formatSlaDuration(elapsedMins)} ago — technician has not started travel`,
          overdueMinutes: elapsedMins,
          severity: "critical",
        });
      }
    } else if (!isInstant && scheduledMs !== null) {
      const leadDiffMins = Math.round((nowMs - (scheduledMs - 15 * 60 * 1000)) / 60000);
      if (leadDiffMins > 0) {
        const pastScheduledMins = Math.round((nowMs - scheduledMs) / 60000);
        return withSlaPresentation({
          code: "accepted_no_action",
          label:
            pastScheduledMins > 0
              ? `Late start · ${formatSlaDuration(pastScheduledMins)}`
              : "Start due soon",
          detail:
            pastScheduledMins > 0
              ? `Slot passed ${formatSlaDuration(pastScheduledMins)} ago — technician still at accepted`
              : "Scheduled start within 15m — technician has not started travel",
          overdueMinutes: leadDiffMins,
          severity: "critical",
        });
      }
    }
    return null;
  }

  if (rawStatus === "on_the_way") {
    const refMs = onTheWayMs ?? assignedMs;
    if (refMs !== null) {
      const elapsedMins = Math.round((nowMs - refMs) / 60000);
      if (elapsedMins > 45) {
        return withSlaPresentation({
          code: "travel_stalled",
          label: `Travel stalled · ${formatSlaDuration(elapsedMins)}`,
          detail: `On the way for ${formatSlaDuration(elapsedMins)} without arriving`,
          overdueMinutes: elapsedMins - 45,
          severity: "warning",
        });
      }
    }
    return null;
  }

  if (rawStatus === "reached") {
    const refMs = reachedMs ?? onTheWayMs ?? assignedMs;
    if (refMs !== null) {
      const elapsedMins = Math.round((nowMs - refMs) / 60000);
      if (elapsedMins > 30) {
        return withSlaPresentation({
          code: "travel_stalled",
          label: `Arrived, not started · ${formatSlaDuration(elapsedMins)}`,
          detail: `Reached ${formatSlaDuration(elapsedMins)} ago without starting service`,
          overdueMinutes: elapsedMins - 30,
          severity: "warning",
        });
      }
    }
    return null;
  }

  if (rawStatus === "in_progress" || rawStatus === "started") {
    const durationMins =
      Number(booking.serviceId?.durationMinutes) ||
      Number(booking.durationMinutes) ||
      Number(booking.estimatedDurationMinutes) ||
      60;
    const startMs = inProgressMs ?? reachedMs ?? onTheWayMs ?? scheduledMs ?? assignedMs;
    if (startMs !== null) {
      const expectedEndMs = startMs + (durationMins + 30) * 60 * 1000;
      if (nowMs > expectedEndMs) {
        const overtimeMins = Math.max(1, Math.round((nowMs - expectedEndMs) / 60000));
        return withSlaPresentation({
          code: "service_overtime",
          label: `Overtime · +${formatSlaDuration(overtimeMins)}`,
          detail: `Exceeded ${durationMins}m service + 30m buffer without completion`,
          overdueMinutes: overtimeMins,
          expectedDurationMinutes: durationMins,
          severity: "critical",
        });
      }
    }
  }

  return null;
};

