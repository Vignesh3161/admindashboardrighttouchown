// src/components/Scheduling/ScheduledJobPoolTab.js
import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Avatar,
  Box,
  Flex,
  HStack,
  VStack,
  Text,
  Badge,
  Icon,
  Button,
  IconButton,
  Input,
  InputGroup,
  InputRightElement,
  Select,
  SimpleGrid,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Tooltip,
  Skeleton,
  Alert,
  AlertIcon,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider,
  useColorMode,
} from "@chakra-ui/react";
import {
  FaBullhorn,
  FaCalendarAlt,
  FaClock,
  FaCopy,
  FaEllipsisV,
  FaExclamationTriangle,
  FaEye,
  FaMapMarkerAlt,
  FaSearch,
  FaTools,
  FaUserCheck,
  FaUserClock,
  FaUserTimes,
  FaCog,
} from "react-icons/fa";
import Card from "components/Card/Card.js";
import { useAppToast, ErrorState } from "components/feedback";
import { KpiCard, SegmentedTabs, StatusBadge } from "components/common";
import TablePagination from "components/common/TablePagination";
import RefreshButton from "components/common/RefreshButton";
import {
  getScheduledPoolBookings,
  reopenScheduledPoolJob,
} from "api/scheduling";
import { ADMIN_SCHEDULED_POOL_EVENT } from "hooks/useAdminSocket";
import {
  formatFriendlyDateTime,
  formatFriendlyCurrency,
  formatFriendlyAddress,
  getBookingCustomerName,
  getBookingCustomerPhone,
  getBookingTechnicianInfo,
  getBookingScheduleInfo,
  getBookingAmount,
  getBookingTypeMeta,
  getAssignmentReleaseLabel,
  unwrapSchedulingPayload,
} from "./schedulingFormatters";

import EligibleTechniciansDiscoveryModal from "./EligibleTechniciansDiscoveryModal";
import EmergencyReassignModal from "./EmergencyReassignModal";
import PoolReviewNotesModal from "./PoolReviewNotesModal";
import PoolConfigModal from "./PoolConfigModal";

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

