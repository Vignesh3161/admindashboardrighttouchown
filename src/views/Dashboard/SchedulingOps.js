import React, { useState, useEffect, useCallback, useMemo } from "react";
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
  Heading,
  HStack,
  Icon,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Menu,
  MenuButton,
  MenuDivider,
  MenuItem,
  MenuList,
  Select,
  SimpleGrid,
  Skeleton,
  Switch,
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
  useColorMode,
} from "@chakra-ui/react";
import { FaTruckFast } from "react-icons/fa6";
import {
  FaBullhorn,
  FaCalendarAlt,
  FaCheck,
  FaCheckCircle,
  FaChevronDown,
  FaChevronRight,
  FaClock,
  FaCopy,
  FaExclamationTriangle,
  FaEye,
  FaMapMarkerAlt,
  FaMapMarkedAlt,
  FaMoneyBillWave,
  FaPlay,
  FaRedoAlt,
  FaSearch,
  FaTimes,
  FaUserCheck,
  FaUserClock,
  FaWrench,
} from "react-icons/fa";
import Card from "components/Card/Card.js";
import { useAppToast } from "components/feedback";
import TablePagination from "components/common/TablePagination";
import RefreshButton from "components/common/RefreshButton";
import StatusBadge from "components/common/StatusBadge";
import ConfirmActionModal from "components/common/ConfirmActionModal";
import { KpiCard } from "components/common";

import {
  getDispatchStats,
  getDispatchHealth,
  retryFailedDispatches,
  restartDispatchWorker,
  getAllSchedulingBookings,
  retryDispatch,
} from "api/scheduling";
import { listDistricts } from "api/districts";

import {
  formatFriendlyDateTime,
  formatFriendlyCurrency,
  getBookingTypeMeta,
  getBookingCustomerName,
  getBookingCustomerPhone,
  getBookingTechnicianInfo,
  getBookingScheduleInfo,
  getBookingAmount,
} from "components/Scheduling/schedulingFormatters";

import BookingTrackingModal from "components/Scheduling/BookingTrackingModal";
import ScheduledJobPoolTab from "components/Scheduling/ScheduledJobPoolTab";
import DispatchQueueTab from "components/Scheduling/DispatchQueueTab";
import NoShowCompensationTab from "components/Scheduling/NoShowCompensationTab";
import ZoneHealthTab from "components/Scheduling/ZoneHealthTab";
import ScheduleSlotSettingsTab from "components/Scheduling/ScheduleSlotSettingsTab";
import BookingDetailDrawer from "components/Scheduling/BookingDetailDrawer";
import NoShowCompensationModal from "components/Scheduling/NoShowCompensationModal";

const bookingIdOf = (booking) =>
  String(booking?._id || booking?.bookingId || booking?.id || "");

const technicianOf = (booking) => getBookingTechnicianInfo(booking);

const currentTechnicianOf = (booking) => {
  const technician = technicianOf(booking);
  return technician?.isCurrent ? technician : null;
};

const noShowOf = (booking) =>
  booking?.customerNoShow || booking?.noShow || null;

const customerNameOf = (booking, lookup = null) =>
  getBookingCustomerName(booking, lookup);

const customerPhoneOf = (booking, lookup = null) =>
  getBookingCustomerPhone(booking, lookup) || "No phone on file";

const formatBookingLifecycleStatus = (rawStatus) => {
  const s = String(rawStatus || "").trim().toLowerCase();
  if (!s) return { label: "Pending", colorScheme: "gray" };
  if (["completed"].includes(s)) return { label: "Completed", colorScheme: "teal" };
  if (["in_progress", "started", "work_started"].includes(s))
    return { label: "In Progress", colorScheme: "blue" };
  if (["on_the_way", "reached", "arrived"].includes(s))
    return { label: "On the Way", colorScheme: "cyan" };
  if (["accepted", "confirmed", "assigned"].includes(s))
    return { label: "Confirmed", colorScheme: "green" };
  if (["searching", "pending", "open"].includes(s))
    return { label: "Searching Tech", colorScheme: "orange" };
  if (["cancelled", "canceled"].includes(s))
    return { label: "Cancelled", colorScheme: "red" };
  if (["expired"].includes(s))
    return { label: "Expired", colorScheme: "orange" };
  return {
    label: s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    colorScheme: "gray",
  };
};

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
  const noShow = noShowOf(booking);
  return String(noShow?.compensationStatus || noShow?.status || "").toLowerCase();
};

const hasNoShowClaim = (booking) => {
  const noShow = noShowOf(booking);
  if (!noShow) return false;
  return Boolean(
    noShow.status ||
      noShow.compensationStatus ||
      noShow.amount ||
      noShow.compensationPaise ||
      noShow.reportedAt
  );
};

const noShowActionOf = (booking) => {
  if (!hasNoShowClaim(booking)) return null;
  const status = noShowStatusOf(booking);
  if (status === "approved") return "mark_paid";
  if (["paid", "settled", "posted", "rejected", "declined"].includes(status)) {
    return null;
  }
  return "approve";
};

const dispatchBadgeOf = (booking) => {
  const status = String(booking?.status || "").toLowerCase();
  if (hasNoShowClaim(booking)) {
    const noShowStatus = noShowStatusOf(booking);
    if (["paid", "settled", "posted"].includes(noShowStatus)) {
      return {
        label: "No-show settled",
        colorScheme: "gray",
        icon: FaCheckCircle,
      };
    }
    if (noShowStatus === "approved") {
      return {
        label: "No-show approved",
        colorScheme: "orange",
        icon: FaCheckCircle,
      };
    }
    if (["rejected", "declined"].includes(noShowStatus)) {
      return {
        label: "No-show rejected",
        colorScheme: "red",
        icon: FaTimes,
      };
    }
    return {
      label: "No-show reported",
      colorScheme: "orange",
      icon: FaExclamationTriangle,
    };
  }
  if (status === "cancelled" || status === "canceled") {
    return { label: "Cancelled", colorScheme: "gray", icon: FaTimes };
  }
  if (status === "completed") {
    return { label: "Completed", colorScheme: "teal", icon: FaCheckCircle };
  }
  if (status === "expired") {
    return { label: "Expired", colorScheme: "orange", icon: FaClock };
  }
  if (currentTechnicianOf(booking)) {
    return {
      label: "Technician assigned",
      colorScheme: "teal",
      icon: FaUserCheck,
    };
  }
  if (technicianOf(booking)) {
    return {
      label: "Previously assigned",
      colorScheme: "orange",
      icon: FaUserClock,
    };
  }
  return {
    label: "Finding technician",
    colorScheme: "gray",
    icon: FaBullhorn,
  };
};

