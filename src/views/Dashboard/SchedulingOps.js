import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import {
  Alert,
  AlertIcon,
  Avatar,
  Badge,
  Box,
  Button,
  Center,
  Flex,
  HStack,
  Icon,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Select,
  SimpleGrid,
  Skeleton,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Table,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tooltip,
  Tr,
  VStack,
  Tabs,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider,
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverBody,
  useColorMode,
} from "@chakra-ui/react";
import { FaTruckFast } from "react-icons/fa6";
import {
  FaArchive,
  FaBan,
  FaBullhorn,
  FaCalendarAlt,
  FaCheck,
  FaCheckCircle,
  FaClock,
  FaCog,
  FaCopy,
  FaEllipsisV,
  FaExclamationTriangle,
  FaEye,
  FaFilter,
  FaMapMarkerAlt,
  FaMoneyBillWave,
  FaPlay,
  FaRedoAlt,
  FaSearch,
  FaTimes,
  FaUserCheck,
  FaUserClock,
} from "react-icons/fa";
import Card from "components/Card/Card.js";
import { useAppToast } from "components/feedback";
import TablePagination from "components/common/TablePagination";
import RefreshButton from "components/common/RefreshButton";
import LiveSocketBadge from "components/common/LiveSocketBadge";
import StatusBadge from "components/common/StatusBadge";
import ConfirmActionModal from "components/common/ConfirmActionModal";
import { KpiCard, SegmentedTabs } from "components/common";

import {
  getDispatchStats,
  getDispatchHealth,
  retryFailedDispatches,
  restartDispatchWorker,
  getAllSchedulingBookings,
  requeueBookingOutbox,
  rebroadcastBooking,
  releaseBookingTechnician,
  forceCompleteBooking,
} from "api/scheduling";
import {
  ADMIN_BOOKING_EVENT,
  ADMIN_DISPATCH_EVENT,
  ADMIN_SCHEDULED_POOL_EVENT,
} from "hooks/useAdminSocket";
import { useAdminLiveSync } from "hooks/useAdminLiveSync";
import { listDistricts } from "api/districts";
import { useAppSelector } from "store/hooks";
import { selectIsOwner, selectRole, selectUser } from "store/slices/authSlice";
import { getAdminAssignedDistrictIds, hasActionPermission } from "config/accessPolicy";

import {
  formatFriendlyDateTime,
  formatFriendlyCurrency,
  getBookingPlainStatus,
  getBookingSlaStatus,
  getBookingTypeMeta,
  getBookingCustomerName,
  getBookingCustomerPhone,
  getBookingTechnicianInfo,
  getBookingScheduleInfo,
  getBookingAmount,
  getNoShowClaimInfo,
} from "components/Scheduling/schedulingFormatters";

import BookingTrackingModal from "components/Scheduling/BookingTrackingModal";
import ScheduledJobPoolTab from "components/Scheduling/ScheduledJobPoolTab";
import DispatchQueueTab from "components/Scheduling/DispatchQueueTab";
import NoShowCompensationTab from "components/Scheduling/NoShowCompensationTab";
import ZoneHealthTab from "components/Scheduling/ZoneHealthTab";
import ScheduleSlotSettingsTab from "components/Scheduling/ScheduleSlotSettingsTab";
import TechnicianBaseLocationTab from "components/Scheduling/TechnicianBaseLocationTab";
import BookingDetailDrawer from "components/Scheduling/BookingDetailDrawer";
import NoShowCompensationModal from "components/Scheduling/NoShowCompensationModal";
import EligibleTechniciansDiscoveryModal from "components/Scheduling/EligibleTechniciansDiscoveryModal";
import EmergencyReassignModal from "components/Scheduling/EmergencyReassignModal";
import {
  AdminCancelBookingModal,
  AdminRescheduleBookingModal,
  AdminArchiveBookingModal,
} from "components/Scheduling/AdminBookingActionsModals";

const bookingIdOf = (booking) =>
  String(booking?._id || booking?.bookingId || booking?.id || "");

const technicianOf = (booking) => getBookingTechnicianInfo(booking);

const currentTechnicianOf = (booking) => {
  const technician = technicianOf(booking);
  return technician?.isCurrent ? technician : null;
};

const customerNameOf = (booking, lookup = null) =>
  getBookingCustomerName(booking, lookup);

const customerPhoneOf = (booking, lookup = null) =>
  getBookingCustomerPhone(booking, lookup) || "No phone on file";

const serviceNameOf = (booking) =>
  booking?.serviceName ||
  booking?.serviceId?.serviceName ||
  booking?.serviceSnapshot?.serviceName ||
  booking?.service?.name ||
  "Service";

const bookingAmountOf = (booking) => getBookingAmount(booking);

const scheduleValueOf = (booking) => getBookingScheduleInfo(booking).date;

const scheduleLabelOf = (booking) => {
  const info = getBookingScheduleInfo(booking);
  const dateFormatted = info.date ? formatFriendlyDateTime(info.date) : "";
  if (dateFormatted && dateFormatted !== "—") {
    return info.timeLabel ? `${dateFormatted} (${info.timeLabel})` : dateFormatted;
  }
  return info.timeLabel || "—";
};

const scheduleTimeOf = (booking) => {
  const value = scheduleValueOf(booking);
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
};

const createdTimeOf = (booking) => {
  const value =
    booking?.createdAt ||
    booking?.created_at ||
    booking?.bookedAt ||
    booking?.booked_at;
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
};

const districtIdOf = (booking) => {
  const value =
    booking?.districtId ||
    booking?.district ||
    booking?.addressSnapshot?.districtId;
  if (!value) return "";
  if (typeof value === "string") return value;
  return String(value._id || value.id || value.districtId || "");
};

const districtNameOf = (booking, lookup = {}) => {
  const districtObject =
    booking?.districtId && typeof booking.districtId === "object"
      ? booking.districtId
      : booking?.district && typeof booking.district === "object"
      ? booking.district
      : null;

  if (districtObject) {
    const direct =
      districtObject.name ||
      districtObject.districtName ||
      districtObject.city;
    if (direct) return direct;
  }
  const name =
    booking?.districtName ||
    booking?.district_name ||
    booking?.addressSnapshot?.district;
  if (name) return name;

  const id = districtIdOf(booking);
  if (id && lookup[id]) return lookup[id];
  if (typeof booking?.district === "string") return booking.district;
  return id ? "Unknown district" : "Unassigned";
};

const noShowStatusOf = (booking) => {
  const info = getNoShowClaimInfo(booking);
  return info.compensationStatus && info.compensationStatus !== "none"
    ? info.compensationStatus
    : info.status;
};

const hasNoShowClaim = (booking) => getNoShowClaimInfo(booking).hasClaim;

const noShowActionOf = (booking) => {
  if (!hasNoShowClaim(booking)) return null;
  const status = noShowStatusOf(booking);
  if (status === "approved") return "mark_paid";
  if (["paid", "settled", "posted", "rejected", "declined"].includes(status)) {
    return null;
  }
  return "approve";
};

const ACTIVE_BOOKING_STATUS_SET = new Set([
  "pending",
  "broadcasted",
  "open",
  "accepted",
  "on_the_way",
  "reached",
  "in_progress",
  "started",
]);

const sortBySchedule = (direction) => (a, b) => {
  const aTime = scheduleTimeOf(a);
  const bTime = scheduleTimeOf(b);
  if (!aTime && !bTime) return 0;
  if (!aTime) return 1;
  if (!bTime) return -1;
  return direction === "asc" ? aTime - bTime : bTime - aTime;
};