export default function ScheduledJobPoolTab({
  onOpenDrawer,
  districts = [],
  onUrgentCountChange,
  liveBookings = [],
}) {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const [statusFilter, setStatusFilter] = useState("all");
  const [districtFilter, setDistrictFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [bookings, setBookings] = useState([]);
  const [totalDocs, setTotalDocs] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [reopeningId, setReopeningId] = useState(null);

  // Pool KPI state
  const [counts, setCounts] = useState({
    in_review: 0,
    unassigned: 0,
    assigned: 0,
    overdue: 0,
    all: 0,
  });

  // Scheduled bookings from parent liveBookings (used as fallback & sync)
  const scheduledLiveBookings = useMemo(() => {
    if (!Array.isArray(liveBookings)) return [];
    return liveBookings.filter((b) => {
      const typeMeta = getBookingTypeMeta(b);
      return typeMeta.key === "scheduled" || b.bookingType === "schedule" || Boolean(b.scheduledAt);
    });
  }, [liveBookings]);

  // Modals state
  const [selectedDiscoveryBooking, setSelectedDiscoveryBooking] = useState(null);
  const [isDiscoveryOpen, setIsDiscoveryOpen] = useState(false);

  const [selectedReassignBooking, setSelectedReassignBooking] = useState(null);
  const [isReassignOpen, setIsReassignOpen] = useState(false);

  const [selectedReviewBooking, setSelectedReviewBooking] = useState(null);
  const [isReviewOpen, setIsReviewOpen] = useState(false);

  const [isConfigOpen, setIsConfigOpen] = useState(false);

  // Fetch pool bookings
  const fetchPoolData = useCallback(
    async (isSilent = false) => {
      try {
        if (!isSilent) setLoading(true);
        else setRefreshing(true);
        setLoadError(null);

        const params = {
          status: statusFilter,
          page,
          limit,
        };
        if (search.trim()) params.search = search.trim();
        if (districtFilter !== "ALL") params.districtId = districtFilter;

        const { data: responseBody, error: requestError } =
          await getScheduledPoolBookings(params);
        if (requestError) throw new Error(requestError);

        const data = unwrapSchedulingPayload(responseBody);
        const docs = Array.isArray(data.docs)
          ? data.docs
          : Array.isArray(data.jobs)
          ? data.jobs
          : Array.isArray(data)
          ? data
          : [];

        setBookings(docs);
        setTotalDocs(data.totalDocs || docs.length || 0);
        setTotalPages(data.totalPages || 1);

        if (data.counts) {
          setCounts(data.counts);
          if (onUrgentCountChange) {
            onUrgentCountChange(data.counts.in_review || 0);
          }
        } else if (scheduledLiveBookings.length > 0) {
          const now = Date.now();
          const inReview = scheduledLiveBookings.filter(
            (b) => b?.scheduledPool?.adminReviewStatus === "open"
          ).length;
          const assigned = scheduledLiveBookings.filter((b) =>
            Boolean(getBookingTechnicianInfo(b)?.isCurrent || b.technicianId)
          ).length;
          const unassigned = scheduledLiveBookings.filter(
            (b) =>
              !b.technicianId &&
              ["pending", "broadcasted", "open"].includes(
                String(b.status).toLowerCase()
              )
          ).length;
          const overdue = scheduledLiveBookings.filter((b) => {
            const time = new Date(
              b.scheduledAt || b.bookingDate || 0
            ).getTime();
            return (
              time > 0 &&
              time < now &&
              !["completed", "cancelled"].includes(
                String(b.status).toLowerCase()
              )
            );
          }).length;
          const fallbackCounts = {
            in_review: inReview,
            unassigned,
            assigned,
            overdue,
            all: scheduledLiveBookings.length,
          };
          setCounts(fallbackCounts);
          if (onUrgentCountChange) onUrgentCountChange(inReview);
        } else {
          const urgent = docs.filter(
            (b) => b?.scheduledPool?.adminReviewStatus === "open"
          ).length;
          if (onUrgentCountChange) {
            onUrgentCountChange(urgent);
          }
        }
      } catch (err) {
        console.error("fetchPoolData error:", err);
        setLoadError(err);
        toast.error(err, {
          title: "Pool Load Error",
          duration: 3500,
          isClosable: true,
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter, page, limit, search, districtFilter, toast, onUrgentCountChange, scheduledLiveBookings]
  );

  useEffect(() => {
    fetchPoolData();
  }, [fetchPoolData]);

  // Real-time Socket.IO Listener
  useEffect(() => {
    const handlePoolSocketEvent = (e) => {
      const { event, payload } = e?.detail || {};

      if (event === "scheduled_pool_escalated") {
        toast({
          title: "Urgent Escalation Alert",
          description: `Booking #${String(payload?.bookingId || "").slice(-6)} has escalated to Admin Review!`,
          status: "error",
          duration: 5000,
          isClosable: true,
        });
      } else if (event === "scheduled_pool_overdue") {
        toast({
          title: "Booking Overdue",
          description: `Booking #${String(payload?.bookingId || "").slice(-6)} passed scheduled time.`,
          status: "warning",
          duration: 5000,
          isClosable: true,
        });
      } else if (event === "scheduled_pool_claimed") {
        toast({
          title: "Job Claimed",
          description: `Booking #${String(payload?.bookingId || "").slice(-6)} claimed by a technician.`,
          status: "info",
          duration: 3000,
          isClosable: true,
        });
      } else if (event === "scheduled_pool_reopened") {
        toast({
          title: "Job Reopened to Pool",
          description: `Booking #${String(payload?.bookingId || "").slice(-6)} reopened for technician claims.`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      fetchPoolData(true);
    };

    window.addEventListener(ADMIN_SCHEDULED_POOL_EVENT, handlePoolSocketEvent);
    return () => {
      window.removeEventListener(ADMIN_SCHEDULED_POOL_EVENT, handlePoolSocketEvent);
    };
  }, [fetchPoolData, toast]);

  // Reopen Action
  const handleReopen = async (booking) => {
    const bookingId = booking?._id || booking?.id;
    if (!bookingId) return;

    try {
      setReopeningId(bookingId);
      const { error: reopenError } = await reopenScheduledPoolJob(bookingId);
      if (reopenError) throw new Error(reopenError);
      toast({
        title: "Job Reopened to Pool",
        description: "Booking is now available in technician pool feeds.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      fetchPoolData(true);
    } catch (err) {
      console.error("handleReopen error:", err);
      toast({
        title: "Reopen Failed",
        description: err?.message || "Could not reopen booking.",
        status: "error",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      setReopeningId(null);
    }
  };

  const copyToClipboard = (text, label) => {
    if (!text) return;
    navigator.clipboard?.writeText(String(text).trim());
    toast({
      title: "Copied to clipboard",
      description: `${label}: ${text}`,
      status: "info",
      duration: 1500,
    });
  };

  const getAppointmentCountdown = (scheduledAt) => {
    if (!scheduledAt) return null;
    const now = Date.now();
    const apptTime = new Date(scheduledAt).getTime();
    if (isNaN(apptTime)) return null;
    const diffMs = apptTime - now;

    if (diffMs < 0) {
      const overdueMins = Math.floor(Math.abs(diffMs) / 60000);
      return {
        label: `Overdue by ${
          overdueMins >= 60 ? `${Math.floor(overdueMins / 60)}h ${overdueMins % 60}m` : `${overdueMins}m`
        }`,
        isOverdue: true,
      };
    }
    const mins = Math.floor(diffMs / 60000);
    const hrs = Math.floor(mins / 60);
    const remainingMins = mins % 60;
    return {
      label: `Starts in ${hrs ? `${hrs}h ` : ""}${remainingMins}m`,
      isOverdue: false,
      isUrgent: mins <= 120,
    };
  };

  // Fallback filtering if backend returns empty or during initial load
  const displayedBookings = useMemo(() => {
    if (bookings && bookings.length > 0) return bookings;
    if (scheduledLiveBookings.length === 0) return [];

    return scheduledLiveBookings.filter((b) => {
      const status = String(b.status || "").toLowerCase();
      const tech = getBookingTechnicianInfo(b);
      const isAssigned = Boolean(tech?.isCurrent || b.technicianId);
      const isEscalated = b?.scheduledPool?.adminReviewStatus === "open";
      const now = Date.now();
      const apptTime = new Date(b.scheduledAt || b.bookingDate || 0).getTime();
      const isOverdue =
        apptTime > 0 &&
        apptTime < now &&
        !["completed", "cancelled"].includes(status);

      if (statusFilter === "in_review" && !isEscalated) return false;
      if (
        statusFilter === "unassigned" &&
        (isAssigned || ["completed", "cancelled"].includes(status))
      )
        return false;
      if (statusFilter === "assigned" && !isAssigned) return false;
      if (statusFilter === "overdue" && !isOverdue) return false;

      if (districtFilter !== "ALL") {
        const dId = String(
          b.districtId?._id || b.districtId || b.district || ""
        );
        if (dId !== districtFilter) return false;
      }

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const bId = String(b._id || b.bookingId || b.id || "").toLowerCase();
        const custName = String(getBookingCustomerName(b) || "").toLowerCase();
        const custPhone = String(
          getBookingCustomerPhone(b) || ""
        ).toLowerCase();
        if (!bId.includes(q) && !custName.includes(q) && !custPhone.includes(q))
          return false;
      }

      return true;
    });
  }, [bookings, scheduledLiveBookings, statusFilter, districtFilter, search]);

  return (
    <Box>
      {/* 1. 4 PURE DISPLAY KPI SUMMARY CARDS */}
      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={3.5} mb={5}>
        <KpiCard
          title="Urgent In-Review"
          value={counts.in_review}
          footnote={
            counts.in_review > 0
              ? "Action required: escalated jobs"
              : "No urgent escalations"
          }
          icon={FaExclamationTriangle}
          iconBg={counts.in_review > 0 ? "red.50" : "gray.50"}
          iconColor={counts.in_review > 0 ? "red.600" : "gray.500"}
          borderColor={counts.in_review > 0 ? "red.200" : undefined}
          cursor="pointer"
          _hover={{ transform: "translateY(-1px)", shadow: "sm" }}
          transition="all 0.15s ease"
          onClick={() => {
            setStatusFilter("in_review");
            setPage(1);
          }}
        />
        <KpiCard
          title="Open in Pool"
          value={counts.unassigned}
          footnote="Unclaimed bookings visible to techs"
          icon={FaBullhorn}
          iconBg="teal.50"
          iconColor="teal.600"
          cursor="pointer"
          _hover={{ transform: "translateY(-1px)", shadow: "sm" }}
          transition="all 0.15s ease"
          onClick={() => {
            setStatusFilter("unassigned");
            setPage(1);
          }}
        />
        <KpiCard
          title="Assigned & Confirmed"
          value={counts.assigned}
          footnote="Technician scheduled & confirmed"
          icon={FaUserCheck}
          iconBg="green.50"
          iconColor="green.600"
          cursor="pointer"
          _hover={{ transform: "translateY(-1px)", shadow: "sm" }}
          transition="all 0.15s ease"
          onClick={() => {
            setStatusFilter("assigned");
            setPage(1);
          }}
        />
        <KpiCard
          title="Overdue Appointments"
          value={counts.overdue}
          footnote={
            counts.overdue > 0
              ? "Passed appointment start window"
              : "All slots on schedule"
          }
          icon={FaClock}
          iconBg={counts.overdue > 0 ? "orange.50" : "gray.50"}
          iconColor={counts.overdue > 0 ? "orange.600" : "gray.500"}
          cursor="pointer"
          _hover={{ transform: "translateY(-1px)", shadow: "sm" }}
          transition="all 0.15s ease"
          onClick={() => {
            setStatusFilter("overdue");
            setPage(1);
          }}
        />
      </SimpleGrid>

      {/* 2. URGENT ESCALATION ALERT BANNER */}
      {counts.in_review > 0 && statusFilter !== "in_review" && (
        <Alert
          status="error"
          borderRadius="12px"
          mb={4}
          p={3}
          border="1px solid"
          borderColor="red.300"
        >
          <AlertIcon />
          <Box flex="1">
            <Text fontSize="xs" fontWeight="700">
              {counts.in_review} Scheduled Booking{counts.in_review > 1 ? "s" : ""} in Urgent Admin Review!
            </Text>
            <Text fontSize="2xs" color="gray.600">
              Unclaimed bookings reached the 2-hour window or a technician cancelled close to the appointment.
            </Text>
          </Box>
          <Button
            size="xs"
            colorScheme="red"
            borderRadius="8px"
            onClick={() => {
              setStatusFilter("in_review");
              setPage(1);
            }}
          >
            Review Escalations
          </Button>
        </Alert>
      )}

      {/* 3. SEGMENTED STATUS TABS & FILTER TOOLBAR */}
      <Flex
        direction={{ base: "column", xl: "row" }}
        justify="space-between"
        align={{ base: "stretch", xl: "center" }}
        gap={3}
        mb={4}
      >
        <SegmentedTabs
          size="sm"
          activeTab={statusFilter}
          onChange={(tabId) => {
            setStatusFilter(tabId);
            setPage(1);
          }}
          storageKey="admin_scheduled_pool_status"
          tabs={[
            { id: "all", label: "All Bookings", count: counts.all || totalDocs || displayedBookings.length },
            { id: "assigned", label: "Assigned", count: counts.assigned },
            { id: "unassigned", label: "Open in Pool", count: counts.unassigned },
            { id: "overdue", label: "Overdue", count: counts.overdue },
            { id: "in_review", label: "In Review", count: counts.in_review },
          ]}
        />

        <HStack spacing={2} flexWrap="wrap" justify={{ base: "flex-start", xl: "flex-end" }}>
          <InputGroup size="sm" maxW={{ base: "100%", sm: "230px" }}>
            <Input
              placeholder="Search ID, customer, phone..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              borderRadius="8px"
              bg={isDark ? "gray.800" : "white"}
              fontSize="xs"
            />
            <InputRightElement>
              <Icon as={FaSearch} color="gray.400" boxSize={3} />
            </InputRightElement>
          </InputGroup>

          <Select
            size="sm"
            maxW="180px"
            borderRadius="8px"
            value={districtFilter}
            onChange={(e) => {
              setDistrictFilter(e.target.value);
              setPage(1);
            }}
            bg={isDark ? "gray.800" : "white"}
            fontSize="xs"
          >
            <option value="ALL">All Districts ({districts.length})</option>
            {districts.map((d) => (
              <option key={d._id || d.id} value={d._id || d.id}>
                {d.name || d.districtName}
              </option>
            ))}
          </Select>

          <RefreshButton
            onClick={() => fetchPoolData()}
            isLoading={loading || refreshing}
            size="sm"
            iconOnly
            aria-label="Refresh scheduled job pool"
          />

          <Tooltip label="Runtime Pool Settings (Master switch & lead time)" hasArrow>
            <IconButton
              size="sm"
              variant="outline"
              borderRadius="8px"
              icon={<FaCog />}
              onClick={() => setIsConfigOpen(true)}
              aria-label="Pool Settings"
            />
          </Tooltip>
        </HStack>
      </Flex>

      {/* 4. POOL BOOKINGS TABLE */}
      <Card
        p={0}
        borderRadius="12px"
        border="1px solid"
        borderColor={isDark ? "gray.700" : "gray.200"}
        overflow="hidden"
        boxShadow="0 1px 3px 0 rgba(0, 0, 0, 0.03)"
      >
        <Box overflowX="auto">
          <Table size="sm" variant="simple">
            <Thead bg={isDark ? "gray.800" : "gray.50"}>
              <Tr>
                <Th fontSize="2xs" py={3.5} color="gray.500">Booking &amp; Customer</Th>
                <Th fontSize="2xs" py={3.5} color="gray.500">Service &amp; Amount</Th>
                <Th fontSize="2xs" py={3.5} color="gray.500">Scheduled Slot</Th>
                <Th fontSize="2xs" py={3.5} color="gray.500">Booking &amp; Pool Status</Th>
                <Th fontSize="2xs" py={3.5} color="gray.500">Technician Assignment</Th>
                <Th fontSize="2xs" py={3.5} color="gray.500" textAlign="right">Actions</Th>
              </Tr>
            </Thead>
            <Tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <Tr key={idx}>
                    <Td colSpan={6} py={4}>
                      <Skeleton h="28px" borderRadius="6px" />
                    </Td>
                  </Tr>
                ))
              ) : loadError && displayedBookings.length === 0 ? (
                <Tr>
                  <Td colSpan={6} py={8}>
                    <ErrorState
                      error={loadError}
                      title="Failed to load scheduled pool bookings"
                      onRetry={() => fetchPoolData()}
                      retryLabel="Reload Scheduled Pool"
                    />
                  </Td>
                </Tr>
              ) : displayedBookings.length === 0 ? (
                <Tr>
                  <Td colSpan={6} py={12} textAlign="center">
                    <Icon as={FaCalendarAlt} boxSize={8} color="gray.300" mb={2} />
                    <Text fontSize="sm" fontWeight="700" color={isDark ? "gray.300" : "gray.700"}>
                      No Scheduled Bookings Found
                    </Text>
                    <Text fontSize="xs" color="gray.500" mt={1}>
                      There are currently no scheduled slot bookings matching the active tab and filters.
                    </Text>
                  </Td>
                </Tr>
              ) : (
                displayedBookings.map((booking) => {
                  const bId = booking._id || booking.id || "";
                  const shortId = bId ? bId.slice(-6).toUpperCase() : "—";
                  const pool = booking.scheduledPool || {};
                  const isEscalated = pool.adminReviewStatus === "open";
                  const isReopening = reopeningId === bId;

                  const customerName = getBookingCustomerName(booking);
                  const customerPhone = getBookingCustomerPhone(booking);
                  const address = formatFriendlyAddress(
                    booking.address || booking.addressSnapshot
                  );

                  const serviceName =
                    booking.serviceId?.serviceName ||
                    booking.serviceSnapshot?.serviceName ||
                    booking.serviceName ||
                    "Service";
                  const amount = getBookingAmount(booking);
                  const districtName =
                    booking.districtId?.name ||
                    booking.districtId?.districtName ||
                    booking.districtName ||
                    booking.addressSnapshot?.district ||
                    "";

                  // Slot details from shared formatter
                  const scheduleInfo = getBookingScheduleInfo(booking);
                  const slotTimeLabel =
                    scheduleInfo.timeLabel || booking.slotLabel || "";
                  const slotDateSource =
                    scheduleInfo.date || booking.scheduledAt;
                  const countdown = getAppointmentCountdown(
                    booking.scheduledAt || slotDateSource
                  );

                  // Lifecycle & Pool status
                  const rawStatus = String(booking?.status || "").toLowerCase();
                  const isClosed = ["cancelled", "canceled", "completed", "expired"].includes(rawStatus);
                  const lifecycle = formatBookingLifecycleStatus(booking.status);
                  const techInfo = getBookingTechnicianInfo(booking);
                  const currentTech = techInfo?.isCurrent ? techInfo : null;
                  const previousTech =
                    techInfo && !techInfo.isCurrent ? techInfo : null;
                  const isAssigned = Boolean(currentTech);
                  const releaseReason =
                    pool.adminEscalationReason ||
                    techInfo?.latestAssignment?.releaseReason ||
                    booking.cancelReason;

                  return (
                    <Tr
                      key={bId}
                      bg={isEscalated ? (isDark ? "rgba(220, 38, 38, 0.12)" : "red.50") : undefined}
                      _hover={{
                        bg: isEscalated
                          ? isDark
                            ? "rgba(220, 38, 38, 0.18)"
                            : "red.100"
                          : isDark
                          ? "gray.750"
                          : "gray.50",
                      }}
                      transition="background 0.15s ease"
                    >
                      {/* 1. Booking / Customer */}
                      <Td py={3.5}>
                        <HStack spacing={2.5} align="flex-start">
                          <Avatar
                            size="sm"
                            name={customerName}
                            bg="teal.500"
                            color="white"
                            fontSize="2xs"
                            mt={0.5}
                          />
                          <VStack align="flex-start" spacing={0.5} minW={0}>
                            <HStack spacing={1}>
                              <Badge
                                colorScheme="purple"
                                variant="subtle"
                                fontSize="2xs"
                                px={1.5}
                                borderRadius="md"
                                fontFamily="mono"
                              >
                                #{shortId}
                              </Badge>
                              <Tooltip label="Copy full Booking ID" hasArrow>
                                <IconButton
                                  size="2xs"
                                  variant="ghost"
                                  icon={<FaCopy />}
                                  onClick={() => copyToClipboard(bId, "Booking ID")}
                                  aria-label="Copy ID"
                                />
                              </Tooltip>
                            </HStack>
                            <Text fontWeight="700" fontSize="xs" noOfLines={1}>
                              {customerName}
                            </Text>
                            {customerPhone && (
                              <Text fontSize="2xs" color="gray.500" fontFamily="mono">
                                {customerPhone}
                              </Text>
                            )}
                            <Text
                              fontSize="2xs"
                              color="gray.400"
                              noOfLines={1}
                              maxW="210px"
                              title={address}
                            >
                              {address}
                            </Text>
                          </VStack>
                        </HStack>
                      </Td>

                      {/* 2. Service & Pricing */}
                      <Td py={3.5}>
                        <VStack align="flex-start" spacing={1}>
                          <Text fontWeight="700" fontSize="xs" noOfLines={2} maxW="180px">
                            {serviceName}
                          </Text>
                          <HStack spacing={2} flexWrap="wrap">
                            <Text fontSize="xs" color="teal.600" fontWeight="800">
                              {formatFriendlyCurrency(amount)}
                            </Text>
                            {districtName && (
                              <Badge
                                colorScheme="gray"
                                variant="outline"
                                fontSize="2xs"
                                borderRadius="full"
                                px={1.5}
                              >
                                <HStack spacing={1}>
                                  <Icon as={FaMapMarkerAlt} boxSize={2} />
                                  <Text>{districtName}</Text>
                                </HStack>
                              </Badge>
                            )}
                          </HStack>
                        </VStack>
                      </Td>

                      {/* 3. Scheduled Slot Window */}
                      <Td py={3.5}>
                        <VStack align="flex-start" spacing={1}>
                          {slotDateSource && (
                            <HStack spacing={1.5}>
                              <Icon as={FaCalendarAlt} color="teal.500" boxSize={3} />
                              <Text fontWeight="700" fontSize="xs">
                                {formatFriendlyDateTime(slotDateSource)}
                              </Text>
                            </HStack>
                          )}

                          {slotTimeLabel ? (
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
                                <Text>{slotTimeLabel}</Text>
                              </HStack>
                            </Badge>
                          ) : (
                            <Text fontSize="2xs" color="gray.400" fontStyle="italic">
                              Exact slot window not tagged
                            </Text>
                          )}

                          {countdown && (
                            <Badge
                              colorScheme={
                                countdown.isOverdue
                                  ? "red"
                                  : countdown.isUrgent
                                  ? "orange"
                                  : "teal"
                              }
                              variant={countdown.isOverdue ? "solid" : "subtle"}
                              fontSize="2xs"
                              px={2}
                              borderRadius="full"
                            >
                              {countdown.label}
                            </Badge>
                          )}
                        </VStack>
                      </Td>

                      {/* 4. Booking & Pool Status */}
                      <Td py={3.5}>
                        <VStack align="flex-start" spacing={1.5}>
                          <HStack spacing={1.5} flexWrap="wrap">
                            <StatusBadge
                              colorScheme={lifecycle.colorScheme}
                              label={lifecycle.label}
                              variant="subtle"
                              showDot
                            />
                            {isEscalated ? (
                              <Badge
                                colorScheme="red"
                                variant="solid"
                                fontSize="2xs"
                                px={2}
                                py={0.5}
                                borderRadius="full"
                              >
                                Escalated
                              </Badge>
                            ) : isAssigned ? (
                              <Badge
                                colorScheme="green"
                                variant="outline"
                                fontSize="2xs"
                                px={2}
                                py={0.5}
                                borderRadius="full"
                              >
                                Pool Assigned
                              </Badge>
                            ) : (
                              <Badge
                                colorScheme="teal"
                                variant="outline"
                                fontSize="2xs"
                                px={2}
                                py={0.5}
                                borderRadius="full"
                              >
                                Open in Pool
                              </Badge>
                            )}
                          </HStack>

                          {releaseReason && (
                            <Text fontSize="2xs" color="red.600" fontWeight="600" noOfLines={1}>
                              Reason: {getAssignmentReleaseLabel(releaseReason)}
                            </Text>
                          )}

                          {pool.reviewNote && (
                            <Text
                              fontSize="2xs"
                              color="gray.500"
                              noOfLines={1}
                              maxW="190px"
                              title={pool.reviewNote}
                            >
                              Note: {pool.reviewNote}
                            </Text>
                          )}
                        </VStack>
                      </Td>

                      {/* 5. Technician Assignment */}
                      <Td py={3.5}>
                        {currentTech ? (
                          <HStack spacing={2} align="center">
                            <Avatar
                              size="xs"
                              name={currentTech.name}
                              bg="green.500"
                              color="white"
                              fontSize="2xs"
                            />
                            <Box minW={0}>
                              <HStack spacing={1.5}>
                                <Text fontWeight="700" fontSize="xs" noOfLines={1}>
                                  {currentTech.name}
                                </Text>
                                <Badge colorScheme="green" variant="solid" fontSize="3xs" px={1.5} borderRadius="full">
                                  Assigned
                                </Badge>
                              </HStack>
                              {currentTech.phone && (
                                <Text fontSize="2xs" color="gray.500" fontFamily="mono">
                                  {currentTech.phone}
                                </Text>
                              )}
                            </Box>
                          </HStack>
                        ) : previousTech ? (
                          <HStack spacing={2}>
                            <Avatar
                              size="xs"
                              name={previousTech.name}
                              bg="orange.400"
                              color="white"
                              fontSize="2xs"
                            />
                            <Box minW={0}>
                              <Text fontWeight="700" fontSize="xs" color="gray.600" noOfLines={1}>
                                {previousTech.name}
                              </Text>
                              <Badge colorScheme="orange" variant="subtle" fontSize="3xs" borderRadius="full">
                                Released / Reassign Needed
                              </Badge>
                            </Box>
                          </HStack>
                        ) : (
                          <HStack spacing={1.5} color="gray.500">
                            <Icon as={FaUserClock} boxSize={3.5} color="teal.500" />
                            <VStack align="flex-start" spacing={0}>
                              <Text fontSize="xs" fontWeight="600">
                                Waiting in Pool
                              </Text>
                              <Text fontSize="3xs" color="gray.400">
                                Available to nearby techs
                              </Text>
                            </VStack>
                          </HStack>
                        )}
                      </Td>

                      {/* 6. Actions */}
                      <Td py={3.5} textAlign="right">
                        <HStack spacing={1.5} justify="flex-end">
                          {isClosed ? (
                            <Badge
                              colorScheme={
                                rawStatus === "completed"
                                  ? "purple"
                                  : rawStatus === "expired"
                                  ? "orange"
                                  : "red"
                              }
                              variant="subtle"
                              borderRadius="full"
                              px={2.5}
                              py={1}
                              fontSize="2xs"
                              fontWeight="700"
                              textTransform="capitalize"
                            >
                              {rawStatus === "completed"
                                ? "Completed"
                                : rawStatus === "expired"
                                ? "Expired"
                                : "Cancelled"}
                            </Badge>
                          ) : !isAssigned ? (
                            <Button
                              size="xs"
                              colorScheme="teal"
                              borderRadius="8px"
                              fontWeight="600"
                              onClick={() => {
                                setSelectedDiscoveryBooking(booking);
                                setIsDiscoveryOpen(true);
                              }}
                            >
                              Find Tech
                            </Button>
                          ) : (
                            <Button
                              size="xs"
                              colorScheme="orange"
                              variant="outline"
                              borderRadius="8px"
                              fontWeight="600"
                              onClick={() => {
                                setSelectedReassignBooking(booking);
                                setIsReassignOpen(true);
                              }}
                            >
                              Reassign
                            </Button>
                          )}

                          <Menu isLazy placement="bottom-end">
                            <MenuButton
                              as={IconButton}
                              size="xs"
                              variant="ghost"
                              icon={<FaEllipsisV />}
                              aria-label="More actions"
                            />
                            <MenuList fontSize="xs" shadow="lg" zIndex={20}>
                              {onOpenDrawer && (
                                <MenuItem
                                  icon={<FaEye />}
                                  onClick={() => onOpenDrawer(bId)}
                                >
                                  View Full Booking Details
                                </MenuItem>
                              )}

                              {!isClosed && (
                                <MenuItem
                                  icon={<FaTools />}
                                  onClick={() => {
                                    setSelectedDiscoveryBooking(booking);
                                    setIsDiscoveryOpen(true);
                                  }}
                                >
                                  Discover Candidate Technicians
                                </MenuItem>
                              )}

                              {isEscalated && !isClosed && (
                                <MenuItem
                                  icon={<FaBullhorn />}
                                  onClick={() => handleReopen(booking)}
                                  isDisabled={isReopening}
                                >
                                  Reopen to Pool
                                </MenuItem>
                              )}

                              {isAssigned && !isClosed && (
                                <MenuItem
                                  icon={<FaUserTimes />}
                                  onClick={() => {
                                    setSelectedReassignBooking(booking);
                                    setIsReassignOpen(true);
                                  }}
                                >
                                  Emergency Reassign (Swap)
                                </MenuItem>
                              )}

                              <MenuDivider />

                              <MenuItem
                                icon={<FaCalendarAlt />}
                                onClick={() => {
                                  setSelectedReviewBooking(booking);
                                  setIsReviewOpen(true);
                                }}
                              >
                                Review Status &amp; Notes
                              </MenuItem>
                            </MenuList>
                          </Menu>
                        </HStack>
                      </Td>
                    </Tr>
                  );
                })
              )}
            </Tbody>
          </Table>
        </Box>

        {/* Pagination */}
        {(totalDocs > 0 || displayedBookings.length > 0) && (
          <Box
            p={3}
            borderTop="1px solid"
            borderColor={isDark ? "gray.700" : "gray.200"}
          >
            <TablePagination
              page={page}
              limit={limit}
              totalDocs={totalDocs || displayedBookings.length}
              totalPages={totalPages || Math.ceil((totalDocs || displayedBookings.length) / limit) || 1}
              onPageChange={setPage}
              onLimitChange={(newLimit) => {
                setLimit(newLimit);
                setPage(1);
              }}
            />
          </Box>
        )}
      </Card>

      {/* 5. MODALS */}
      {selectedDiscoveryBooking && (
        <EligibleTechniciansDiscoveryModal
          isOpen={isDiscoveryOpen}
          onClose={() => {
            setIsDiscoveryOpen(false);
            setSelectedDiscoveryBooking(null);
          }}
          booking={selectedDiscoveryBooking}
          onAssignSuccess={() => fetchPoolData(true)}
        />
      )}

      {selectedReassignBooking && (
        <EmergencyReassignModal
          isOpen={isReassignOpen}
          onClose={() => {
            setIsReassignOpen(false);
            setSelectedReassignBooking(null);
          }}
          booking={selectedReassignBooking}
          onReassignSuccess={() => fetchPoolData(true)}
        />
      )}

      {selectedReviewBooking && (
        <PoolReviewNotesModal
          isOpen={isReviewOpen}
          onClose={() => {
            setIsReviewOpen(false);
            setSelectedReviewBooking(null);
          }}
          booking={selectedReviewBooking}
          onReviewSaved={() => fetchPoolData(true)}
        />
      )}

      <PoolConfigModal
        isOpen={isConfigOpen}
        onClose={() => setIsConfigOpen(false)}
        onConfigSaved={() => fetchPoolData(true)}
      />
    </Box>
  );
}