const isCompletedBooking = (booking) =>
  String(booking?.status || "").toLowerCase() === "completed";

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

  const [activeMainTab, setActiveMainTab] = useState(0);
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
  const [bookingStatusFilter, setBookingStatusFilter] = useState("ALL");
  const [bookingTypeFilter, setBookingTypeFilter] = useState("ALL");
  const [bookingDistrictFilter, setBookingDistrictFilter] = useState("ALL");
  const [bookingSort, setBookingSort] = useState("NEWEST");
  const [districts, setDistricts] = useState([]);
  const [bookingPage, setBookingPage] = useState(1);
  const [bookingLimit, setBookingLimit] = useState(15);
  const [bookingRetryId, setBookingRetryId] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");

  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState(null);
  const [noShowClaimsCount, setNoShowClaimsCount] = useState(0);
  const [telemetryLoading, setTelemetryLoading] = useState(true);
  const [telemetryError, setTelemetryError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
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
    async (isMounted = { current: true }, silent = false) => {
      if (!silent) setBookingsLoading(true);

      const { data, error } = await getAllSchedulingBookings({ limit: 100 });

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
      setBookings(items);
      if (Array.isArray(customersList) && customersList.length > 0) {
        setCustomers(customersList);
      }

      const pendingNoShow = items.filter((booking) => {
        const noShow = noShowOf(booking);
        const status = String(
          noShow?.compensationStatus || noShow?.status || ""
        ).toLowerCase();
        return (
          Boolean(noShow) &&
          (status === "pending" || status === "requested" || status === "reported")
        );
      }).length;
      setNoShowClaimsCount(pendingNoShow);
    },
    [toast]
  );

  const loadDistricts = useCallback(async () => {
    const { data, error } = await listDistricts();

    if (error) return;

    const response = data?.result ?? data?.data ?? data ?? [];
    const items = Array.isArray(response)
      ? response
      : response?.districts ?? response?.items ?? [];
    setDistricts(items);
  }, []);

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

  useEffect(() => {
    if (!autoRefresh) return undefined;

    let active = true;
    const timer = setInterval(async () => {
      await Promise.all([
        loadTelemetry({ current: active }, true),
        loadLiveBookings({ current: active }, true),
      ]);
      if (active) setLastUpdated(new Date());
    }, 30000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [autoRefresh, loadTelemetry, loadLiveBookings]);

  const handleRefreshAll = useCallback(async () => {
    setRefreshing(true);
    const isMounted = { current: true };
    await Promise.all([
      loadTelemetry(isMounted),
      loadLiveBookings(isMounted),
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
          "Every failed job has been put back into the dispatch queue.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    }

    if (confirmAction === "restart-worker") {
      const { error } = await restartDispatchWorker();
      if (error) throw new Error(error);
      toast({
        title: "Dispatch worker restarted",
        description: "Job matching has resumed. Live processing may take a few seconds to catch up.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    }

    await handleRefreshAll();
  };

  const handleRetryBooking = async (bookingId) => {
    if (!bookingId) return;
    setBookingRetryId(bookingId);
    const { error, status } = await retryDispatch(bookingId);
    setBookingRetryId(null);

    if (error) {
      if (status === 409) {
        toast({
          title: "Already in the dispatch queue",
          description:
            "This booking is already being matched or broadcast to technicians.",
          status: "info",
          duration: 3000,
          isClosable: true,
        });
        return;
      }
      toast.error(error, {
        title: "Could not retry dispatch",
        duration: 3000,
        isClosable: true,
      });
      return;
    }

    toast({
      title: "Dispatch requeued",
      description: `Booking #${String(bookingId).slice(
        -8
      )} is back in the matching queue.`,
      status: "success",
      duration: 2500,
      isClosable: true,
    });

    const isMounted = { current: true };
    await Promise.all([
      loadTelemetry(isMounted, true),
      loadLiveBookings(isMounted, true),
    ]);
    setLastUpdated(new Date());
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

  const assignedCount = useMemo(
    () =>
      bookings.filter((booking) => Boolean(currentTechnicianOf(booking))).length,
    [bookings]
  );

  const instantCount = useMemo(
    () =>
      bookings.filter(
        (booking) => getBookingTypeMeta(booking).key === "instant"
      ).length,
    [bookings]
  );

  const scheduledCount = Math.max(0, bookings.length - instantCount);
  const unassignedCount = Math.max(0, bookings.length - assignedCount);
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
    ? lastUpdated.toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      })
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

  const latestBooking = useMemo(() => {
    if (filteredBookings.length === 0) return null;

    return [...filteredBookings].sort(
      (a, b) =>
        createdTimeOf(b) - createdTimeOf(a) ||
        scheduleTimeOf(b) - scheduleTimeOf(a)
    )[0];
  }, [filteredBookings]);

  const pagedBookings = useMemo(() => {
    const start = (bookingPage - 1) * bookingLimit;
    return sortedBookings.slice(start, start + bookingLimit);
  }, [sortedBookings, bookingPage, bookingLimit]);

  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(sortedBookings.length / bookingLimit));
    if (bookingPage > totalPages) setBookingPage(totalPages);
  }, [sortedBookings.length, bookingLimit, bookingPage]);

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
      label: "Live Bookings",
      value: bookings.length,
      footnote:
        bookings.length === 0
          ? "No bookings right now"
          : `${instantCount} instant · ${scheduledCount} scheduled`,
      icon: FaCalendarAlt,
      iconBg: isDark ? "gray.700" : "teal.50",
      iconColor: isDark ? "teal.200" : "teal.600",
    },
    {
      tab: 0,
      label: "Awaiting Assignment",
      value: unassignedCount,
      footnote:
        unassignedCount > 0
          ? `${unassignedCount} waiting for technician match`
          : "All active bookings assigned",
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
      tab: 2,
      label: "Failed Dispatches",
      value: failedCount,
      footnote:
        failedCount > 0
          ? `${failedCount} jobs need manual retry`
          : `${pendingCount} jobs queued in dispatch`,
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
      tab: 3,
      label: "No-Show Claims",
      value: noShowClaimsCount,
      footnote:
        noShowClaimsCount > 0
          ? `${noShowClaimsCount} claims waiting for review`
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
            failedCount === 1 ? "dispatch" : "dispatches"
          }?`,
          description:
            "Every failed job will be put back into the dispatch queue and offered to eligible technicians again.",
          confirmText: "Retry failed dispatches",
          confirmColorScheme: "red",
          icon: FaRedoAlt,
        }
      : {
          title: "Restart the dispatch worker?",
          description:
            "The worker will restart and resume technician matching. Live dispatch processing may pause for a few seconds.",
          confirmText: "Restart worker",
          confirmColorScheme: "orange",
          icon: FaPlay,
        };

  const renderDispatchBadge = (booking) => {
    const state = dispatchBadgeOf(booking);
    return (
      <StatusBadge
        colorScheme={state.colorScheme}
        label={state.label}
        variant="subtle"
        showDot
      />
    );
  };

  return (
    <Box pt={0} px={0} pb="40px">
      <Box
        position={{ base: "static", md: "sticky" }}
        top={{ base: "0", md: "64px" }}
        zIndex="900"
        bg="gray.50"
        pt={{ base: 1, md: 2 }}
        pb={{ base: 2, md: 3 }}
      >
      <Flex
        direction={{ base: "column", xl: "row" }}
        justify="space-between"
        align={{ base: "flex-start", xl: "center" }}
        gap={4}
        mb={2}
      >
        <Box>
          <HStack spacing={3} align="flex-start">
            <Flex
              w="46px"
              h="46px"
              borderRadius="14px"
              bg="teal.500"
              color="white"
              align="center"
              justify="center"
              flexShrink={0}
            >
              <Icon as={FaTruckFast} boxSize={5} />
            </Flex>
            <Box>
              <Heading as="h1" size="lg" fontWeight="900" letterSpacing="-0.4px">
                Scheduling &amp; Dispatch
              </Heading>
              <Text fontSize="xs" color="gray.500" mt={0.5}>
                Monitor live bookings, dispatch health, slot configuration, and technician assignments
              </Text>
            </Box>
          </HStack>
        </Box>

        <VStack align={{ base: "flex-start", xl: "flex-end" }} spacing={2}>
          <HStack spacing={2} flexWrap="wrap">
            <Tooltip
              label={
                isWorkerOk
                  ? "The dispatch worker is processing scheduled jobs"
                  : "The dispatch worker may be paused or unhealthy"
              }
              hasArrow
            >
              <StatusBadge
                colorScheme={isWorkerOk ? "teal" : "red"}
                label={isWorkerOk ? "Worker online" : "Worker offline"}
                variant={isWorkerOk ? "subtle" : "solid"}
                showDot
              />
            </Tooltip>

            <HStack
              spacing={2}
              px={2.5}
              py={1.5}
              border="1px solid"
              borderColor={isDark ? "gray.700" : "gray.200"}
              borderRadius="full"
              bg={isDark ? "gray.800" : "white"}
            >
              <Text fontSize="2xs" color="gray.500" fontWeight="700">
                Updated {lastUpdatedLabel}
              </Text>
              <Box w="1px" h="12px" bg={isDark ? "gray.600" : "gray.200"} />
              <Text fontSize="2xs" color="gray.500" fontWeight="700">
                Auto
              </Text>
              <Switch
                size="sm"
                colorScheme="teal"
                isChecked={autoRefresh}
                onChange={(event) => setAutoRefresh(event.target.checked)}
                aria-label="Auto refresh every 30 seconds"
              />
            </HStack>
          </HStack>

          <HStack spacing={2} flexWrap="wrap">
            {failedCount > 0 && (
              <Button
                size="sm"
                colorScheme="red"
                leftIcon={<FaRedoAlt size={11} />}
                borderRadius="10px"
                fontWeight="700"
                onClick={() => openConfirm("retry-all")}
              >
                Retry {failedCount} failed
              </Button>
            )}

            <RefreshButton
              isLoading={refreshing}
              onClick={handleRefreshAll}
              aria-label="Refresh scheduling and dispatch"
            />
          </HStack>
        </VStack>
      </Flex>
      </Box>

      {telemetryError && (
        <Alert status="warning" borderRadius="12px" mb={4} fontSize="sm">
          <AlertIcon />
          <Box flex="1">
            <Text fontWeight="800">Some live metrics could not be refreshed</Text>
            <Text fontSize="xs">{telemetryError}</Text>
          </Box>
          <Button size="xs" variant="outline" onClick={handleRefreshAll}>
            Try again
          </Button>
        </Alert>
      )}

      {/* KPI Summary Cards */}
      <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} spacing={3.5} mb={5}>
        {summaryCards.map((card) => {
          const isSelected = activeMainTab === card.tab;
          return (
            <KpiCard
              key={card.label}
              title={card.label}
              value={card.value}
              footnote={card.footnote}
              icon={card.icon}
              iconBg={card.iconBg}
              iconColor={card.iconColor}
              isLoading={overviewLoading}
              cursor="pointer"
              onClick={() => setActiveMainTab(card.tab)}
              borderColor={isSelected ? (isDark ? "teal.400" : "teal.500") : undefined}
              boxShadow={isSelected ? "md" : undefined}
              role="button"
              tabIndex={0}
              aria-label={`Switch to ${card.label} tab`}
            />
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
            overflowX="auto"
            overflowY="hidden"
            pb={1}
            css={{
              scrollbarWidth: "thin",
              scrollbarColor: isDark ? "#0D9488 transparent" : "#14B8A6 transparent",
              "&::-webkit-scrollbar": { height: "4px" },
              "&::-webkit-scrollbar-track": { background: "transparent" },
              "&::-webkit-scrollbar-thumb": {
                background: isDark ? "#0D9488" : "#14B8A6",
                borderRadius: "4px",
              },
            }}
          >
            <Tab fontWeight="700" fontSize="sm" py={3.5} px={{ base: 3, md: 4 }} whiteSpace="nowrap">
              <HStack spacing={2}>
                <Icon as={FaBullhorn} boxSize={3.5} />
                <Text>Scheduled Job Pool</Text>
                {poolUrgentCount > 0 ? (
                  <Badge colorScheme="red" variant="solid" borderRadius="full" px={2} fontSize="2xs">
                    {poolUrgentCount} urgent
                  </Badge>
                ) : (
                  <Badge colorScheme="teal" variant="subtle" borderRadius="full" px={2} fontSize="2xs">
                    Live
                  </Badge>
                )}
              </HStack>
            </Tab>

            <Tab fontWeight="700" fontSize="sm" py={3.5} px={{ base: 3, md: 4 }} whiteSpace="nowrap">
              <HStack spacing={2}>
                <Icon as={FaCalendarAlt} boxSize={3.5} />
                <Text>Bookings</Text>
                <Badge colorScheme="gray" borderRadius="full" px={2} fontSize="2xs">
                  {bookings.length}
                </Badge>
              </HStack>
            </Tab>

            <Tab fontWeight="700" fontSize="sm" py={3.5} px={{ base: 3, md: 4 }} whiteSpace="nowrap">
              <HStack spacing={2}>
                <Icon as={FaTruckFast} boxSize={3.5} />
                <Text>Dispatch queue</Text>
                <Badge
                  colorScheme={failedCount > 0 ? "red" : "gray"}
                  variant={failedCount > 0 ? "solid" : "subtle"}
                  borderRadius="full"
                  px={2}
                  fontSize="2xs"
                >
                  {failedCount > 0 ? `${failedCount} failed` : `${pendingCount} pending`}
                </Badge>
              </HStack>
            </Tab>

            <Tab fontWeight="700" fontSize="sm" py={3.5} px={{ base: 3, md: 4 }} whiteSpace="nowrap">
              <HStack spacing={2}>
                <Icon as={FaMoneyBillWave} boxSize={3.5} />
                <Text>No-show claims</Text>
                <Badge
                  colorScheme={noShowClaimsCount > 0 ? "orange" : "gray"}
                  variant={noShowClaimsCount > 0 ? "solid" : "subtle"}
                  borderRadius="full"
                  px={2}
                  fontSize="2xs"
                >
                  {noShowClaimsCount}
                </Badge>
              </HStack>
            </Tab>

            <Tab fontWeight="700" fontSize="sm" py={3.5} px={{ base: 3, md: 4 }} whiteSpace="nowrap">
              <HStack spacing={2}>
                <Icon as={FaMapMarkedAlt} boxSize={3.5} />
                <Text>Zone health</Text>
              </HStack>
            </Tab>

            <Tab fontWeight="700" fontSize="sm" py={3.5} px={{ base: 3, md: 4 }} whiteSpace="nowrap">
              <HStack spacing={2}>
                <Icon as={FaClock} boxSize={3.5} />
                <Text>Scheduled Slots</Text>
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

            {/* TAB 1: BOOKINGS */}
            <TabPanel px={{ base: 3, md: 5 }} py={5}>
              {latestBooking && (
                <Box
                  mb={4}
                  p={{ base: 4, md: 5 }}
                  borderRadius="14px"
                  border="1px solid"
                  borderColor={isDark ? "teal.700" : "teal.200"}
                  bg={isDark ? "gray.800" : "teal.50"}
                >
                  <Flex
                    direction={{ base: "column", lg: "row" }}
                    justify="space-between"
                    align={{ base: "stretch", lg: "center" }}
                    gap={4}
                  >
                    <Box minW={0}>
                      <HStack spacing={2} flexWrap="wrap" mb={2}>
                        <Badge
                          colorScheme="teal"
                          borderRadius="full"
                          px={2.5}
                          fontSize="2xs"
                        >
                          Latest job
                        </Badge>
                        <Text
                          fontSize="xs"
                          fontFamily="mono"
                          fontWeight="800"
                          color={isDark ? "teal.200" : "teal.700"}
                        >
                          #{bookingIdOf(latestBooking).slice(-8) || "—"}
                        </Text>
                        {renderDispatchBadge(latestBooking)}
                      </HStack>

                      <Text
                        fontSize={{ base: "md", md: "lg" }}
                        fontWeight="800"
                        color={isDark ? "gray.100" : "gray.800"}
                        noOfLines={1}
                      >
                        {customerNameOf(latestBooking, customerLookup)} ·{" "}
                        {serviceNameOf(latestBooking)}
                      </Text>

                      <HStack
                        spacing={{ base: 2, md: 4 }}
                        mt={2}
                        flexWrap="wrap"
                        color={isDark ? "gray.400" : "gray.600"}
                      >
                        <HStack spacing={1.5}>
                          <Icon as={FaMapMarkerAlt} boxSize={3} />
                          <Text fontSize="xs" fontWeight="600">
                            {districtNameOf(latestBooking, districtLookup)}
                          </Text>
                        </HStack>
                        <HStack spacing={1.5}>
                          <Icon as={FaCalendarAlt} boxSize={3} />
                          <Text fontSize="xs" fontWeight="600">
                            {scheduleLabelOf(latestBooking)}
                          </Text>
                        </HStack>
                        <Text
                          fontSize="sm"
                          fontWeight="800"
                          color={isDark ? "teal.200" : "teal.700"}
                        >
                          {formatFriendlyCurrency(
                            bookingAmountOf(latestBooking)
                          )}
                        </Text>
                      </HStack>
                    </Box>

                    <HStack spacing={2} flexShrink={0}>
                      <Button
                        size="xs"
                        variant="outline"
                        leftIcon={<FaEye size={10} />}
                        isDisabled={!bookingIdOf(latestBooking)}
                        onClick={() =>
                          handleOpenDrawer(bookingIdOf(latestBooking))
                        }
                      >
                        Details
                      </Button>
                      <Button
                        size="xs"
                        variant="ghost"
                        leftIcon={<FaBullhorn size={10} />}
                        isDisabled={!bookingIdOf(latestBooking)}
                        onClick={() =>
                          handleOpenTracker(bookingIdOf(latestBooking))
                        }
                      >
                        Track
                      </Button>
                    </HStack>
                  </Flex>
                </Box>
              )}

              {/* PRIMARY TYPE SEPARATION SELECTOR */}
              <Box
                p={2.5}
                mb={3.5}
                borderRadius="14px"
                border="1px solid"
                borderColor={isDark ? "gray.700" : "gray.200"}
                bg={isDark ? "gray.800" : "white"}
                boxShadow="0 1px 3px 0 rgba(0, 0, 0, 0.03)"
              >
                <Flex
                  direction={{ base: "column", md: "row" }}
                  justify="space-between"
                  align={{ base: "stretch", md: "center" }}
                  gap={3}
                >
                  <HStack spacing={2} flexWrap="wrap">
                    <Button
                      size="sm"
                      variant={bookingTypeFilter === "ALL" ? "solid" : "outline"}
                      colorScheme="teal"
                      borderRadius="10px"
                      fontWeight="700"
                      fontSize="xs"
                      onClick={() => {
                        setBookingTypeFilter("ALL");
                        setBookingPage(1);
                      }}
                    >
                      All Bookings
                      <Badge
                        ml={2}
                        borderRadius="full"
                        px={2}
                        py={0.5}
                        fontSize="2xs"
                        colorScheme={bookingTypeFilter === "ALL" ? "whiteAlpha" : "teal"}
                      >
                        {bookings.length}
                      </Badge>
                    </Button>

                    <Button
                      size="sm"
                      variant={bookingTypeFilter === "INSTANT" ? "solid" : "outline"}
                      colorScheme="cyan"
                      borderRadius="10px"
                      fontWeight="700"
                      fontSize="xs"
                      leftIcon={<Icon as={FaTruckFast} />}
                      onClick={() => {
                        setBookingTypeFilter("INSTANT");
                        setBookingPage(1);
                      }}
                    >
                      Instant On-Demand
                      <Badge
                        ml={2}
                        borderRadius="full"
                        px={2}
                        py={0.5}
                        fontSize="2xs"
                        colorScheme={bookingTypeFilter === "INSTANT" ? "whiteAlpha" : "cyan"}
                      >
                        {instantCount}
                      </Badge>
                    </Button>

                    <Button
                      size="sm"
                      variant={bookingTypeFilter === "SCHEDULED" ? "solid" : "outline"}
                      colorScheme="purple"
                      borderRadius="10px"
                      fontWeight="700"
                      fontSize="xs"
                      leftIcon={<Icon as={FaCalendarAlt} />}
                      onClick={() => {
                        setBookingTypeFilter("SCHEDULED");
                        setBookingPage(1);
                      }}
                    >
                      Scheduled Bookings
                      <Badge
                        ml={2}
                        borderRadius="full"
                        px={2}
                        py={0.5}
                        fontSize="2xs"
                        colorScheme={bookingTypeFilter === "SCHEDULED" ? "whiteAlpha" : "purple"}
                      >
                        {scheduledCount}
                      </Badge>
                    </Button>
                  </HStack>

                  <HStack spacing={2} justify={{ base: "space-between", md: "flex-end" }}>
                    <Badge
                      colorScheme={
                        bookingTypeFilter === "SCHEDULED"
                          ? "purple"
                          : bookingTypeFilter === "INSTANT"
                          ? "cyan"
                          : "teal"
                      }
                      variant="subtle"
                      borderRadius="full"
                      px={3}
                      py={1}
                      fontSize="xs"
                      fontWeight="600"
                    >
                      {bookingTypeFilter === "SCHEDULED"
                        ? `📅 ${filteredBookings.length} Scheduled Slot Appointment${filteredBookings.length !== 1 ? "s" : ""}`
                        : bookingTypeFilter === "INSTANT"
                        ? `⚡ ${filteredBookings.length} Instant On-Demand Job${filteredBookings.length !== 1 ? "s" : ""}`
                        : `📋 ${filteredBookings.length} of ${bookings.length} Bookings`}
                    </Badge>
                  </HStack>
                </Flex>
              </Box>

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
                  gap={3}
                  align={{ base: "stretch", xl: "center" }}
                  justify="space-between"
                >
                  <Flex
                    direction={{ base: "column", md: "row" }}
                    gap={2.5}
                    flex="1"
                    wrap="wrap"
                    align="center"
                  >
                    <InputGroup size="sm" minW={{ base: "100%", md: "260px" }} flex="1">
                      <InputLeftElement pointerEvents="none">
                        <Icon as={FaSearch} color="gray.400" />
                      </InputLeftElement>
                      <Input
                        placeholder="Search booking ID, customer, service, technician..."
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
                      minW="150px"
                      value={bookingStatusFilter}
                      onChange={(event) => {
                        setBookingStatusFilter(event.target.value);
                        setBookingPage(1);
                      }}
                      borderRadius="8px"
                      bg={isDark ? "gray.800" : "white"}
                      aria-label="Filter bookings by status"
                    >
                      <option value="ALL">All statuses</option>
                      <option value="UNASSIGNED">Waiting for technician</option>
                      <option value="ASSIGNED">Technician assigned</option>
                      <option value="NOSHOW">No-show reported</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="CANCELLED">Cancelled</option>
                    </Select>

                    <Select
                      size="sm"
                      w={{ base: "100%", sm: "auto" }}
                      minW="160px"
                      value={bookingTypeFilter}
                      onChange={(event) => {
                        setBookingTypeFilter(event.target.value);
                        setBookingPage(1);
                      }}
                      borderRadius="8px"
                      bg={isDark ? "gray.800" : "white"}
                      aria-label="Filter by booking type"
                    >
                      <option value="ALL">All booking types</option>
                      <option value="INSTANT">Instant bookings ({instantCount})</option>
                      <option value="SCHEDULED">
                        Scheduled bookings ({scheduledCount})
                      </option>
                    </Select>

                    <Select
                      size="sm"
                      w={{ base: "100%", sm: "auto" }}
                      minW="150px"
                      value={bookingDistrictFilter}
                      onChange={(event) => {
                        setBookingDistrictFilter(event.target.value);
                        setBookingPage(1);
                      }}
                      borderRadius="8px"
                      bg={isDark ? "gray.800" : "white"}
                      aria-label="Filter bookings by district"
                    >
                      <option value="ALL">All districts</option>
                      {districtOptions.map((district) => (
                        <option key={district.id} value={district.id}>
                          {district.name} ({district.count})
                        </option>
                      ))}
                    </Select>

                    <Select
                      size="sm"
                      w={{ base: "100%", sm: "auto" }}
                      minW="140px"
                      value={bookingSort}
                      onChange={(event) => {
                        setBookingSort(event.target.value);
                        setBookingPage(1);
                      }}
                      borderRadius="8px"
                      bg={isDark ? "gray.800" : "white"}
                      aria-label="Sort bookings"
                    >
                      <option value="NEWEST">Newest created</option>
                      <option value="SOONEST">Soonest scheduled</option>
                      <option value="LATEST">Latest scheduled</option>
                      <option value="CUSTOMER">Customer name</option>
                    </Select>

                    {hasActiveFilters && (
                      <Button
                        size="sm"
                        variant="ghost"
                        colorScheme="red"
                        leftIcon={<FaTimes size={10} />}
                        onClick={clearFilters}
                      >
                        Clear filters
                      </Button>
                    )}
                  </Flex>

                  <HStack spacing={2} justify={{ base: "space-between", xl: "flex-end" }} flexShrink={0}>
                    <Badge colorScheme="teal" variant="subtle" borderRadius="full" px={2.5} py={1} fontSize="xs">
                      {pagedBookings.length} of {sortedBookings.length} bookings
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
                            : "No scheduled bookings yet"}
                        </Text>
                        <Text fontSize="sm" color="gray.500" maxW="380px" textAlign="center">
                          {hasActiveFilters
                            ? "Try a different search or status, or clear the filters to see every booking."
                            : "New customer bookings will appear here as soon as they are scheduled."}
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
                              <Th py={3.5} fontSize="2xs">BOOKING ID &amp; TYPE</Th>
                              <Th py={3.5} fontSize="2xs">CUSTOMER</Th>
                              <Th py={3.5} fontSize="2xs">SERVICE &amp; AMOUNT</Th>
                              <Th py={3.5} fontSize="2xs">
                                {bookingTypeFilter === "SCHEDULED"
                                  ? "SCHEDULED APPOINTMENT & SLOT"
                                  : bookingTypeFilter === "INSTANT"
                                  ? "DISPATCH TIMELINE"
                                  : "SCHEDULED SLOT / DISPATCH"}
                              </Th>
                              <Th py={3.5} fontSize="2xs">BOOKING &amp; DISPATCH STATUS</Th>
                              <Th py={3.5} fontSize="2xs">TECHNICIAN</Th>
                              <Th py={3.5} fontSize="2xs" textAlign="right">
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
                              const bookingCompleted = isCompletedBooking(booking);
                              const slotInfo = getBookingScheduleInfo(booking);
                              const rawLifecycle = String(booking?.status || "").trim();

                              return (
                                <Tr
                                  key={id || `booking-${index}`}
                                  _hover={{
                                    bg: isDark ? "gray.700" : "gray.50",
                                    cursor: "pointer",
                                  }}
                                  onClick={() => handleOpenDrawer(id)}
                                >
                                  <Td py={3.5}>
                                    <VStack align="flex-start" spacing={1}>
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
                                          <Tooltip label="Copy booking ID" hasArrow>
                                            <IconButton
                                              size="2xs"
                                              icon={
                                                <Icon
                                                  as={copiedKey === `bid_${id}` ? FaCheck : FaCopy}
                                                  boxSize={2.5}
                                                />
                                              }
                                              variant="ghost"
                                              colorScheme={
                                                copiedKey === `bid_${id}` ? "teal" : "gray"
                                              }
                                              onClick={(event) => {
                                                event.stopPropagation();
                                                copyToClipboard(id, `bid_${id}`, "Booking ID");
                                              }}
                                              aria-label="Copy booking ID"
                                            />
                                          </Tooltip>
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
                                          {typeMeta.key === "scheduled" ? "📅 SCHEDULED" : "⚡ INSTANT"}
                                        </Badge>
                                      </HStack>
                                      <HStack spacing={1.5}>
                                        <Icon as={FaMapMarkerAlt} boxSize={2.5} color="gray.400" />
                                        <Text fontSize="2xs" color="gray.500" fontWeight="600" noOfLines={1}>
                                          {districtNameOf(booking, districtLookup)}
                                        </Text>
                                      </HStack>
                                    </VStack>
                                  </Td>

                                  <Td py={3.5}>
                                    <HStack spacing={2.5}>
                                      <Avatar
                                        size="sm"
                                        name={customerNameOf(booking, customerLookup)}
                                        bg="teal.500"
                                        color="white"
                                        fontSize="2xs"
                                      />
                                      <VStack align="flex-start" spacing={0}>
                                        <Text fontSize="sm" fontWeight="700" noOfLines={1}>
                                          {customerNameOf(booking, customerLookup)}
                                        </Text>
                                        <Text
                                          fontSize="xs"
                                          color="gray.500"
                                          fontFamily="mono"
                                          noOfLines={1}
                                        >
                                          {customerPhoneOf(booking, customerLookup)}
                                        </Text>
                                      </VStack>
                                    </HStack>
                                  </Td>

                                  <Td py={3.5}>
                                    <VStack align="flex-start" spacing={0.5}>
                                      <Text
                                        fontSize="sm"
                                        fontWeight="700"
                                        color={isDark ? "gray.100" : "gray.800"}
                                        noOfLines={2}
                                        maxW="200px"
                                      >
                                        {serviceNameOf(booking)}
                                      </Text>
                                      <Text fontSize="sm" fontWeight="800" color="teal.600">
                                        {formatFriendlyCurrency(bookingAmountOf(booking))}
                                      </Text>
                                    </VStack>
                                  </Td>

                                  <Td py={3.5}>
                                    <VStack align="flex-start" spacing={1}>
                                      <HStack spacing={1.5}>
                                        <Icon as={FaCalendarAlt} boxSize={3} color="teal.500" />
                                        <Text fontSize="xs" fontWeight="700">
                                          {slotInfo.date
                                            ? formatFriendlyDateTime(slotInfo.date)
                                            : "Date unassigned"}
                                        </Text>
                                      </HStack>
                                      {slotInfo.timeLabel ? (
                                        <Badge
                                          colorScheme="purple"
                                          variant="subtle"
                                          fontSize="2xs"
                                          px={2.5}
                                          py={0.5}
                                          borderRadius="md"
                                          border="1px solid"
                                          borderColor={isDark ? "purple.700" : "purple.200"}
                                          fontWeight="700"
                                        >
                                          <HStack spacing={1}>
                                            <Icon as={FaClock} boxSize={2.5} />
                                            <Text>{slotInfo.timeLabel}</Text>
                                          </HStack>
                                        </Badge>
                                      ) : typeMeta.key === "instant" ? (
                                        <Badge
                                          colorScheme="cyan"
                                          variant="subtle"
                                          fontSize="2xs"
                                          px={2}
                                          py={0.5}
                                          borderRadius="full"
                                        >
                                          <HStack spacing={1}>
                                            <Icon as={FaTruckFast} boxSize={2.5} />
                                            <Text>Instant On-Demand</Text>
                                          </HStack>
                                        </Badge>
                                      ) : (
                                        <Badge
                                          colorScheme="gray"
                                          variant="outline"
                                          fontSize="2xs"
                                          px={2}
                                          borderRadius="full"
                                        >
                                          {typeMeta.label || "Scheduled"}
                                        </Badge>
                                      )}
                                    </VStack>
                                  </Td>

                                  <Td py={3.5}>
                                    <VStack align="flex-start" spacing={1}>
                                      {renderDispatchBadge(booking)}
                                      {rawLifecycle && (() => {
                                        const lifeMeta = formatBookingLifecycleStatus(rawLifecycle);
                                        return (
                                          <Badge
                                            colorScheme={lifeMeta.colorScheme}
                                            variant="outline"
                                            fontSize="3xs"
                                            borderRadius="full"
                                            px={2}
                                            py={0.5}
                                            fontWeight="600"
                                          >
                                            Booking: {lifeMeta.label}
                                          </Badge>
                                        );
                                      })()}
                                    </VStack>
                                  </Td>

                                  <Td py={3.5}>
                                    {currentTechnician ? (
                                      <HStack spacing={2.5} align="center">
                                        <Avatar
                                          size="xs"
                                          name={currentTechnician.name || "Technician"}
                                          bg="teal.500"
                                          color="white"
                                          fontSize="2xs"
                                        />
                                        <VStack align="flex-start" spacing={0} minW={0}>
                                          <HStack spacing={1.5}>
                                            <Text fontSize="sm" fontWeight="700" noOfLines={1}>
                                              {currentTechnician.name || "Technician"}
                                            </Text>
                                            <Badge
                                              colorScheme="green"
                                              variant="solid"
                                              fontSize="3xs"
                                              px={1.5}
                                              borderRadius="full"
                                            >
                                              Assigned
                                            </Badge>
                                          </HStack>
                                          {currentTechnician.mobileNumber && (
                                            <Text
                                              fontSize="2xs"
                                              color="gray.500"
                                              fontFamily="mono"
                                            >
                                              {currentTechnician.mobileNumber}
                                            </Text>
                                          )}
                                        </VStack>
                                      </HStack>
                                    ) : previousTechnician ? (
                                      <HStack spacing={2.5} align="center">
                                        <Avatar
                                          size="xs"
                                          name={previousTechnician.name || "Technician"}
                                          bg="orange.400"
                                          color="white"
                                          fontSize="2xs"
                                        />
                                        <VStack align="flex-start" spacing={0} minW={0}>
                                          <Text
                                            fontSize="sm"
                                            fontWeight="700"
                                            color="gray.600"
                                            noOfLines={1}
                                          >
                                            {previousTechnician.name || "Technician"}
                                          </Text>
                                          <Badge
                                            colorScheme="orange"
                                            variant="subtle"
                                            fontSize="3xs"
                                            borderRadius="full"
                                            px={1.5}
                                          >
                                            Released / Reassign Needed
                                          </Badge>
                                        </VStack>
                                      </HStack>
                                    ) : (
                                      <HStack spacing={1.5} color="gray.500">
                                        <Icon as={FaUserClock} boxSize={3} color={bookingCompleted ? "gray.400" : "orange.400"} />
                                        <Badge
                                          colorScheme={bookingCompleted ? "gray" : "orange"}
                                          variant="subtle"
                                          fontSize="2xs"
                                          borderRadius="full"
                                          px={2}
                                          py={0.5}
                                        >
                                          {bookingCompleted
                                            ? "No technician recorded"
                                            : "Auto-matching"}
                                        </Badge>
                                      </HStack>
                                    )}
                                  </Td>

                                  <Td py={3.5} onClick={(event) => event.stopPropagation()}>
                                    <HStack spacing={1.5} justify="flex-end">
                                      <Button
                                        size="xs"
                                        variant="outline"
                                        leftIcon={<FaEye size={10} />}
                                        onClick={() => handleOpenDrawer(id)}
                                      >
                                        Details
                                      </Button>

                                      <Tooltip
                                        label="See which technicians accepted, rejected, or expired"
                                        hasArrow
                                      >
                                        <Button
                                          size="xs"
                                          variant="ghost"
                                          colorScheme="gray"
                                          leftIcon={<FaBullhorn size={10} />}
                                          onClick={() => handleOpenTracker(id)}
                                        >
                                          Track
                                        </Button>
                                      </Tooltip>

                                      <Tooltip label="Send to dispatch queue again" hasArrow>
                                        <IconButton
                                          size="xs"
                                          variant="outline"
                                          colorScheme="teal"
                                          icon={<FaRedoAlt size={10} />}
                                          isLoading={bookingRetryId === id}
                                          isDisabled={!id}
                                          onClick={() => handleRetryBooking(id)}
                                          aria-label="Retry dispatch"
                                        />
                                      </Tooltip>

                                      {noShowAction && (
                                        <Button
                                          size="xs"
                                          colorScheme={
                                            noShowAction === "mark_paid" ? "teal" : "orange"
                                          }
                                          variant="solid"
                                          onClick={() =>
                                            handleOpenCompensation(booking, noShowAction)
                                          }
                                        >
                                          {noShowAction === "mark_paid"
                                            ? "Mark paid"
                                            : "Review"}
                                        </Button>
                                      )}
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
                          const bookingCompleted = isCompletedBooking(booking);
                          const slotInfo = getBookingScheduleInfo(booking);
                          const rawLifecycle = String(booking?.status || "").trim();
                          const lifeMeta = formatBookingLifecycleStatus(rawLifecycle);

                          return (
                            <Box
                              key={id || `mobile-booking-${index}`}
                              p={4}
                              borderRadius="12px"
                              border="1px solid"
                              borderColor={isDark ? "gray.700" : "gray.200"}
                              borderLeftWidth="4px"
                              borderLeftColor={
                                currentTechnician
                                  ? "teal.400"
                                  : previousTechnician
                                  ? "orange.400"
                                  : bookingCompleted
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
                                      {typeMeta.key === "scheduled" ? "📅 SCHEDULED" : "⚡ INSTANT"}
                                    </Badge>
                                  </HStack>
                                  <Text fontSize="sm" fontWeight="800" mt={1.5} noOfLines={1}>
                                    {customerNameOf(booking, customerLookup)}
                                  </Text>
                                  <Text fontSize="xs" color="gray.500" fontFamily="mono" noOfLines={1}>
                                    {customerPhoneOf(booking, customerLookup)}
                                  </Text>
                                </Box>
                                <VStack align="flex-end" spacing={1}>
                                  {renderDispatchBadge(booking)}
                                  {rawLifecycle && (
                                    <Badge
                                      colorScheme={lifeMeta.colorScheme}
                                      variant="outline"
                                      fontSize="3xs"
                                      borderRadius="full"
                                      px={2}
                                      py={0.5}
                                      fontWeight="600"
                                    >
                                      {lifeMeta.label}
                                    </Badge>
                                  )}
                                </VStack>
                              </Flex>

                              <Flex justify="space-between" align="center" mt={3} gap={2}>
                                <VStack align="flex-start" spacing={0.5} minW={0}>
                                  <Text fontSize="xs" fontWeight="700" noOfLines={1}>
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

                              {/* Scheduled Slot Details */}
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
                                        <Badge colorScheme="green" variant="solid" fontSize="3xs" px={1.5} borderRadius="full">
                                          Assigned
                                        </Badge>
                                      </Box>
                                    </HStack>
                                  ) : previousTechnician ? (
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
                                        <Badge colorScheme="orange" variant="subtle" fontSize="3xs" px={1.5} borderRadius="full">
                                          Released
                                        </Badge>
                                      </Box>
                                    </HStack>
                                  ) : (
                                    <HStack spacing={1.5}>
                                      <Icon as={FaUserClock} boxSize={3} color="orange.400" />
                                      <Badge colorScheme={bookingCompleted ? "gray" : "orange"} variant="subtle" fontSize="2xs" borderRadius="full">
                                        {bookingCompleted ? "No technician recorded" : "Auto-matching"}
                                      </Badge>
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
                                  <Button
                                    size="xs"
                                    variant="ghost"
                                    colorScheme="gray"
                                    onClick={() => handleOpenTracker(id)}
                                  >
                                    Track
                                  </Button>
                                  <IconButton
                                    size="xs"
                                    variant="outline"
                                    colorScheme="teal"
                                    icon={<FaRedoAlt size={10} />}
                                    isLoading={bookingRetryId === id}
                                    isDisabled={!id}
                                    onClick={() => handleRetryBooking(id)}
                                    aria-label="Retry dispatch"
                                  />
                                </HStack>
                              </Flex>

                              {noShowAction && (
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
                            totalPages={Math.max(
                              1,
                              Math.ceil(sortedBookings.length / bookingLimit)
                            )}
                            totalRows={sortedBookings.length}
                            indexOfFirst={(bookingPage - 1) * bookingLimit}
                            indexOfLast={Math.min(
                              bookingPage * bookingLimit,
                              sortedBookings.length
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
              <DispatchQueueTab
                onInspectBooking={handleOpenDrawer}
                stats={stats}
                health={health}
                onRefreshStats={loadTelemetry}
              />
            </TabPanel>

            <TabPanel px={{ base: 3, md: 5 }} py={5}>
              <NoShowCompensationTab
                onRefreshPendingCount={handleNoShowCountChange}
                customerLookup={customerLookup}
              />
            </TabPanel>

            <TabPanel px={{ base: 3, md: 5 }} py={5}>
              <ZoneHealthTab />
            </TabPanel>

            <TabPanel px={{ base: 3, md: 5 }} py={5}>
              <ScheduleSlotSettingsTab />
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
        isDark={isDark}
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
                `${failedCount} failed ${failedCount === 1 ? "job" : "jobs"} will be requeued.`,
                "Eligible technicians will be notified again automatically.",
              ]
            : undefined
        }
      />
    </Box>
  );
}