export default function SchedulingOps() {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";
  const isOwner = useAppSelector(selectIsOwner);
  const authUser = useAppSelector(selectUser);
  const userRole = useAppSelector(selectRole);
  const accessSubject = authUser || { role: userRole };
  const canAssignDispatch =
    isOwner || hasActionPermission(accessSubject, "scheduling", "assign_dispatch");
  const canModifyBookings =
    isOwner || hasActionPermission(accessSubject, "scheduling", "modify_bookings");
  const assignedDistrictSet = useMemo(
    () => new Set(getAdminAssignedDistrictIds(authUser).map(String)),
    [authUser]
  );

  const [activeMainTab, setActiveMainTab] = useState(0);
  const [setupSubTab, setSetupSubTab] = useState("coverage");
  const [poolUrgentCount, setPoolUrgentCount] = useState(0);
  const [trackerBookingId, setTrackerBookingId] = useState("");
  const [isTrackerOpen, setIsTrackerOpen] = useState(false);

  const [selectedDrawerBookingId, setSelectedDrawerBookingId] = useState("");
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [selectedCompensationBooking, setSelectedCompensationBooking] = useState(null);
  const [compensationActionType, setCompensationActionType] = useState("approve");
  const [isCompensationModalOpen, setIsCompensationModalOpen] = useState(false);

  const [bookings, setBookings] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState("");
  const location = useLocation();
  const [bookingSearch, setBookingSearch] = useState(() => {
    const q = new URLSearchParams(location.search).get("search");
    return q ? decodeURIComponent(q) : "";
  });

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("search");
    if (q !== null && q !== undefined) {
      setBookingSearch(decodeURIComponent(q));
      setBookingPage(1);
    }
  }, [location.search]);
  const [bookingScope, setBookingScope] = useState("needs_action"); // 'needs_action' | 'history'
  const [bookingStatusFilter, setBookingStatusFilter] = useState("ALL");
  const [bookingTypeFilter, setBookingTypeFilter] = useState("ALL");
  const [bookingDistrictFilter, setBookingDistrictFilter] = useState("ALL");
  const [bookingSort, setBookingSort] = useState("NEWEST");
  const [districts, setDistricts] = useState([]);
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingLimit, setBookingLimit] = useState(25);
  const [bookingTotal, setBookingTotal] = useState(0);
  const [bookingTotalPages, setBookingTotalPages] = useState(1);
  const [bookingSummary, setBookingSummary] = useState(null);
  const hasSummaryRef = useRef(false);
  const [missingBaseCount, setMissingBaseCount] = useState(0);
  const [assignBookingTarget, setAssignBookingTarget] = useState(null);
  const [reassignBookingTarget, setReassignBookingTarget] = useState(null);
  const [releasingBookingId, setReleasingBookingId] = useState("");
  const [completingBookingId, setCompletingBookingId] = useState("");
  const [cancelBookingTarget, setCancelBookingTarget] = useState(null);
  const [rescheduleBookingTarget, setRescheduleBookingTarget] = useState(null);
  const [archiveBookingTarget, setArchiveBookingTarget] = useState(null);
  const [bookingRetryId, setBookingRetryId] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");

  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState(null);
  const [noShowClaimsCount, setNoShowClaimsCount] = useState(0);
  const [telemetryLoading, setTelemetryLoading] = useState(true);
  const [telemetryError, setTelemetryError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const [confirmAction, setConfirmAction] = useState("");
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  const copyToClipboard = (text, key, label) => {
    if (!text) return;
    navigator.clipboard?.writeText(String(text).trim());
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 2000);
    toast({
      title: "Copied to clipboard",
      description: `${label}: ${text}`,
      status: "info",
      duration: 1800,
      isClosable: true,
    });
  };

  const loadTelemetry = useCallback(
    async (isMounted = { current: true }, silent = false) => {
      if (!silent) setTelemetryLoading(true);

      const [statsRes, healthRes] = await Promise.all([
        getDispatchStats(),
        getDispatchHealth(),
      ]);

      if (!isMounted.current) return;

      if (!statsRes.error) setStats(statsRes.data?.result ?? statsRes.data ?? null);
      if (!healthRes.error) setHealth(healthRes.data?.result ?? healthRes.data ?? null);

      setTelemetryError(statsRes.error || healthRes.error || "");
      setTelemetryLoading(false);
    },
    []
  );

  const loadLiveBookings = useCallback(
    async (isMounted = { current: true }, silent = false, { forceSummary = false } = {}) => {
      if (!silent) setBookingsLoading(true);

      const params = {
        page: bookingPage,
        limit: bookingLimit,
        scope: bookingScope,
      };
      if (hasSummaryRef.current && !forceSummary && !silent) {
        params.skipSummary = "true";
      }
      if (bookingSearch.trim()) params.search = bookingSearch.trim();
      if (bookingTypeFilter !== "ALL") {
        params.bookingType = bookingTypeFilter === "SCHEDULED" ? "schedule" : bookingTypeFilter.toLowerCase();
      }
      if (bookingDistrictFilter !== "ALL") {
        params.districtId = bookingDistrictFilter;
      }
      if (bookingStatusFilter === "STUCK_SLA") {
        params.status = "STUCK_SLA";
      } else if (bookingStatusFilter === "UNASSIGNED") {
        params.assignment = "unassigned";
      } else if (bookingStatusFilter === "ASSIGNED") {
        params.assignment = "assigned";
      } else if (bookingStatusFilter === "NOSHOW") {
        params.hasNoShow = "true";
      } else if (bookingStatusFilter === "IN_PROGRESS") {
        params.status = "on_the_way,reached,in_progress";
      } else if (bookingStatusFilter === "COMPLETED") {
        params.status = "completed";
      } else if (bookingStatusFilter === "CANCELLED") {
        params.status = "cancelled";
      } else if (bookingStatusFilter === "EXPIRED") {
        params.status = "expired";
      }

      const { data, error } = await getAllSchedulingBookings(params);

      if (!isMounted.current) return;
      setBookingsLoading(false);

      if (error) {
        setBookingsError(error);
        if (!silent) {
          toast.error(error, {
            title: "Could not load bookings",
            duration: 3000,
            isClosable: true,
          });
        }
        return;
      }

      setBookingsError("");

      const response = data?.result ?? data?.data ?? data ?? {};
      const items = Array.isArray(response)
        ? response
        : response?.bookings ?? response?.items ?? [];
      const customersList = response?.customers ?? [];
      const paginationMeta = response?.pagination || {};
      const totalFromApi = Number(
        paginationMeta.total ?? response?.totalBookings ?? data?.total ?? items.length
      );
      const totalPagesFromApi = Number(
        paginationMeta.totalPages ?? data?.totalPages ?? Math.max(1, Math.ceil(totalFromApi / bookingLimit))
      );

      setBookings(items);
      setBookingTotal(totalFromApi);
      setBookingTotalPages(totalPagesFromApi);
      if (response?.summary) {
        hasSummaryRef.current = true;
        setBookingSummary(response.summary);
        if (typeof response.summary.noShowPendingCount === "number") {
          setNoShowClaimsCount(response.summary.noShowPendingCount);
        }
      } else if (!params.skipSummary) {
        const pendingNoShow = items.filter((booking) => {
          const info = getNoShowClaimInfo(booking);
          if (!info.hasClaim) return false;
          const status =
            info.compensationStatus && info.compensationStatus !== "none"
              ? info.compensationStatus
              : info.status;
          return ["pending", "requested", "reported", "recorded"].includes(status);
        }).length;
        setNoShowClaimsCount(pendingNoShow);
      }

      if (Array.isArray(customersList) && customersList.length > 0) {
        setCustomers(customersList);
      }
    },
    [toast, bookingPage, bookingLimit, bookingScope, bookingSearch, bookingTypeFilter, bookingStatusFilter, bookingDistrictFilter]
  );

  const loadDistricts = useCallback(async () => {
    const { data, error } = await listDistricts();

    if (error) return;

    const response = data?.result ?? data?.data ?? data ?? [];
    const itemsRaw = Array.isArray(response)
      ? response
      : response?.districts ?? response?.items ?? [];
    const items = isOwner
      ? itemsRaw
      : itemsRaw.filter((d) => assignedDistrictSet.has(String(d._id || d.id || "")));
    setDistricts(items);
  }, [isOwner, assignedDistrictSet]);

  useEffect(() => {
    const isMounted = { current: true };

    const loadInitialData = async () => {
      await Promise.all([
        loadTelemetry(isMounted),
        loadLiveBookings(isMounted),
        loadDistricts(),
      ]);
      if (isMounted.current) setLastUpdated(new Date());
    };

    loadInitialData();

    return () => {
      isMounted.current = false;
    };
  }, [loadTelemetry, loadLiveBookings, loadDistricts]);

  useAdminLiveSync(
    [ADMIN_BOOKING_EVENT, ADMIN_SCHEDULED_POOL_EVENT, ADMIN_DISPATCH_EVENT],
    () => {
      const isMounted = { current: true };
      loadTelemetry(isMounted, true);
      loadLiveBookings(isMounted, true, { forceSummary: true });
      setLastUpdated(new Date());
    },
    { debounceMs: 400 }
  );

  const handleRefreshAll = useCallback(async () => {
    setRefreshing(true);
    const isMounted = { current: true };
    await Promise.all([
      loadTelemetry(isMounted),
      loadLiveBookings(isMounted, false, { forceSummary: true }),
      loadDistricts(),
    ]);
    setRefreshing(false);
    setLastUpdated(new Date());
  }, [loadTelemetry, loadLiveBookings, loadDistricts]);

  const openConfirm = (action) => {
    setConfirmAction(action);
    setIsConfirmOpen(true);
  };

  const handleConfirmAction = async () => {
    if (confirmAction === "retry-all") {
      const { error } = await retryFailedDispatches();
      if (error) throw new Error(error);
      toast({
        title: "Failed dispatches requeued",
        description:
          "Undelivered alerts are being sent to technicians again.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    }

    if (confirmAction === "restart-worker") {
      const { error } = await restartDispatchWorker();
      if (error) throw new Error(error);
      toast({
        title: "Auto-dispatch restarted",
        description: "Automatic job matching has resumed.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    }

    await handleRefreshAll();
  };

  const handleRetryBooking = async (bookingOrId) => {
    const isObj = bookingOrId && typeof bookingOrId === "object";
    const bookingId = isObj ? bookingIdOf(bookingOrId) : String(bookingOrId || "");
    if (!bookingId) return;

    const isUnassigned = isObj && !bookingOrId.technicianId && ["pending", "broadcasted"].includes(String(bookingOrId.status || "").toLowerCase());
    setBookingRetryId(bookingId);
    const { data, error, status } = isUnassigned
      ? await rebroadcastBooking(bookingId)
      : await requeueBookingOutbox(bookingId);
    setBookingRetryId(null);

    if (error) {
      if (status === 409) {
        toast({
          title: "Already active or assigned",
          description: error,
          status: "info",
          duration: 3000,
          isClosable: true,
        });
        return;
      }
      toast.error(error, {
        title: "Action failed",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    toast({
      title: isUnassigned ? "Sent to technicians again" : "Alerts resent",
      description:
        data?.message ||
        `Alerts updated for booking #${String(bookingId).slice(-6).toUpperCase()}.`,
      status: "success",
      duration: 2800,
      isClosable: true,
    });

    const isMounted = { current: true };
    await Promise.all([
      loadTelemetry(isMounted, true),
      loadLiveBookings(isMounted, true, { forceSummary: true }),
    ]);
    setLastUpdated(new Date());
  };

  const handleReleaseTechnician = async (booking) => {
    const id = bookingIdOf(booking);
    if (!id) return;
    setReleasingBookingId(id);
    const { error } = await releaseBookingTechnician(id, {
      reason: "Admin released unresponsive technician",
    });
    setReleasingBookingId("");
    if (error) {
      toast.error(error, { title: "Release failed" });
      return;
    }
    toast({
      title: "Technician released & reopened",
      description:
        getBookingTypeMeta(booking).key === "scheduled"
          ? "Scheduled job returned to open pool without penalty."
          : "Instant job is re-broadcasting to nearby technicians.",
      status: "success",
      duration: 3000,
      isClosable: true,
    });
    await handleRefreshAll();
  };

  const handleForceComplete = async (booking) => {
    const id = bookingIdOf(booking);
    if (!id) return;
    setCompletingBookingId(id);
    const { error } = await forceCompleteBooking(id, {
      reason: "Completed by admin from bookings dispatch",
    });
    setCompletingBookingId("");
    if (error) {
      toast.error(error, { title: "Completion failed" });
      return;
    }
    toast({
      title: "Booking marked completed",
      description: "Service closed cleanly and technician slot freed.",
      status: "success",
      duration: 3000,
      isClosable: true,
    });
    await handleRefreshAll();
  };

  const handleOpenDrawer = (bookingId) => {
    if (!bookingId) return;
    setSelectedDrawerBookingId(String(bookingId));
    setIsDrawerOpen(true);
  };

  const handleOpenTracker = (bookingId) => {
    if (!bookingId) return;
    setTrackerBookingId(String(bookingId));
    setIsTrackerOpen(true);
  };

  const handleCloseTracker = () => {
    setIsTrackerOpen(false);
    setTrackerBookingId("");
  };

  const handleTrackerCompensation = (booking, action) => {
    handleCloseTracker();
    handleOpenCompensation(booking, action);
  };

  const handleNoShowCountChange = useCallback(
    (count) => setNoShowClaimsCount(count),
    []
  );

  const handleOpenCompensation = (booking, action) => {
    setSelectedCompensationBooking(booking);
    setCompensationActionType(action || noShowActionOf(booking) || "approve");
    setIsCompensationModalOpen(true);
  };

  const activeBookingsFallback = useMemo(
    () =>
      bookings.filter((b) =>
        ACTIVE_BOOKING_STATUS_SET.has(String(b?.status || "").toLowerCase())
      ),
    [bookings]
  );

  const liveActiveCount =
    bookingSummary?.liveActiveCount ?? activeBookingsFallback.length;
  const instantCount =
    bookingSummary?.liveInstantCount ??
    activeBookingsFallback.filter(
      (booking) => getBookingTypeMeta(booking).key === "instant"
    ).length;
  const scheduledCount =
    bookingSummary?.liveScheduledCount ??
    Math.max(0, liveActiveCount - instantCount);

  const awaitingInstantCount =
    bookingSummary?.awaitingInstantCount ??
    activeBookingsFallback.filter(
      (b) =>
        !currentTechnicianOf(b) &&
        ["pending", "broadcasted", "open"].includes(String(b?.status || "").toLowerCase()) &&
        getBookingTypeMeta(b).key === "instant"
    ).length;
  const awaitingScheduledCount =
    bookingSummary?.awaitingScheduledCount ??
    activeBookingsFallback.filter(
      (b) =>
        !currentTechnicianOf(b) &&
        ["pending", "broadcasted", "open"].includes(String(b?.status || "").toLowerCase()) &&
        getBookingTypeMeta(b).key === "scheduled"
    ).length;
  const unassignedCount =
    bookingSummary?.awaitingAssignmentCount ??
    awaitingInstantCount + awaitingScheduledCount;
  const historyTotalCount = bookingSummary?.historyCount ?? 0;
  const pendingCount = Number(stats?.pending ?? 0);
  const failedCount = Number(stats?.failed ?? 0);

  const rawWorkerStatus =
    health?.status || health?.worker?.status || health?.worker || "Operational";
  const workerStatus =
    typeof rawWorkerStatus === "string" ? rawWorkerStatus : "Operational";
  const normalizedWorkerStatus = workerStatus.toLowerCase();
  const isWorkerOk =
    !/(down|offline|stopped|failed|error|unhealthy|not\s+run)/.test(
      normalizedWorkerStatus
    ) && /(ok|run|oper|health|online|active)/.test(normalizedWorkerStatus);

  const lastUpdatedLabel = lastUpdated
    ? `${lastUpdated.toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      })} IST`
    : "not loaded yet";

  const districtLookup = useMemo(() => {
    const lookup = {};

    districts.forEach((district) => {
      const id = String(district?._id || district?.id || "");
      if (!id) return;
      lookup[id] =
        district.name ||
        district.districtName ||
        district.city ||
        "Unnamed district";
    });

    bookings.forEach((booking) => {
      const rawDistrict =
        booking?.districtId && typeof booking.districtId === "object"
          ? booking.districtId
          : booking?.district;
      if (!rawDistrict || typeof rawDistrict !== "object") return;
      const id = String(rawDistrict._id || rawDistrict.id || "");
      if (!id) return;
      lookup[id] =
        rawDistrict.name ||
        rawDistrict.districtName ||
        rawDistrict.city ||
        lookup[id] ||
        "Unnamed district";
    });

    return lookup;
  }, [districts, bookings]);

  const customerLookup = useMemo(() => {
    const map = new Map();
    customers.forEach((c) => {
      const id = String(c?._id || c?.id || "");
      if (id) map.set(id, c);
    });
    return map;
  }, [customers]);

  const districtOptions = useMemo(() => {
    const counts = new Map();

    Object.keys(districtLookup).forEach((id) => {
      counts.set(id, 0);
    });

    bookings.forEach((booking) => {
      const id = districtIdOf(booking) || "UNASSIGNED";
      counts.set(id, (counts.get(id) || 0) + 1);
    });

    return Array.from(counts.entries())
      .map(([id, count]) => ({
        id,
        name:
          id === "UNASSIGNED"
            ? "Unassigned"
            : districtLookup[id] || "Unknown district",
        count,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [bookings, districtLookup]);

  const filteredBookings = useMemo(() => {
    return bookings.filter((booking) => {
      const status = String(booking.status || "").toLowerCase();
      const technician = technicianOf(booking);
      const currentTechnician = currentTechnicianOf(booking);
      const noShow = hasNoShowClaim(booking);
      const typeKey = getBookingTypeMeta(booking).key.toUpperCase();
      const districtKey = districtIdOf(booking) || "UNASSIGNED";

      if (bookingTypeFilter !== "ALL" && typeKey !== bookingTypeFilter) {
        return false;
      }

      if (
        bookingDistrictFilter !== "ALL" &&
        districtKey !== bookingDistrictFilter
      ) {
        return false;
      }

      if (bookingStatusFilter === "ASSIGNED" && !currentTechnician) return false;
      if (bookingStatusFilter === "UNASSIGNED" && currentTechnician) return false;
      if (
        bookingStatusFilter === "COMPLETED" &&
        status !== "completed"
      ) {
        return false;
      }
      if (
        bookingStatusFilter === "CANCELLED" &&
        status !== "cancelled" &&
        status !== "canceled"
      ) {
        return false;
      }
      if (bookingStatusFilter === "NOSHOW" && !noShow) return false;

      if (!bookingSearch.trim()) return true;

      const query = bookingSearch.toLowerCase().trim();
      const technicianName = String(
        technician?.name || booking.technicianId?.name || ""
      ).toLowerCase();

      return [
        bookingIdOf(booking),
        customerNameOf(booking, customerLookup),
        customerPhoneOf(booking, customerLookup),
        serviceNameOf(booking),
        technicianName,
        districtNameOf(booking, districtLookup),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [
    bookings,
    bookingSearch,
    bookingStatusFilter,
    bookingTypeFilter,
    bookingDistrictFilter,
    districtLookup,
    customerLookup,
  ]);

  const sortedBookings = useMemo(() => {
    const list = [...filteredBookings];

    if (bookingSort === "CUSTOMER") {
      return list.sort((a, b) =>
        customerNameOf(a, customerLookup).localeCompare(customerNameOf(b, customerLookup))
      );
    }

    if (bookingSort === "NEWEST") {
      return list.sort(
        (a, b) =>
          createdTimeOf(b) - createdTimeOf(a) ||
          scheduleTimeOf(b) - scheduleTimeOf(a)
      );
    }

    return list.sort(sortBySchedule(bookingSort === "LATEST" ? "desc" : "asc"));
  }, [filteredBookings, bookingSort, customerLookup]);

  const isServerPaged = true;

  const pagedBookings = sortedBookings;

  useEffect(() => {
    const totalPages = Math.max(1, bookingTotalPages);
    if (bookingPage > totalPages) setBookingPage(totalPages);
  }, [bookingTotalPages, bookingPage]);

  const hasActiveFilters =
    bookingSearch.trim() !== "" ||
    bookingStatusFilter !== "ALL" ||
    bookingTypeFilter !== "ALL" ||
    bookingDistrictFilter !== "ALL";

  const clearFilters = () => {
    setBookingSearch("");
    setBookingStatusFilter("ALL");
    setBookingTypeFilter("ALL");
    setBookingDistrictFilter("ALL");
    setBookingSort("NEWEST");
    setBookingPage(1);
  };

  const overviewLoading =
    (telemetryLoading && !stats) || (bookingsLoading && bookings.length === 0);

  const summaryCards = [
    {
      tab: 1,
      onSelect: () => {
        setBookingScope("needs_action");
        setBookingStatusFilter("ALL");
        setBookingPage(1);
        setActiveMainTab(1);
      },
      label: "Live Bookings",
      tooltip:
        "Live bookings: active jobs waiting or in progress. Completed, cancelled, and expired jobs are excluded.",
      value: liveActiveCount,
      footnote:
        liveActiveCount === 0
          ? "No active bookings right now"
          : `${instantCount} instant · ${scheduledCount} scheduled`,
      icon: FaCalendarAlt,
      iconBg: isDark ? "gray.700" : "teal.50",
      iconColor: isDark ? "teal.200" : "teal.600",
    },
    {
      tab: 0,
      onSelect: () => {
        if (awaitingScheduledCount > 0 || awaitingInstantCount === 0) {
          setActiveMainTab(0);
        } else {
          setBookingScope("needs_action");
          setBookingStatusFilter("UNASSIGNED");
          setBookingPage(1);
          setActiveMainTab(1);
        }
      },
      label: "Awaiting Assignment",
      tooltip:
        "Awaiting assignment: active bookings with no technician yet. Expired and cancelled jobs are excluded.",
      value: unassignedCount,
      footnote:
        unassignedCount > 0
          ? `${awaitingScheduledCount} in Scheduled Pool · ${awaitingInstantCount} instant`
          : "All active bookings have a technician",
      icon: FaUserClock,
      iconBg:
        unassignedCount > 0
          ? isDark
            ? "orange.900"
            : "orange.50"
          : isDark
          ? "gray.700"
          : "gray.50",
      iconColor:
        unassignedCount > 0
          ? isDark
            ? "orange.200"
            : "orange.500"
          : isDark
          ? "gray.400"
          : "gray.500",
    },
    {
      tab: 3,
      onSelect: () => setActiveMainTab(3),
      label: "Failed Deliveries",
      tooltip:
        "Failed deliveries: booking alerts that were not delivered to technicians and need a retry.",
      value: failedCount,
      footnote:
        failedCount > 0
          ? `${failedCount} alert${failedCount === 1 ? "" : "s"} need manual retry`
          : `${pendingCount} alert${pendingCount === 1 ? "" : "s"} sending now`,
      icon: FaExclamationTriangle,
      iconBg:
        failedCount > 0
          ? isDark
            ? "red.900"
            : "red.50"
          : isDark
          ? "gray.700"
          : "gray.50",
      iconColor:
        failedCount > 0
          ? isDark
            ? "red.200"
            : "red.500"
          : isDark
          ? "gray.400"
          : "gray.500",
    },
    {
      tab: 2,
      onSelect: () => setActiveMainTab(2),
      label: "No-Show Claims",
      tooltip:
        "No-show claims: customer absence reports waiting for admin review or UTR settlement.",
      value: noShowClaimsCount,
      footnote:
        noShowClaimsCount > 0
          ? `${noShowClaimsCount} claim${noShowClaimsCount === 1 ? "" : "s"} waiting for review`
          : "No unresolved claims",
      icon: FaMoneyBillWave,
      iconBg:
        noShowClaimsCount > 0
          ? isDark
            ? "orange.900"
            : "orange.50"
          : isDark
          ? "gray.700"
          : "teal.50",
      iconColor:
        noShowClaimsCount > 0
          ? isDark
            ? "orange.200"
            : "orange.500"
          : isDark
          ? "teal.200"
          : "teal.600",
    },
  ];

  const confirmContent =
    confirmAction === "retry-all"
      ? {
          title: `Retry ${failedCount} failed ${
            failedCount === 1 ? "alert" : "alerts"
          }?`,
          description:
            "Every undelivered booking alert will be sent to eligible technicians again.",
          confirmText: "Retry failed alerts",
          confirmColorScheme: "red",
          icon: FaRedoAlt,
        }
      : {
          title: "Restart auto-dispatch?",
          description:
            "Automatic technician matching will restart and resume sending new bookings.",
          confirmText: "Restart auto-dispatch",
          confirmColorScheme: "orange",
          icon: FaPlay,
        };

  return (
    <Box pt={0} px={0} pb="40px">
      {/* Compact Operations Header */}
      <Flex
        justify="space-between"
        align="center"
        gap={2}
        mb={3}
        flexWrap="wrap"
      >
        <HStack spacing={2} flexWrap="wrap">
          <Tooltip
            label={
              isWorkerOk
                ? "Automatic technician matching is running normally"
                : "Auto-dispatch is paused — open Delivery Alerts > Advanced to restart"
            }
            hasArrow
          >
            <Box>
              <StatusBadge
                colorScheme={isWorkerOk ? "teal" : "red"}
                label={isWorkerOk ? "Auto-dispatch: On" : "Auto-dispatch: Paused"}
                variant={isWorkerOk ? "subtle" : "solid"}
                showDot
              />
            </Box>
          </Tooltip>

          <Tooltip label={`Live socket feed · Updated ${lastUpdatedLabel}`} hasArrow>
            <Box>
              <LiveSocketBadge compact />
            </Box>
          </Tooltip>
        </HStack>

        <HStack spacing={2}>
          {canAssignDispatch && failedCount > 0 && (
            <Button
              size="xs"
              colorScheme="red"
              leftIcon={<FaRedoAlt size={10} />}
              borderRadius="8px"
              fontWeight="700"
              onClick={() => openConfirm("retry-all")}
            >
              Retry {failedCount} failed
            </Button>
          )}

          <RefreshButton
            isLoading={refreshing}
            onClick={handleRefreshAll}
            size="xs"
            aria-label="Refresh scheduling and dispatch"
          />
        </HStack>
      </Flex>

      {!isWorkerOk && (
        <Alert status="warning" borderRadius="10px" mb={3} py={2} fontSize="xs">
          <AlertIcon boxSize={4} />
          <Text flex="1" fontWeight="700">
            Automatic technician matching is paused. Open Delivery Alerts to restart.
          </Text>
          <Button size="xs" colorScheme="orange" onClick={() => setActiveMainTab(3)}>
            Open Alerts
          </Button>
        </Alert>
      )}

      {telemetryError && (
        <Alert status="warning" borderRadius="10px" mb={3} py={2} fontSize="xs">
          <AlertIcon boxSize={4} />
          <Text flex="1" fontWeight="700">
            Could not refresh live metrics: {telemetryError}
          </Text>
          <Button size="xs" variant="outline" onClick={handleRefreshAll}>
            Retry
          </Button>
        </Alert>
      )}

      {/* Clean 4-Card Summary Strip (hover for detail) */}
      <SimpleGrid columns={{ base: 2, xl: 4 }} spacing={3} mb={4}>
        {summaryCards.map((card) => {
          const isSelected = activeMainTab === card.tab;
          return (
            <Tooltip key={card.label} label={card.tooltip} hasArrow placement="top">
              <Box>
                <KpiCard
                  title={card.label}
                  value={card.value}
                  icon={card.icon}
                  iconBg={card.iconBg}
                  iconColor={card.iconColor}
                  isLoading={overviewLoading}
                  cursor="pointer"
                  onClick={() =>
                    card.onSelect ? card.onSelect() : setActiveMainTab(card.tab)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      if (card.onSelect) card.onSelect();
                      else setActiveMainTab(card.tab);
                    }
                  }}
                  borderColor={isSelected ? (isDark ? "teal.400" : "teal.500") : undefined}
                  boxShadow={isSelected ? "md" : undefined}
                  role="button"
                  tabIndex={0}
                  aria-label={`Switch to ${card.label} tab`}
                />
              </Box>
            </Tooltip>
          );
        })}
      </SimpleGrid>

      <Card
        bg={isDark ? "gray.800" : "white"}
        borderRadius="16px"
        border="1px solid"
        borderColor={isDark ? "gray.700" : "gray.200"}
        boxShadow="sm"
        overflow="hidden"
      >
        <Tabs
          index={activeMainTab}
          onChange={setActiveMainTab}
          colorScheme="teal"
          variant="line"
          isLazy
        >
          <TabList
            px={{ base: 2, md: 4 }}
            borderBottom="1px solid"
            borderColor={isDark ? "gray.700" : "gray.200"}
            display="flex"
            flexWrap="wrap"
            alignItems="center"
            gap={1}
          >
            <Tab fontWeight="700" fontSize="sm" py={3} px={{ base: 2.5, md: 3.5 }} whiteSpace="nowrap">
              <HStack spacing={1.5}>
                <Icon as={FaBullhorn} boxSize={3.5} />
                <Text>Scheduled Pool</Text>
                {poolUrgentCount > 0 && (
                  <Badge colorScheme="red" variant="solid" borderRadius="full" px={2} fontSize="2xs">
                    {poolUrgentCount}
                  </Badge>
                )}
              </HStack>
            </Tab>

            <Tab fontWeight="700" fontSize="sm" py={3} px={{ base: 2.5, md: 3.5 }} whiteSpace="nowrap">
              <HStack spacing={1.5}>
                <Icon as={FaCalendarAlt} boxSize={3.5} />
                <Text>Bookings</Text>
                <Badge colorScheme="teal" variant="subtle" borderRadius="full" px={2} fontSize="2xs">
                  {liveActiveCount}
                </Badge>
              </HStack>
            </Tab>

            <Tab fontWeight="700" fontSize="sm" py={3} px={{ base: 2.5, md: 3.5 }} whiteSpace="nowrap">
              <HStack spacing={1.5}>
                <Icon as={FaMoneyBillWave} boxSize={3.5} />
                <Text>No-Shows</Text>
                {noShowClaimsCount > 0 && (
                  <Badge colorScheme="orange" variant="solid" borderRadius="full" px={2} fontSize="2xs">
                    {noShowClaimsCount}
                  </Badge>
                )}
              </HStack>
            </Tab>

            <Tab fontWeight="700" fontSize="sm" py={3} px={{ base: 2.5, md: 3.5 }} whiteSpace="nowrap">
              <HStack spacing={1.5}>
                <Icon as={FaTruckFast} boxSize={3.5} />
                <Text>Delivery Alerts</Text>
                {failedCount > 0 && (
                  <Badge colorScheme="red" variant="solid" borderRadius="full" px={2} fontSize="2xs">
                    {failedCount}
                  </Badge>
                )}
              </HStack>
            </Tab>

            <Tab fontWeight="700" fontSize="sm" py={3} px={{ base: 2.5, md: 3.5 }} whiteSpace="nowrap">
              <HStack spacing={1.5}>
                <Icon as={FaCog} boxSize={3.5} />
                <Text>Setup</Text>
                {missingBaseCount > 0 && (
                  <Badge colorScheme="orange" variant="solid" borderRadius="full" px={2} fontSize="2xs">
                    {missingBaseCount}
                  </Badge>
                )}
              </HStack>
            </Tab>
          </TabList>

          <TabPanels>
            {/* TAB 0: SCHEDULED JOB POOL */}
            <TabPanel px={{ base: 2, md: 4 }} py={4}>
              <ScheduledJobPoolTab
                onOpenDrawer={(id) => {
                  setSelectedDrawerBookingId(id);
                  setIsDrawerOpen(true);
                }}
                districts={districts}
                onUrgentCountChange={setPoolUrgentCount}
                liveBookings={bookings}
              />
            </TabPanel>

            {/* TAB 1: BOOKINGS (Default = Needs action) */}
            <TabPanel px={{ base: 3, md: 5 }} py={5}>
              <Box
                p={3.5}
                mb={4}
                borderRadius="12px"
                bg={isDark ? "gray.750" : "gray.50"}
                border="1px solid"
                borderColor={isDark ? "gray.700" : "gray.200"}
              >
                <Flex
                  direction={{ base: "column", xl: "row" }}
                  gap={2.5}
                  align={{ base: "stretch", xl: "center" }}
                  justify="space-between"
                >
                  <Flex
                    direction={{ base: "column", md: "row" }}
                    gap={2}
                    flex="1"
                    wrap="wrap"
                    align="center"
                  >
                    <HStack spacing={1.5} flexShrink={0}>
                      <Button
                        size="sm"
                        variant={bookingScope === "needs_action" ? "solid" : "outline"}
                        colorScheme="teal"
                        borderRadius="8px"
                        fontWeight="700"
                        fontSize="xs"
                        onClick={() => {
                          setBookingScope("needs_action");
                          setBookingStatusFilter("ALL");
                          setBookingPage(1);
                        }}
                      >
                        Needs action ({liveActiveCount})
                      </Button>
                      <Button
                        size="sm"
                        variant={bookingScope === "history" ? "solid" : "outline"}
                        colorScheme="gray"
                        borderRadius="8px"
                        fontWeight="700"
                        fontSize="xs"
                        onClick={() => {
                          setBookingScope("history");
                          setBookingStatusFilter("ALL");
                          setBookingPage(1);
                        }}
                      >
                        History ({historyTotalCount})
                      </Button>
                    </HStack>

                    <HStack
                      spacing={1}
                      p={0.5}
                      borderRadius="8px"
                      bg={isDark ? "gray.800" : "white"}
                      border="1px solid"
                      borderColor={isDark ? "gray.700" : "gray.200"}
                      flexShrink={0}
                    >
                      {[
                        { id: "ALL", label: "All" },
                        { id: "INSTANT", label: "Instant" },
                        { id: "SCHEDULED", label: "Scheduled" },
                      ].map((opt) => (
                        <Button
                          key={opt.id}
                          size="xs"
                          variant={bookingTypeFilter === opt.id ? "solid" : "ghost"}
                          colorScheme={
                            bookingTypeFilter === opt.id
                              ? opt.id === "INSTANT"
                                ? "cyan"
                                : opt.id === "SCHEDULED"
                                ? "purple"
                                : "teal"
                              : "gray"
                          }
                          borderRadius="6px"
                          fontWeight="700"
                          onClick={() => {
                            setBookingTypeFilter(opt.id);
                            setBookingPage(1);
                          }}
                        >
                          {opt.label}
                        </Button>
                      ))}
                    </HStack>

                    <InputGroup size="sm" minW={{ base: "100%", md: "220px" }} flex="1">
                      <InputLeftElement pointerEvents="none">
                        <Icon as={FaSearch} color="gray.400" />
                      </InputLeftElement>
                      <Input
                        placeholder="Search booking ID, customer, service, tech..."
                        value={bookingSearch}
                        onChange={(event) => {
                          setBookingSearch(event.target.value);
                          setBookingPage(1);
                        }}
                        borderRadius="8px"
                        bg={isDark ? "gray.800" : "white"}
                      />
                      {bookingSearch && (
                        <InputRightElement>
                          <IconButton
                            size="xs"
                            icon={<FaTimes size={10} />}
                            variant="ghost"
                            onClick={() => {
                              setBookingSearch("");
                              setBookingPage(1);
                            }}
                            aria-label="Clear search"
                          />
                        </InputRightElement>
                      )}
                    </InputGroup>

                    <Select
                      size="sm"
                      w={{ base: "100%", sm: "auto" }}
                      minW="155px"
                      value={bookingStatusFilter}
                      onChange={(event) => {
                        setBookingStatusFilter(event.target.value);
                        setBookingPage(1);
                      }}
                      borderRadius="8px"
                      bg={isDark ? "gray.800" : "white"}
                      aria-label="Filter bookings by status"
                    >
                      {bookingScope === "history" ? (
                        <>
                          <option value="ALL">All history</option>
                          <option value="COMPLETED">Completed</option>
                          <option value="CANCELLED">Cancelled</option>
                          <option value="EXPIRED">No technician found</option>
                        </>
                      ) : (
                        <>
                          <option value="ALL">All active</option>
                          <option value="STUCK_SLA">Overtime / No action</option>
                          <option value="UNASSIGNED">Waiting for technician</option>
                          <option value="ASSIGNED">Technician confirmed</option>
                          <option value="IN_PROGRESS">In progress / On the way</option>
                          <option value="NOSHOW">No-show reported</option>
                        </>
                      )}
                    </Select>

                    <Popover placement="bottom-end" isLazy>
                      <PopoverTrigger>
                        <Button
                          size="sm"
                          variant={
                            bookingDistrictFilter !== "ALL" ||
                            bookingSort !== "NEWEST"
                              ? "solid"
                              : "outline"
                          }
                          colorScheme={
                            bookingDistrictFilter !== "ALL" ||
                            bookingSort !== "NEWEST"
                              ? "teal"
                              : "gray"
                          }
                          leftIcon={<FaFilter size={10} />}
                          borderRadius="8px"
                          fontSize="xs"
                        >
                          More Filters
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent w="250px" borderRadius="12px" shadow="lg" zIndex={25}>
                        <PopoverBody p={3}>
                          <VStack align="stretch" spacing={2.5} fontSize="xs">
                            <Box>
                              <Text fontWeight="700" color="gray.600" mb={1}>
                                District
                              </Text>
                              <Select
                                size="xs"
                                value={bookingDistrictFilter}
                                onChange={(event) => {
                                  setBookingDistrictFilter(event.target.value);
                                  setBookingPage(1);
                                }}
                                borderRadius="6px"
                              >
                                <option value="ALL">All districts</option>
                                {districtOptions.map((district) => (
                                  <option key={district.id} value={district.id}>
                                    {district.name}
                                  </option>
                                ))}
                              </Select>
                            </Box>
                            <Box>
                              <Text fontWeight="700" color="gray.600" mb={1}>
                                Sort Order
                              </Text>
                              <Select
                                size="xs"
                                value={bookingSort}
                                onChange={(event) => {
                                  setBookingSort(event.target.value);
                                  setBookingPage(1);
                                }}
                                borderRadius="6px"
                              >
                                <option value="NEWEST">Newest created</option>
                                <option value="SOONEST">Soonest scheduled</option>
                                <option value="LATEST">Latest scheduled</option>
                                <option value="CUSTOMER">Customer name</option>
                              </Select>
                            </Box>
                          </VStack>
                        </PopoverBody>
                      </PopoverContent>
                    </Popover>

                    {hasActiveFilters && (
                      <Button
                        size="sm"
                        variant="ghost"
                        colorScheme="red"
                        leftIcon={<FaTimes size={10} />}
                        onClick={clearFilters}
                      >
                        Clear
                      </Button>
                    )}
                  </Flex>

                  <HStack spacing={2} justify={{ base: "space-between", xl: "flex-end" }} flexShrink={0}>
                    <Badge colorScheme="teal" variant="subtle" borderRadius="full" px={2.5} py={1} fontSize="xs">
                      {bookingTotal} {bookingTotal === 1 ? "booking" : "bookings"}
                    </Badge>
                  </HStack>
                </Flex>
              </Box>

              {bookingsLoading && bookings.length === 0 ? (
                <VStack spacing={2} align="stretch">
                  {[0, 1, 2, 3, 4].map((row) => (
                    <Skeleton key={row} height="58px" borderRadius="10px" />
                  ))}
                </VStack>
              ) : (
                <>
                  {bookingsError && (
                    <Alert status="error" borderRadius="12px" mb={4} fontSize="sm">
                      <AlertIcon />
                      <Box flex="1">
                        <Text fontWeight="800">Bookings could not be loaded</Text>
                        <Text fontSize="xs">{bookingsError}</Text>
                      </Box>
                      <Button size="xs" variant="outline" onClick={handleRefreshAll}>
                        Try again
                      </Button>
                    </Alert>
                  )}

                  {sortedBookings.length === 0 ? (
                    <Center py={16}>
                      <VStack spacing={3}>
                        <Box
                          p={4}
                          bg={isDark ? "gray.700" : "gray.50"}
                          borderRadius="full"
                          color={hasActiveFilters ? "gray.400" : "teal.500"}
                        >
                          <Icon
                            as={hasActiveFilters ? FaSearch : FaCheckCircle}
                            boxSize={7}
                          />
                        </Box>
                        <Text fontWeight="800" color={isDark ? "gray.200" : "gray.700"}>
                          {hasActiveFilters
                            ? "No bookings match these filters"
                            : bookingScope === "history"
                            ? "No past bookings yet"
                            : "All caught up — no bookings need action right now"}
                        </Text>
                        <Text fontSize="sm" color="gray.500" maxW="380px" textAlign="center">
                          {hasActiveFilters
                            ? "Try a different search or status, or clear the filters to see every booking."
                            : bookingScope === "history"
                            ? "Completed, cancelled, and expired bookings will appear here."
                            : "New customer bookings will appear here automatically as they come in."}
                        </Text>
                        {hasActiveFilters && (
                          <Button size="sm" variant="outline" onClick={clearFilters}>
                            Clear filters
                          </Button>
                        )}
                      </VStack>
                    </Center>
                  ) : (
                    <>
                      <Box
                        display={{ base: "none", md: "block" }}
                        overflowX="auto"
                        borderRadius="12px"
                        border="1px solid"
                        borderColor={isDark ? "gray.700" : "gray.200"}
                      >
                        <Table variant="simple" size="md">
                          <Thead bg={isDark ? "gray.700" : "gray.50"}>
                            <Tr>
                              <Th py={3.5} fontSize="2xs" minW="160px">BOOKING &amp; AREA</Th>
                              <Th py={3.5} fontSize="2xs" minW="170px">CUSTOMER</Th>
                              <Th py={3.5} fontSize="2xs" minW="190px">SERVICE &amp; AMOUNT</Th>
                              <Th py={3.5} fontSize="2xs" minW="180px">
                                {bookingTypeFilter === "SCHEDULED"
                                  ? "SCHEDULED TIME (IST)"
                                  : bookingTypeFilter === "INSTANT"
                                  ? "REQUEST TIME (IST)"
                                  : "TIME &amp; TYPE (IST)"}
                              </Th>
                              <Th py={3.5} fontSize="2xs" minW="210px">STATUS &amp; NEXT STEP</Th>
                              <Th py={3.5} fontSize="2xs" minW="175px">TECHNICIAN</Th>
                              <Th
                                py={3.5}
                                fontSize="2xs"
                                textAlign="right"
                                position="sticky"
                                right={0}
                                bg={isDark ? "gray.700" : "gray.50"}
                                zIndex={2}
                                boxShadow="-4px 0 8px -4px rgba(0,0,0,0.08)"
                              >
                                ACTIONS
                              </Th>
                            </Tr>
                          </Thead>
                          <Tbody>
                            {pagedBookings.map((booking, index) => {
                              const id = bookingIdOf(booking);
                              const technician = technicianOf(booking);
                              const currentTechnician = technician?.isCurrent
                                ? technician
                                : null;
                              const previousTechnician =
                                technician && !technician.isCurrent
                                  ? technician
                                  : null;
                              const noShowAction = noShowActionOf(booking);
                              const typeMeta = getBookingTypeMeta(booking);
                              const slotInfo = getBookingScheduleInfo(booking);
                              const rawStatus = String(booking?.status || "").trim().toLowerCase();
                              const plainStatus = getBookingPlainStatus(booking);
                              const slaState = getBookingSlaStatus(booking);
                              const isExpired = rawStatus === "expired";
                              const isCancelled = ["cancelled", "canceled"].includes(rawStatus);
                              const isCompleted = rawStatus === "completed";
                              const isClosed = plainStatus.isClosed;
                              const paymentStatusLower = String(
                                booking?.paymentStatus || booking?.refundStatus || ""
                              ).toLowerCase();
                              const canReactivateClosed =
                                isClosed &&
                                (isCancelled || isExpired) &&
                                !["refunded", "refund_initiated", "partial_refund"].includes(
                                  paymentStatusLower
                                );
                              const customerDisplayName = customerNameOf(booking, customerLookup);
                              const serviceDisplayName = serviceNameOf(booking);

                              const primaryAction = noShowAction && canModifyBookings
                                ? {
                                    label: noShowAction === "mark_paid" ? "Mark paid" : "Review",
                                    colorScheme: noShowAction === "mark_paid" ? "teal" : "orange",
                                    icon: <FaMoneyBillWave size={10} />,
                                    onClick: () => handleOpenCompensation(booking, noShowAction),
                                  }
                                : ((!currentTechnician && !isClosed) || canReactivateClosed) &&
                                  canAssignDispatch
                                ? {
                                    label: "Assign",
                                    colorScheme: "teal",
                                    icon: <FaUserCheck size={10} />,
                                    onClick: () => setAssignBookingTarget(booking),
                                  }
                                : currentTechnician && !isClosed && canAssignDispatch
                                ? {
                                    label: "Reassign",
                                    colorScheme: slaState ? "red" : "orange",
                                    variant: slaState ? "solid" : "outline",
                                    icon: <FaUserClock size={10} />,
                                    onClick: () => setReassignBookingTarget(booking),
                                  }
                                : {
                                    label: "Details",
                                    colorScheme: "gray",
                                    variant: "outline",
                                    icon: <FaEye size={10} />,
                                    onClick: () => handleOpenDrawer(id),
                                  };

                              return (
                                <Tr
                                  key={id || `booking-${index}`}
                                  bg={
                                    slaState?.severity === "critical"
                                      ? isDark
                                        ? "rgba(155, 44, 44, 0.16)"
                                        : "red.50"
                                      : undefined
                                  }
                                  _hover={{
                                    bg: isDark ? "gray.700" : "gray.50",
                                    cursor: "pointer",
                                  }}
                                  onClick={() => handleOpenDrawer(id)}
                                >
                                  <Td py={3}>
                                    <VStack align="flex-start" spacing={0.5}>
                                      <HStack spacing={1.5}>
                                        <Badge
                                          colorScheme="teal"
                                          variant="subtle"
                                          fontSize="2xs"
                                          fontFamily="mono"
                                          fontWeight="700"
                                          borderRadius="md"
                                          px={1.5}
                                        >
                                          #{id ? id.slice(-6).toUpperCase() : "—"}
                                        </Badge>
                                        <Badge
                                          colorScheme={typeMeta.key === "scheduled" ? "purple" : "cyan"}
                                          variant="subtle"
                                          borderRadius="full"
                                          px={1.5}
                                          fontSize="3xs"
                                          fontWeight="700"
                                        >
                                          {typeMeta.key === "scheduled" ? "Scheduled" : "Instant"}
                                        </Badge>
                                      </HStack>
                                      <Text fontSize="2xs" color="gray.500" fontWeight="600" noOfLines={1}>
                                        {districtNameOf(booking, districtLookup)}
                                      </Text>
                                    </VStack>
                                  </Td>

                                  <Td py={3} minW="150px" maxW="190px">
                                    <VStack align="flex-start" spacing={0} minW={0}>
                                      <Text fontSize="xs" fontWeight="700" noOfLines={1}>
                                        {customerDisplayName}
                                      </Text>
                                      <Text
                                        fontSize="2xs"
                                        color="gray.500"
                                        fontFamily="mono"
                                        noOfLines={1}
                                      >
                                        {customerPhoneOf(booking, customerLookup)}
                                      </Text>
                                    </VStack>
                                  </Td>

                                  <Td py={3} minW="170px" maxW="210px">
                                    <VStack align="flex-start" spacing={0.5}>
                                      <Text
                                        fontSize="xs"
                                        fontWeight="700"
                                        color={isDark ? "gray.100" : "gray.800"}
                                        noOfLines={1}
                                      >
                                        {serviceDisplayName}
                                      </Text>
                                      <Text fontSize="xs" fontWeight="800" color="teal.600">
                                        {formatFriendlyCurrency(bookingAmountOf(booking))}
                                      </Text>
                                    </VStack>
                                  </Td>

                                  <Td py={3}>
                                    <VStack align="flex-start" spacing={0.5}>
                                      <Text fontSize="xs" fontWeight="700">
                                        {slotInfo.date
                                          ? formatFriendlyDateTime(slotInfo.date)
                                          : "—"}
                                      </Text>
                                      <Text fontSize="2xs" color="gray.500" fontWeight="600">
                                        {slotInfo.timeLabel
                                          ? slotInfo.timeLabel
                                          : typeMeta.key === "instant"
                                          ? "On-demand"
                                          : "Scheduled"}
                                      </Text>
                                    </VStack>
                                  </Td>

                                  <Td py={3}>
                                    <Tooltip
                                      label={
                                        slaState?.detail ||
                                        plainStatus.nextStep ||
                                        plainStatus.label
                                      }
                                      hasArrow
                                    >
                                      <HStack spacing={1.5} flexWrap="wrap">
                                        <StatusBadge
                                          colorScheme={plainStatus.colorScheme}
                                          label={plainStatus.label}
                                          variant="subtle"
                                          showDot
                                        />
                                        {slaState && (
                                          <Badge
                                            colorScheme={slaState.colorScheme}
                                            variant="solid"
                                            fontSize="3xs"
                                            px={1.5}
                                            py={0.5}
                                            borderRadius="full"
                                          >
                                            {slaState.label}
                                          </Badge>
                                        )}
                                      </HStack>
                                    </Tooltip>
                                  </Td>

                                  <Td py={3}>
                                    {currentTechnician ? (
                                      <VStack align="flex-start" spacing={0} minW={0}>
                                        <Text fontSize="xs" fontWeight="700" noOfLines={1}>
                                          {currentTechnician.name || "Technician"}
                                        </Text>
                                        <Text fontSize="2xs" color="green.600" fontWeight="600">
                                          Confirmed
                                        </Text>
                                      </VStack>
                                    ) : previousTechnician && !isClosed ? (
                                      <VStack align="flex-start" spacing={0} minW={0}>
                                        <Text fontSize="xs" fontWeight="700" color="gray.600" noOfLines={1}>
                                          {previousTechnician.name || "Technician"}
                                        </Text>
                                        <Text fontSize="2xs" color="orange.600" fontWeight="600">
                                          Dropped out
                                        </Text>
                                      </VStack>
                                    ) : (
                                      <Text fontSize="xs" color="gray.500" fontWeight="600">
                                        {isExpired
                                          ? "Expired"
                                          : isCancelled
                                          ? "Cancelled"
                                          : isCompleted
                                          ? "—"
                                          : "Unassigned"}
                                      </Text>
                                    )}
                                  </Td>

                                  <Td
                                    py={3.5}
                                    position="sticky"
                                    right={0}
                                    bg={isDark ? "gray.800" : "white"}
                                    boxShadow="-4px 0 8px -4px rgba(0,0,0,0.08)"
                                    onClick={(event) => event.stopPropagation()}
                                  >
                                    <HStack spacing={1.5} justify="flex-end">
                                      <Button
                                        size="xs"
                                        colorScheme={primaryAction.colorScheme}
                                        variant={primaryAction.variant || "solid"}
                                        leftIcon={primaryAction.icon}
                                        onClick={primaryAction.onClick}
                                      >
                                        {primaryAction.label}
                                      </Button>

                                      <Menu placement="bottom-end" isLazy>
                                        <MenuButton
                                          as={IconButton}
                                          size="xs"
                                          variant="ghost"
                                          icon={<FaEllipsisV size={11} />}
                                          aria-label="More booking actions"
                                        />
                                        <MenuList fontSize="xs" minW="190px" zIndex={15}>
                                          <MenuItem icon={<FaEye />} onClick={() => handleOpenDrawer(id)}>
                                            View details
                                          </MenuItem>
                                          <MenuItem icon={<FaBullhorn />} onClick={() => handleOpenTracker(id)}>
                                            Track technician alerts
                                          </MenuItem>
                                          {canAssignDispatch && ((!isClosed && !currentTechnician) || canReactivateClosed) && (
                                            <MenuItem
                                              icon={<FaUserCheck />}
                                              onClick={() => setAssignBookingTarget(booking)}
                                            >
                                              {canReactivateClosed
                                                ? "Reactivate & assign technician"
                                                : "Assign technician"}
                                            </MenuItem>
                                          )}
                                          {canAssignDispatch && !isClosed && currentTechnician && (
                                            <>
                                              <MenuItem
                                                icon={<FaUserClock />}
                                                onClick={() => setReassignBookingTarget(booking)}
                                              >
                                                Reassign technician
                                              </MenuItem>
                                              <MenuItem
                                                icon={<FaBullhorn />}
                                                color="orange.500"
                                                isDisabled={!id || releasingBookingId === id}
                                                onClick={() => handleReleaseTechnician(booking)}
                                              >
                                                {typeMeta.key === "scheduled"
                                                  ? "Release tech & reopen pool"
                                                  : "Release tech & re-broadcast"}
                                              </MenuItem>
                                            </>
                                          )}
                                          {canModifyBookings &&
                                            !isClosed &&
                                            ["in_progress", "started", "reached"].includes(rawStatus) && (
                                              <MenuItem
                                                icon={<FaCheckCircle />}
                                                color="green.600"
                                                isDisabled={!id || completingBookingId === id}
                                                onClick={() => handleForceComplete(booking)}
                                              >
                                                Mark completed
                                              </MenuItem>
                                            )}
                                          {canAssignDispatch && !isClosed && (
                                            <MenuItem
                                              icon={<FaRedoAlt />}
                                              isDisabled={!id || bookingRetryId === id}
                                              onClick={() => handleRetryBooking(booking)}
                                            >
                                              {!currentTechnician
                                                ? "Send to technicians again"
                                                : "Resend technician alert"}
                                            </MenuItem>
                                          )}
                                          {canModifyBookings && noShowAction && (
                                            <MenuItem
                                              icon={<FaMoneyBillWave />}
                                              onClick={() => handleOpenCompensation(booking, noShowAction)}
                                            >
                                              {noShowAction === "mark_paid"
                                                ? "Mark no-show paid"
                                                : "Review no-show claim"}
                                            </MenuItem>
                                          )}
                                          {canModifyBookings && !isClosed && typeMeta.key === "scheduled" && (
                                            <MenuItem
                                              icon={<FaCalendarAlt />}
                                              onClick={() => setRescheduleBookingTarget(booking)}
                                            >
                                              Reschedule time
                                            </MenuItem>
                                          )}
                                          {canModifyBookings && !isClosed && (
                                            <>
                                              <MenuDivider />
                                              <MenuItem
                                                icon={<FaBan />}
                                                color="red.500"
                                                onClick={() => setCancelBookingTarget(booking)}
                                              >
                                                Cancel booking
                                              </MenuItem>
                                            </>
                                          )}
                                          {canModifyBookings && isClosed && !booking?.isArchived && (
                                            <>
                                              <MenuDivider />
                                              <MenuItem
                                                icon={<FaArchive />}
                                                onClick={() => setArchiveBookingTarget(booking)}
                                              >
                                                Archive booking
                                              </MenuItem>
                                            </>
                                          )}
                                        </MenuList>
                                      </Menu>
                                    </HStack>
                                  </Td>
                                </Tr>
                              );
                            })}
                          </Tbody>
                        </Table>
                      </Box>

                      <VStack
                        display={{ base: "flex", md: "none" }}
                        spacing={3}
                        align="stretch"
                      >
                        {pagedBookings.map((booking, index) => {
                          const id = bookingIdOf(booking);
                          const technician = technicianOf(booking);
                          const currentTechnician = technician?.isCurrent
                            ? technician
                            : null;
                          const previousTechnician =
                            technician && !technician.isCurrent
                              ? technician
                              : null;
                          const noShowAction = noShowActionOf(booking);
                          const typeMeta = getBookingTypeMeta(booking);
                          const slotInfo = getBookingScheduleInfo(booking);
                          const rawStatus = String(booking?.status || "").trim().toLowerCase();
                          const plainStatus = getBookingPlainStatus(booking);
                          const slaState = getBookingSlaStatus(booking);
                          const isExpired = rawStatus === "expired";
                          const isCancelled = ["cancelled", "canceled"].includes(rawStatus);
                          const isCompleted = rawStatus === "completed";
                          const isClosed = plainStatus.isClosed;
                          const paymentStatusLower = String(
                            booking?.paymentStatus || booking?.refundStatus || ""
                          ).toLowerCase();
                          const canReactivateClosed =
                            isClosed &&
                            (isCancelled || isExpired) &&
                            !["refunded", "refund_initiated", "partial_refund"].includes(
                              paymentStatusLower
                            );

                          return (
                            <Box
                              key={id || `mobile-booking-${index}`}
                              p={4}
                              borderRadius="12px"
                              border="1px solid"
                              borderColor={isDark ? "gray.700" : "gray.200"}
                              borderLeftWidth="4px"
                              borderLeftColor={
                                plainStatus.isMissed
                                  ? "red.400"
                                  : currentTechnician
                                  ? "teal.400"
                                  : previousTechnician && !isClosed
                                  ? "orange.400"
                                  : isClosed
                                  ? "gray.400"
                                  : "teal.400"
                              }
                              bg={isDark ? "gray.800" : "white"}
                              cursor="pointer"
                              onClick={() => handleOpenDrawer(id)}
                              boxShadow="0 1px 3px 0 rgba(0, 0, 0, 0.04)"
                            >
                              <Flex justify="space-between" align="flex-start" gap={2}>
                                <Box minW={0}>
                                  <HStack spacing={1}>
                                    <Badge
                                      colorScheme="teal"
                                      variant="subtle"
                                      fontSize="xs"
                                      fontFamily="mono"
                                      fontWeight="700"
                                      borderRadius="md"
                                      px={2}
                                      py={0.5}
                                    >
                                      #{id ? id.slice(-8) : "—"}
                                    </Badge>
                                    {id && (
                                      <IconButton
                                        size="2xs"
                                        icon={
                                          <Icon
                                            as={copiedKey === `mbid_${id}` ? FaCheck : FaCopy}
                                            boxSize={2.5}
                                          />
                                        }
                                        variant="ghost"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          copyToClipboard(id, `mbid_${id}`, "Booking ID");
                                        }}
                                        aria-label="Copy booking ID"
                                      />
                                    )}
                                    <Badge
                                      colorScheme={typeMeta.key === "scheduled" ? "purple" : "cyan"}
                                      variant="subtle"
                                      borderRadius="full"
                                      px={2}
                                      py={0.5}
                                      fontSize="2xs"
                                      fontWeight="700"
                                    >
                                      {typeMeta.key === "scheduled" ? "Scheduled" : "Instant"}
                                    </Badge>
                                  </HStack>
                                  <Text fontSize="sm" fontWeight="800" mt={1.5}>
                                    {customerNameOf(booking, customerLookup)}
                                  </Text>
                                  <Text fontSize="xs" color="gray.500" fontFamily="mono" noOfLines={1}>
                                    {customerPhoneOf(booking, customerLookup)}
                                  </Text>
                                </Box>
                                <VStack align="flex-end" spacing={0.5} maxW="170px">
                                  <Badge
                                    colorScheme={plainStatus.colorScheme}
                                    variant="subtle"
                                    fontSize="2xs"
                                    borderRadius="full"
                                    px={2}
                                    py={0.5}
                                    fontWeight="700"
                                  >
                                    {plainStatus.label}
                                  </Badge>
                                  {slaState && (
                                    <Badge
                                      colorScheme={slaState.colorScheme}
                                      variant="solid"
                                      fontSize="3xs"
                                      borderRadius="full"
                                      px={1.5}
                                    >
                                      {slaState.label}
                                    </Badge>
                                  )}
                                  {plainStatus.nextStep && (
                                    <Text fontSize="3xs" color="gray.500" textAlign="right">
                                      {plainStatus.nextStep}
                                    </Text>
                                  )}
                                </VStack>
                              </Flex>

                              <Flex justify="space-between" align="center" mt={3} gap={2}>
                                <VStack align="flex-start" spacing={0.5} minW={0}>
                                  <Text fontSize="xs" fontWeight="700" noOfLines={2}>
                                    {serviceNameOf(booking)}
                                  </Text>
                                  <HStack spacing={1.5} color="gray.500">
                                    <Icon as={FaMapMarkerAlt} boxSize={2.5} />
                                    <Text fontSize="2xs" fontWeight="600" noOfLines={1}>
                                      {districtNameOf(booking, districtLookup)}
                                    </Text>
                                  </HStack>
                                </VStack>
                                <Text fontSize="sm" fontWeight="800" color="teal.600" whiteSpace="nowrap">
                                  {formatFriendlyCurrency(bookingAmountOf(booking))}
                                </Text>
                              </Flex>

                              <Box
                                mt={2.5}
                                p={2}
                                borderRadius="8px"
                                bg={isDark ? "gray.750" : "gray.50"}
                                border="1px solid"
                                borderColor={isDark ? "gray.700" : "gray.200"}
                              >
                                <Flex justify="space-between" align="center" flexWrap="wrap" gap={1}>
                                  <HStack spacing={1.5}>
                                    <Icon as={FaCalendarAlt} boxSize={3} color="teal.500" />
                                    <Text fontSize="2xs" fontWeight="700">
                                      {slotInfo.date ? formatFriendlyDateTime(slotInfo.date) : "Date unassigned"}
                                    </Text>
                                  </HStack>
                                  {slotInfo.timeLabel ? (
                                    <Badge
                                      colorScheme="purple"
                                      variant="subtle"
                                      fontSize="3xs"
                                      px={2}
                                      py={0.5}
                                      borderRadius="md"
                                      fontWeight="700"
                                    >
                                      <HStack spacing={1}>
                                        <Icon as={FaClock} boxSize={2} />
                                        <Text>{slotInfo.timeLabel}</Text>
                                      </HStack>
                                    </Badge>
                                  ) : (
                                    <Text fontSize="3xs" color="gray.400">
                                      {scheduleLabelOf(booking)}
                                    </Text>
                                  )}
                                </Flex>
                              </Box>

                              <Flex justify="space-between" align="center" mt={3} gap={2}>
                                <HStack spacing={1.5} color="gray.600" minW={0}>
                                  {currentTechnician ? (
                                    <HStack spacing={2} align="center">
                                      <Avatar
                                        size="xs"
                                        name={currentTechnician.name || "Technician"}
                                        bg="teal.500"
                                        color="white"
                                        fontSize="2xs"
                                      />
                                      <Box minW={0}>
                                        <Text fontSize="xs" fontWeight="700" noOfLines={1}>
                                          {currentTechnician.name || "Technician"}
                                        </Text>
                                        <Text fontSize="3xs" color="green.600" fontWeight="700">
                                          Confirmed
                                        </Text>
                                      </Box>
                                    </HStack>
                                  ) : previousTechnician && !isClosed ? (
                                    <HStack spacing={2} align="center">
                                      <Avatar
                                        size="xs"
                                        name={previousTechnician.name || "Technician"}
                                        bg="orange.400"
                                        color="white"
                                        fontSize="2xs"
                                      />
                                      <Box minW={0}>
                                        <Text fontSize="xs" fontWeight="700" color="gray.600" noOfLines={1}>
                                          {previousTechnician.name || "Technician"}
                                        </Text>
                                        <Text fontSize="3xs" color="orange.600" fontWeight="600">
                                          Dropped out · Assign another
                                        </Text>
                                      </Box>
                                    </HStack>
                                  ) : isExpired ? (
                                    <Text fontSize="2xs" color="gray.500" fontWeight="600">
                                      Expired, no technician found
                                    </Text>
                                  ) : isCancelled ? (
                                    <Text fontSize="2xs" color="gray.500" fontWeight="600">
                                      Cancelled
                                    </Text>
                                  ) : isCompleted ? (
                                    <Text fontSize="2xs" color="gray.500" fontWeight="600">
                                      No technician recorded
                                    </Text>
                                  ) : (
                                    <HStack spacing={1.5} color="orange.600">
                                      <Icon as={FaUserClock} boxSize={3} />
                                      <Text fontSize="2xs" fontWeight="600">
                                        Looking for a technician
                                      </Text>
                                    </HStack>
                                  )}
                                </HStack>

                                <HStack spacing={1.5} onClick={(event) => event.stopPropagation()}>
                                  <Button
                                    size="xs"
                                    variant="outline"
                                    onClick={() => handleOpenDrawer(id)}
                                  >
                                    Details
                                  </Button>
                                  {canAssignDispatch && ((!currentTechnician && !isClosed) || canReactivateClosed) && (
                                    <Button
                                      size="xs"
                                      colorScheme="teal"
                                      onClick={() => setAssignBookingTarget(booking)}
                                    >
                                      Assign
                                    </Button>
                                  )}
                                  {canAssignDispatch && currentTechnician && !isClosed && (
                                    <Button
                                      size="xs"
                                      colorScheme={slaState ? "red" : "orange"}
                                      variant={slaState ? "solid" : "outline"}
                                      onClick={() => setReassignBookingTarget(booking)}
                                    >
                                      Reassign
                                    </Button>
                                  )}
                                </HStack>
                              </Flex>

                              {canModifyBookings && noShowAction && (
                                <Button
                                  size="xs"
                                  mt={3}
                                  w="full"
                                  colorScheme={
                                    noShowAction === "mark_paid" ? "teal" : "orange"
                                  }
                                  variant="outline"
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    handleOpenCompensation(booking, noShowAction);
                                  }}
                                >
                                  {noShowAction === "mark_paid"
                                    ? "Mark no-show compensation as paid"
                                    : "Review no-show claim"}
                                </Button>
                              )}
                            </Box>
                          );
                        })}
                      </VStack>

                      {filteredBookings.length > 0 && (
                        <Box mt={4}>
                          <TablePagination
                            page={bookingPage}
                            totalPages={
                              isServerPaged
                                ? bookingTotalPages
                                : Math.max(1, Math.ceil(sortedBookings.length / bookingLimit))
                            }
                            totalRows={isServerPaged ? bookingTotal : sortedBookings.length}
                            indexOfFirst={(bookingPage - 1) * bookingLimit}
                            indexOfLast={Math.min(
                              bookingPage * bookingLimit,
                              isServerPaged ? bookingTotal : sortedBookings.length
                            )}
                            rowsPerPage={bookingLimit}
                            onPageChange={setBookingPage}
                            onRowsPerPageChange={(value) => {
                              setBookingLimit(value);
                              setBookingPage(1);
                            }}
                            label="bookings"
                          />
                        </Box>
                      )}
                    </>
                  )}
                </>
              )}
            </TabPanel>

            <TabPanel px={{ base: 3, md: 5 }} py={5}>
              <NoShowCompensationTab
                onRefreshPendingCount={handleNoShowCountChange}
                customerLookup={customerLookup}
              />
            </TabPanel>

            <TabPanel px={{ base: 3, md: 5 }} py={5}>
              <DispatchQueueTab
                onInspectBooking={handleOpenDrawer}
                stats={stats}
                health={health}
                onRefreshStats={loadTelemetry}
              />
            </TabPanel>

            <TabPanel px={{ base: 3, md: 5 }} py={5}>
              <VStack align="stretch" spacing={4}>
                <Flex justify="flex-start">
                  <SegmentedTabs
                    size="sm"
                    activeTab={setupSubTab}
                    onChange={setSetupSubTab}
                    tabs={[
                      { id: "coverage", label: "Area coverage" },
                      { id: "slots", label: "Time slots" },
                      {
                        id: "locations",
                        label: "Tech locations",
                        count: missingBaseCount > 0 ? missingBaseCount : undefined,
                      },
                    ]}
                  />
                </Flex>
                {setupSubTab === "coverage" && <ZoneHealthTab />}
                {setupSubTab === "slots" && <ScheduleSlotSettingsTab />}
                {setupSubTab === "locations" && (
                  <TechnicianBaseLocationTab onRefreshMissingCount={setMissingBaseCount} />
                )}
              </VStack>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </Card>

      <BookingDetailDrawer
        isOpen={isDrawerOpen}
        onClose={() => {
          setIsDrawerOpen(false);
          setSelectedDrawerBookingId("");
        }}
        bookingId={selectedDrawerBookingId}
        initialBooking={
          bookings.find((b) => bookingIdOf(b) === selectedDrawerBookingId) || null
        }
        customerLookup={customerLookup}
        onOpenCompensation={handleOpenCompensation}
        onOpenTracker={handleOpenTracker}
        onRefreshParent={handleRefreshAll}
        isDark={isDark}
      />

      <EligibleTechniciansDiscoveryModal
        isOpen={Boolean(assignBookingTarget)}
        onClose={() => setAssignBookingTarget(null)}
        booking={assignBookingTarget}
        onAssignSuccess={handleRefreshAll}
      />

      <EmergencyReassignModal
        isOpen={Boolean(reassignBookingTarget)}
        onClose={() => setReassignBookingTarget(null)}
        booking={reassignBookingTarget}
        onSuccess={handleRefreshAll}
      />

      <AdminCancelBookingModal
        isOpen={Boolean(cancelBookingTarget)}
        onClose={() => setCancelBookingTarget(null)}
        booking={cancelBookingTarget}
        onSuccess={handleRefreshAll}
      />

      <AdminRescheduleBookingModal
        isOpen={Boolean(rescheduleBookingTarget)}
        onClose={() => setRescheduleBookingTarget(null)}
        booking={rescheduleBookingTarget}
        onSuccess={handleRefreshAll}
      />

      <AdminArchiveBookingModal
        isOpen={Boolean(archiveBookingTarget)}
        onClose={() => setArchiveBookingTarget(null)}
        booking={archiveBookingTarget}
        onSuccess={handleRefreshAll}
      />

      <BookingTrackingModal
        isOpen={isTrackerOpen}
        onClose={handleCloseTracker}
        bookingId={trackerBookingId}
        customerLookup={customerLookup}
        onOpenCompensation={handleTrackerCompensation}
      />

      <NoShowCompensationModal
        isOpen={isCompensationModalOpen}
        onClose={() => {
          setIsCompensationModalOpen(false);
          setSelectedCompensationBooking(null);
        }}
        booking={selectedCompensationBooking}
        actionType={compensationActionType}
        onSuccess={() => {
          const isMounted = { current: true };
          loadTelemetry(isMounted, true);
          loadLiveBookings(isMounted, true);
          setLastUpdated(new Date());
        }}
      />

      <ConfirmActionModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmAction}
        title={confirmContent.title}
        description={confirmContent.description}
        confirmText={confirmContent.confirmText}
        confirmColorScheme={confirmContent.confirmColorScheme}
        icon={confirmContent.icon}
        details={
          confirmAction === "retry-all" && failedCount > 0
            ? [
                `${failedCount} undelivered ${failedCount === 1 ? "alert" : "alerts"} will be sent again.`,
                "Eligible technicians will be notified automatically.",
              ]
            : undefined
        }
      />
    </Box>
  );
}
