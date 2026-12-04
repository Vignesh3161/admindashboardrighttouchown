// src/components/Scheduling/ScheduledJobPoolTab.js
import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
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
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverBody,
  useColorMode,
} from "@chakra-ui/react";
import {
  FaBullhorn,
  FaCalendarAlt,
  FaChartBar,
  FaCheckCircle,
  FaClock,
  FaEllipsisV,
  FaEye,
  FaSearch,
  FaTimes,
  FaTools,
  FaUserTimes,
  FaCog,
  FaArchive,
  FaBan,
} from "react-icons/fa";
import Card from "components/Card/Card.js";
import { useAppToast, ErrorState } from "components/feedback";
import { SegmentedTabs, StatusBadge } from "components/common";
import TablePagination from "components/common/TablePagination";
import RefreshButton from "components/common/RefreshButton";
import {
  getScheduledPoolBookings,
  getScheduledPoolMetrics,
  notifyScheduledPool,
  reopenScheduledPoolJob,
  releaseBookingTechnician,
  forceCompleteBooking,
} from "api/scheduling";
import { ADMIN_SCHEDULED_POOL_EVENT } from "hooks/useAdminSocket";
import { useAppSelector } from "store/hooks";
import { selectIsOwner, selectRole, selectUser } from "store/slices/authSlice";
import { hasActionPermission } from "config/accessPolicy";
import {
  formatFriendlyDateTime,
  formatFriendlyCurrency,
  formatMissedTimeLabel,
  getBookingPlainStatus,
  getBookingSlaStatus,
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
import {
  AdminCancelBookingModal,
  AdminRescheduleBookingModal,
  AdminArchiveBookingModal,
} from "./AdminBookingActionsModals";

export default function ScheduledJobPoolTab({
  onOpenDrawer,
  districts = [],
  onUrgentCountChange,
  liveBookings = [],
}) {
  const toast = useAppToast();
  const isOwner = useAppSelector(selectIsOwner);
  const authUser = useAppSelector(selectUser);
  const userRole = useAppSelector(selectRole);
  const accessSubject = authUser || { role: userRole };
  const canAssignDispatch =
    isOwner || hasActionPermission(accessSubject, "scheduling", "assign_dispatch");
  const canModifyBookings =
    isOwner || hasActionPermission(accessSubject, "scheduling", "modify_bookings");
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
  const [poolMetrics, setPoolMetrics] = useState(null);
  const [notifyingId, setNotifyingId] = useState(null);
  const [releasingId, setReleasingId] = useState(null);
  const [completingId, setCompletingId] = useState(null);
  const [cancelBooking, setCancelBooking] = useState(null);
  const [rescheduleBooking, setRescheduleBooking] = useState(null);
  const [archiveBooking, setArchiveBooking] = useState(null);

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

        const [{ data: responseBody, error: requestError }, metricsRes] =
          await Promise.all([
            getScheduledPoolBookings(params),
            getScheduledPoolMetrics().catch(() => ({ data: null })),
          ]);
        if (requestError) throw new Error(requestError);

        if (metricsRes?.data) {
          setPoolMetrics(unwrapSchedulingPayload(metricsRes.data));
        }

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
          const activeStatuses = ["pending", "broadcasted", "open", "accepted", "on_the_way", "reached", "in_progress", "started"];
          const preStartStatuses = ["pending", "broadcasted", "open", "accepted"];
          const inReview = scheduledLiveBookings.filter(
            (b) =>
              activeStatuses.includes(String(b.status).toLowerCase()) &&
              b?.scheduledPool?.adminReviewStatus === "open"
          ).length;
          const assigned = scheduledLiveBookings.filter(
            (b) =>
              ["accepted", "on_the_way", "reached", "in_progress", "started"].includes(
                String(b.status).toLowerCase()
              ) && Boolean(getBookingTechnicianInfo(b)?.isCurrent || b.technicianId)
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
              preStartStatuses.includes(String(b.status).toLowerCase())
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
            (b) =>
              !["completed", "cancelled", "canceled", "expired"].includes(
                String(b.status || "").toLowerCase()
              ) && b?.scheduledPool?.adminReviewStatus === "open"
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

  const handleNotifyPoolTechs = async (booking) => {
    const bookingId = booking?._id || booking?.id;
    if (!bookingId) return;
    try {
      setNotifyingId(bookingId);
      const { data, error } = await notifyScheduledPool(bookingId);
      if (error) throw new Error(error);
      const res = unwrapSchedulingPayload(data);
      const count = res?.notifiedCount ?? 0;
      toast({
        title: count > 0 ? `Notified ${count} Technician${count === 1 ? "" : "s"}` : "No Eligible Techs Found",
        description:
          count > 0
            ? "Sent a job reminder ping to eligible technicians in this district."
            : "Try Discover Candidate Technicians to inspect disqualification reasons.",
        status: count > 0 ? "success" : "info",
        duration: 3500,
        isClosable: true,
      });
    } catch (err) {
      toast.error(err, { title: "Notify Failed" });
    } finally {
      setNotifyingId(null);
    }
  };

  const handleReleaseTechnician = async (booking) => {
    const bookingId = booking?._id || booking?.id;
    if (!bookingId) return;
    try {
      setReleasingId(bookingId);
      const { error } = await releaseBookingTechnician(bookingId, {
        reason: "Admin released stuck technician to pool",
      });
      if (error) throw new Error(error);
      toast({
        title: "Technician released & reopened",
        description: "The previous technician was removed without penalty and the slot is open.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      fetchPoolData(true);
    } catch (err) {
      toast.error(err, { title: "Release failed" });
    } finally {
      setReleasingId(null);
    }
  };

  const handleForceComplete = async (booking) => {
    const bookingId = booking?._id || booking?.id;
    if (!bookingId) return;
    try {
      setCompletingId(bookingId);
      const { error } = await forceCompleteBooking(bookingId, {
        reason: "Completed by admin from scheduling pool",
      });
      if (error) throw new Error(error);
      toast({
        title: "Booking marked completed",
        description: "Status updated to completed and technician slot released.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      fetchPoolData(true);
    } catch (err) {
      toast.error(err, { title: "Completion failed" });
    } finally {
      setCompletingId(null);
    }
  };

  const getAppointmentCountdown = (scheduledAt, rawStatus) => {
    const s = String(rawStatus || "").toLowerCase();
    // Overdue / countdown only applies before the technician starts and while booking is active
    if (
      [
        "on_the_way",
        "reached",
        "arrived",
        "in_progress",
        "started",
        "work_started",
        "completed",
        "cancelled",
        "canceled",
        "expired",
      ].includes(s)
    ) {
      return null;
    }
    return formatMissedTimeLabel(scheduledAt);
  };

  // Fallback filtering if backend returns empty or during initial load
  const displayedBookings = useMemo(() => {
    if (bookings && bookings.length > 0) return bookings;
    if (scheduledLiveBookings.length === 0) return [];

    return scheduledLiveBookings.filter((b) => {
      const status = String(b.status || "").toLowerCase();
      const tech = getBookingTechnicianInfo(b);
      const isAssigned = Boolean(tech?.isCurrent || b.technicianId);
      const isClosed = ["completed", "cancelled", "canceled", "expired"].includes(status);
      const isEscalated = !isClosed && b?.scheduledPool?.adminReviewStatus === "open";
      const now = Date.now();
      const apptTime = new Date(b.scheduledAt || b.bookingDate || 0).getTime();
      const isOverdue =
        apptTime > 0 &&
        apptTime < now &&
        ["pending", "broadcasted", "open", "accepted"].includes(status);

      if (statusFilter === "in_review" && !isEscalated) return false;
      if (
        statusFilter === "unassigned" &&
        (isAssigned || !["pending", "broadcasted", "open"].includes(status))
      )
        return false;
      if (statusFilter === "assigned" && (!isAssigned || isClosed)) return false;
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

    const hasPoolFilters =
    statusFilter !== "all" || districtFilter !== "ALL" || Boolean(search.trim());
  const resetPoolFilters = () => {
    setStatusFilter("all");
    setDistrictFilter("ALL");
    setSearch("");
    setPage(1);
  };

  return (
    <Box>
      {/* Compact escalation strip (shown only when urgent bookings need attention) */}
      {counts.in_review > 0 && statusFilter !== "in_review" && (
        <Alert
          status="error"
          borderRadius="10px"
          mb={3}
          py={2}
          px={3}
          border="1px solid"
          borderColor="red.200"
        >
          <AlertIcon boxSize={4} />
          <Text flex="1" fontSize="xs" fontWeight="700">
            {counts.in_review} scheduled {counts.in_review === 1 ? "booking needs" : "bookings need"} urgent attention
          </Text>
          <Button
            size="xs"
            colorScheme="red"
            borderRadius="8px"
            onClick={() => {
              setStatusFilter("in_review");
              setPage(1);
            }}
          >
            Review
          </Button>
        </Alert>
      )}

      {/* Segmented Status Tabs & Compact Toolbar */}
      <Flex
        direction={{ base: "column", xl: "row" }}
        justify="space-between"
        align={{ base: "stretch", xl: "center" }}
        flexWrap={{ base: "wrap", xl: "nowrap" }}
        gap={2.5}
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
            { id: "all", label: "All", count: counts.all || totalDocs || displayedBookings.length },
            { id: "unassigned", label: "Waiting for tech", count: counts.unassigned },
            { id: "assigned", label: "Confirmed", count: counts.assigned },
            { id: "overdue", label: "Missed start", count: counts.overdue },
            { id: "in_review", label: "Needs attention", count: counts.in_review },
            { id: "history", label: "History" },
          ]}
        />

        <HStack spacing={2} flexWrap={{ base: "wrap", xl: "nowrap" }} justify={{ base: "flex-start", xl: "flex-end" }}>
          <InputGroup size="sm" maxW={{ base: "100%", sm: "185px" }}>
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
              {search ? (
                <IconButton
                  size="xs"
                  variant="ghost"
                  icon={<FaTimes size={10} />}
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  aria-label="Clear search"
                />
              ) : (
                <Icon as={FaSearch} color="gray.400" boxSize={3} />
              )}
            </InputRightElement>
          </InputGroup>

          <Select
            size="sm"
            maxW="150px"
            borderRadius="8px"
            value={districtFilter}
            onChange={(e) => {
              setDistrictFilter(e.target.value);
              setPage(1);
            }}
            bg={isDark ? "gray.800" : "white"}
            fontSize="xs"
            aria-label="Filter scheduled pool by district"
          >
            <option value="ALL">All Districts ({districts.length})</option>
            {districts.map((d) => (
              <option key={d._id || d.id} value={d._id || d.id}>
                {d.name || d.districtName}
              </option>
            ))}
          </Select>

          {hasPoolFilters && (
            <Button
              size="sm"
              variant="ghost"
              colorScheme="red"
              fontSize="xs"
              leftIcon={<FaTimes size={10} />}
              onClick={resetPoolFilters}
            >
              Clear
            </Button>
          )}

          <RefreshButton
            onClick={() => fetchPoolData()}
            isLoading={loading || refreshing}
            size="sm"
            iconOnly
            aria-label="Refresh scheduled bookings"
          />

          {poolMetrics && (
            <Popover placement="bottom-end" isLazy>
              <PopoverTrigger>
                <IconButton
                  size="sm"
                  variant="outline"
                  borderRadius="8px"
                  icon={<FaChartBar />}
                  aria-label="View pool metrics"
                />
              </PopoverTrigger>
              <PopoverContent w="260px" borderRadius="12px" shadow="lg">
                <PopoverBody fontSize="xs" p={3}>
                  <VStack align="stretch" spacing={2}>
                    <Flex justify="space-between">
                      <Text color="gray.500" fontWeight="600">Avg Wait</Text>
                      <Badge colorScheme={(poolMetrics.unclaimedPoolAge?.maxMinutes || 0) > 60 ? "orange" : "teal"}>
                        {poolMetrics.unclaimedPoolAge?.avgMinutes ?? 0}m avg · {poolMetrics.unclaimedPoolAge?.maxMinutes ?? 0}m max
                      </Badge>
                    </Flex>
                    <Flex justify="space-between">
                      <Text color="gray.500" fontWeight="600">Assign Speed (30d)</Text>
                      <Badge colorScheme="purple">
                        {poolMetrics.timeToAssign?.avgMinutes ?? 0}m ({poolMetrics.timeToAssign?.sampleSize ?? 0})
                      </Badge>
                    </Flex>
                    {Array.isArray(poolMetrics.topReleaseTechnicians) && poolMetrics.topReleaseTechnicians.length > 0 && (
                      <Flex justify="space-between">
                        <Text color="gray.500" fontWeight="600">Most Dropped</Text>
                        <Badge colorScheme="red" variant="subtle">
                          {poolMetrics.topReleaseTechnicians[0].name} ({poolMetrics.topReleaseTechnicians[0].releaseCount}x)
                        </Badge>
                      </Flex>
                    )}
                  </VStack>
                </PopoverBody>
              </PopoverContent>
            </Popover>
          )}

          <Tooltip
            label={
              isOwner
                ? "Scheduled pool timing & auto-escalation rules"
                : "View scheduled pool timing rules (Owner edits)"
            }
            hasArrow
          >
            <IconButton
              size="sm"
              variant="outline"
              borderRadius="8px"
              icon={<FaCog />}
              onClick={() => setIsConfigOpen(true)}
              aria-label="Pool Rules"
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
                <Th fontSize="2xs" py={3.5} color="gray.500" minW="210px">Booking &amp; Customer</Th>
                <Th fontSize="2xs" py={3.5} color="gray.500" minW="190px">Service &amp; Amount</Th>
                <Th fontSize="2xs" py={3.5} color="gray.500" minW="180px">Scheduled Slot</Th>
                <Th fontSize="2xs" py={3.5} color="gray.500" minW="220px">Status &amp; Next Step</Th>
                <Th fontSize="2xs" py={3.5} color="gray.500" minW="180px">Technician</Th>
                <Th
                  fontSize="2xs"
                  py={3.5}
                  color="gray.500"
                  textAlign="right"
                  position="sticky"
                  right={0}
                  bg={isDark ? "gray.800" : "gray.50"}
                  boxShadow="-4px 0 8px -4px rgba(0,0,0,0.08)"
                  zIndex={2}
                >
                  Actions
                </Th>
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
                    <VStack spacing={2.5}>
                      <Box
                        p={3.5}
                        borderRadius="full"
                        bg={isDark ? "gray.800" : "gray.50"}
                        color={hasPoolFilters ? "gray.400" : "teal.500"}
                      >
                        <Icon as={hasPoolFilters ? FaSearch : FaCheckCircle} boxSize={7} />
                      </Box>
                      <Text fontSize="sm" fontWeight="700" color={isDark ? "gray.200" : "gray.700"}>
                        {hasPoolFilters
                          ? "No scheduled bookings match these filters"
                          : "No scheduled bookings in this view"}
                      </Text>
                      <Text fontSize="xs" color="gray.500" maxW="360px">
                        {hasPoolFilters
                          ? "Try clearing your search or status filter to see all scheduled appointments."
                          : "New scheduled customer bookings will appear here automatically."}
                      </Text>
                      {hasPoolFilters && (
                        <Button size="xs" variant="outline" onClick={resetPoolFilters}>
                          Show all scheduled bookings
                        </Button>
                      )}
                    </VStack>
                  </Td>
                </Tr>
              ) : (
                displayedBookings.map((booking) => {
                  const bId = booking._id || booking.id || "";
                  const shortId = bId ? bId.slice(-6).toUpperCase() : "—";
                  const pool = booking.scheduledPool || {};
                  const isReopening = reopeningId === bId;

                  const customerName = getBookingCustomerName(booking);
                  const customerPhone = getBookingCustomerPhone(booking);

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
                    booking.scheduledAt || slotDateSource,
                    booking.status
                  );

                  // Lifecycle & plain-language status
                  const rawStatus = String(booking?.status || "").toLowerCase();
                  const isClosed = ["cancelled", "canceled", "completed", "expired"].includes(rawStatus);
                  const paymentStatusLower = String(
                    booking?.paymentStatus || booking?.refundStatus || ""
                  ).toLowerCase();
                  const canReactivateClosed =
                    isClosed &&
                    ["cancelled", "canceled", "expired"].includes(rawStatus) &&
                    !["refunded", "refund_initiated", "partial_refund"].includes(paymentStatusLower);
                  const slaState = getBookingSlaStatus(booking);
                  const isEscalated = !isClosed && pool.adminReviewStatus === "open";
                  const isAttentionRow = isEscalated || slaState?.severity === "critical";
                  const plainStatus = getBookingPlainStatus(booking);
                  const techInfo = getBookingTechnicianInfo(booking);
                  const currentTech = techInfo?.isCurrent ? techInfo : null;
                  const previousTech =
                    techInfo && !techInfo.isCurrent ? techInfo : null;
                  const isAssigned = Boolean(currentTech);
                  const releaseReason =
                    pool.adminEscalationReason ||
                    techInfo?.latestAssignment?.releaseReason ||
                    booking.cancelReason;

                  const rowBg = isAttentionRow
                    ? isDark
                      ? "rgb(55, 25, 25)"
                      : "#FFF5F5"
                    : isDark
                    ? "gray.800"
                    : "white";
                  const rowHoverBg = isAttentionRow
                    ? isDark
                      ? "rgb(72, 30, 30)"
                      : "#FED7D7"
                    : isDark
                    ? "gray.750"
                    : "#F7FAFC";

                  return (
                    <Tr
                      key={bId}
                      bg={rowBg}
                      _hover={{ bg: rowHoverBg }}
                      cursor={onOpenDrawer ? "pointer" : "default"}
                      onClick={() => onOpenDrawer && bId && onOpenDrawer(bId)}
                      transition="background 0.15s ease"
                    >
                      {/* 1. Booking / Customer */}
                      <Td py={3}>
                        <VStack align="flex-start" spacing={0.5} minW={0}>
                          <HStack spacing={1.5}>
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
                            <Text fontWeight="700" fontSize="xs" noOfLines={1}>
                              {customerName}
                            </Text>
                          </HStack>
                          {customerPhone && (
                            <Text fontSize="2xs" color="gray.500" fontFamily="mono">
                              {customerPhone}
                            </Text>
                          )}
                        </VStack>
                      </Td>

                      {/* 2. Service & Pricing */}
                      <Td py={3}>
                        <VStack align="flex-start" spacing={0.5}>
                          <Text fontWeight="700" fontSize="xs" noOfLines={1} maxW="200px">
                            {serviceName}
                          </Text>
                          <HStack spacing={1.5}>
                            <Text fontSize="xs" color="teal.600" fontWeight="800">
                              {formatFriendlyCurrency(amount)}
                            </Text>
                            {districtName && (
                              <Text fontSize="2xs" color="gray.500" noOfLines={1}>
                                · {districtName}
                              </Text>
                            )}
                          </HStack>
                        </VStack>
                      </Td>

                      {/* 3. Scheduled Slot Window */}
                      <Td py={3}>
                        <VStack align="flex-start" spacing={0.5}>
                          <Text fontWeight="700" fontSize="xs">
                            {slotDateSource ? formatFriendlyDateTime(slotDateSource) : "—"}
                          </Text>
                          <HStack spacing={1.5} flexWrap="wrap">
                            {slotTimeLabel ? (
                              <Text fontSize="2xs" color="purple.600" fontWeight="600">
                                {slotTimeLabel}
                              </Text>
                            ) : (
                              <Text fontSize="2xs" color="gray.400">
                                Unscheduled slot
                              </Text>
                            )}
                            {countdown && (countdown.isOverdue || countdown.isUrgent) && (
                              <Badge
                                colorScheme={countdown.isOverdue ? "red" : "orange"}
                                variant="subtle"
                                fontSize="3xs"
                                px={1.5}
                                borderRadius="full"
                              >
                                {countdown.label}
                              </Badge>
                            )}
                          </HStack>
                        </VStack>
                      </Td>

                      {/* 4. Crisp Status Pill & SLA Warning */}
                      <Td py={3}>
                        <Tooltip
                          label={[
                            slaState?.detail || slaState?.hint,
                            plainStatus.nextStep,
                            releaseReason && !isClosed ? getAssignmentReleaseLabel(releaseReason) : null,
                            pool.reviewNote ? `Note: ${pool.reviewNote}` : null,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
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

                      {/* 5. Technician */}
                      <Td py={3}>
                        {currentTech ? (
                          <Text fontWeight="700" fontSize="xs" noOfLines={1}>
                            {currentTech.name}
                          </Text>
                        ) : previousTech ? (
                          <VStack align="flex-start" spacing={0}>
                            <Text fontWeight="700" fontSize="xs" color="gray.600" noOfLines={1}>
                              {previousTech.name}
                            </Text>
                            <Text fontSize="2xs" color="orange.600" fontWeight="600">
                              {isClosed ? "Previously assigned" : "Dropped out"}
                            </Text>
                          </VStack>
                        ) : (
                          <Text fontSize="xs" color="gray.500" fontWeight="600">
                            {rawStatus === "expired"
                              ? "Expired"
                              : rawStatus === "cancelled" || rawStatus === "canceled"
                              ? "Cancelled"
                              : rawStatus === "completed"
                              ? "—"
                              : "Unassigned"}
                          </Text>
                        )}
                      </Td>

                      {/* 6. Pinned Actions */}
                      <Td
                        py={3.5}
                        textAlign="right"
                        position="sticky"
                        right={0}
                        bg={rowBg}
                        boxShadow="-4px 0 8px -4px rgba(0,0,0,0.08)"
                        zIndex={1}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <HStack spacing={1.5} justify="flex-end">
                          {isClosed ? (
                            canReactivateClosed && canAssignDispatch ? (
                              <Button
                                size="xs"
                                colorScheme="teal"
                                variant="outline"
                                borderRadius="8px"
                                fontWeight="600"
                                onClick={() => {
                                  setSelectedDiscoveryBooking(booking);
                                  setIsDiscoveryOpen(true);
                                }}
                              >
                                Assign
                              </Button>
                            ) : onOpenDrawer ? (
                              <Button
                                size="xs"
                                variant="outline"
                                borderRadius="8px"
                                onClick={() => onOpenDrawer(bId)}
                              >
                                Details
                              </Button>
                            ) : null
                          ) : !isAssigned && canAssignDispatch ? (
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
                              Assign
                            </Button>
                          ) : isAssigned && canAssignDispatch ? (
                            <Button
                              size="xs"
                              colorScheme={slaState ? "red" : "orange"}
                              variant={slaState ? "solid" : "outline"}
                              borderRadius="8px"
                              fontWeight="600"
                              onClick={() => {
                                setSelectedReassignBooking(booking);
                                setIsReassignOpen(true);
                              }}
                            >
                              Reassign
                            </Button>
                          ) : onOpenDrawer ? (
                            <Button
                              size="xs"
                              variant="outline"
                              borderRadius="8px"
                              onClick={() => onOpenDrawer(bId)}
                            >
                              Details
                            </Button>
                          ) : null}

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
                                  View details
                                </MenuItem>
                              )}

                              {canAssignDispatch && (!isClosed || canReactivateClosed) && (
                                <MenuItem
                                  icon={<FaTools />}
                                  onClick={() => {
                                    setSelectedDiscoveryBooking(booking);
                                    setIsDiscoveryOpen(true);
                                  }}
                                >
                                  {canReactivateClosed
                                    ? "Reactivate & assign technician"
                                    : "Find & assign technician"}
                                </MenuItem>
                              )}

                              {canAssignDispatch && isEscalated && !isClosed && (
                                <MenuItem
                                  icon={<FaBullhorn />}
                                  onClick={() => handleReopen(booking)}
                                  isDisabled={isReopening}
                                >
                                  Send to technicians again
                                </MenuItem>
                              )}

                              {canAssignDispatch && isAssigned && !isClosed && (
                                <>
                                  <MenuItem
                                    icon={<FaUserTimes />}
                                    onClick={() => {
                                      setSelectedReassignBooking(booking);
                                      setIsReassignOpen(true);
                                    }}
                                  >
                                    Reassign technician
                                  </MenuItem>
                                  <MenuItem
                                    icon={<FaBullhorn />}
                                    color="orange.500"
                                    isDisabled={releasingId === bId}
                                    onClick={() => handleReleaseTechnician(booking)}
                                  >
                                    Release tech &amp; reopen pool
                                  </MenuItem>
                                </>
                              )}

                              {canModifyBookings &&
                                !isClosed &&
                                ["in_progress", "started", "reached"].includes(rawStatus) && (
                                  <MenuItem
                                    icon={<FaCheckCircle />}
                                    color="green.600"
                                    isDisabled={completingId === bId}
                                    onClick={() => handleForceComplete(booking)}
                                  >
                                    Mark completed
                                  </MenuItem>
                                )}

                              {canAssignDispatch && !isAssigned && !isClosed && (
                                <MenuItem
                                  icon={<FaBullhorn />}
                                  isDisabled={notifyingId === bId}
                                  onClick={() => handleNotifyPoolTechs(booking)}
                                >
                                  Send reminder ping to technicians
                                </MenuItem>
                              )}

                              {canModifyBookings && (
                                <>
                                  <MenuDivider />

                                  <MenuItem
                                    icon={<FaCalendarAlt />}
                                    onClick={() => {
                                      setSelectedReviewBooking(booking);
                                      setIsReviewOpen(true);
                                    }}
                                  >
                                    Add follow-up note
                                  </MenuItem>

                                  {!isClosed && !["on_the_way", "reached", "in_progress"].includes(rawStatus) && (
                                    <MenuItem
                                      icon={<FaClock />}
                                      onClick={() => setRescheduleBooking(booking)}
                                    >
                                      Change date or time
                                    </MenuItem>
                                  )}

                                  {!isClosed && (
                                    <MenuItem
                                      icon={<FaBan />}
                                      color="red.500"
                                      onClick={() => setCancelBooking(booking)}
                                    >
                                      Cancel booking
                                    </MenuItem>
                                  )}

                                  {isClosed && !booking?.isArchived && (
                                    <MenuItem
                                      icon={<FaArchive />}
                                      color="purple.500"
                                      onClick={() => setArchiveBooking(booking)}
                                    >
                                      Archive booking
                                    </MenuItem>
                                  )}
                                </>
                              )}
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

        {/* Responsive Mobile Card View */}
        {!loading && !(loadError && displayedBookings.length === 0) && displayedBookings.length > 0 && (
          <VStack display={{ base: "flex", md: "none" }} spacing={3} p={3} align="stretch">
            {displayedBookings.map((booking) => {
              const bId = booking._id || booking.id || "";
              const shortId = bId ? bId.slice(-6).toUpperCase() : "—";
              const rawStatus = String(booking?.status || "").toLowerCase();
              const isClosed = ["cancelled", "canceled", "completed", "expired"].includes(rawStatus);
              const slaState = getBookingSlaStatus(booking);
              const plainStatus = getBookingPlainStatus(booking);
              const techInfo = getBookingTechnicianInfo(booking);
              const currentTech = techInfo?.isCurrent ? techInfo : null;
              const isAssigned = Boolean(currentTech);
              const customerName = getBookingCustomerName(booking);
              const scheduleInfo = getBookingScheduleInfo(booking);
              const slotDateSource = scheduleInfo.date || booking.scheduledAt;

              return (
                <Box
                  key={`mobile-${bId}`}
                  p={3.5}
                  borderRadius="10px"
                  border="1px solid"
                  borderColor={isDark ? "gray.700" : "gray.200"}
                  bg={isDark ? "gray.800" : "white"}
                  cursor={onOpenDrawer ? "pointer" : "default"}
                  onClick={() => onOpenDrawer && bId && onOpenDrawer(bId)}
                >
                  <Flex justify="space-between" align="flex-start" gap={2} mb={2}>
                    <VStack align="flex-start" spacing={0.5} minW={0}>
                      <HStack spacing={1.5}>
                        <Badge colorScheme="purple" variant="subtle" fontSize="2xs" fontFamily="mono">
                          #{shortId}
                        </Badge>
                        <Text fontWeight="700" fontSize="sm">
                          {customerName}
                        </Text>
                      </HStack>
                      <Text fontSize="xs" color="gray.500" noOfLines={1}>
                        {booking.serviceId?.serviceName || booking.serviceName || "Service"} •{" "}
                        {formatFriendlyCurrency(getBookingAmount(booking))}
                      </Text>
                    </VStack>
                    <HStack spacing={1.5} flexWrap="wrap" justify="flex-end">
                      <StatusBadge
                        colorScheme={plainStatus.colorScheme}
                        label={plainStatus.label}
                        variant="subtle"
                        showDot
                      />
                      {slaState && (
                        <Badge colorScheme={slaState.colorScheme} variant="solid" fontSize="3xs" borderRadius="full">
                          {slaState.label}
                        </Badge>
                      )}
                    </HStack>
                  </Flex>

                  <Text fontSize="2xs" color="gray.600" mb={2}>
                    {plainStatus.nextStep}
                  </Text>

                  <Flex
                    justify="space-between"
                    align="center"
                    pt={2}
                    borderTop="1px solid"
                    borderColor={isDark ? "gray.700" : "gray.100"}
                    gap={2}
                    flexWrap="wrap"
                  >
                    <HStack spacing={1.5}>
                      <Icon as={FaCalendarAlt} color="teal.500" boxSize={3} />
                      <Text fontSize="xs" fontWeight="600">
                        {slotDateSource ? formatFriendlyDateTime(slotDateSource) : "No date"}
                      </Text>
                    </HStack>
                    <HStack spacing={1.5} onClick={(e) => e.stopPropagation()}>
                      {onOpenDrawer && (
                        <Button size="xs" variant="outline" onClick={() => onOpenDrawer(bId)}>
                          Details
                        </Button>
                      )}
                      {canAssignDispatch && !isClosed && !isAssigned && (
                        <Button
                          size="xs"
                          colorScheme="teal"
                          onClick={() => {
                            setSelectedDiscoveryBooking(booking);
                            setIsDiscoveryOpen(true);
                          }}
                        >
                          Assign
                        </Button>
                      )}
                      {canAssignDispatch && !isClosed && isAssigned && (
                        <Button
                          size="xs"
                          colorScheme={slaState ? "red" : "orange"}
                          variant={slaState ? "solid" : "outline"}
                          onClick={() => {
                            setSelectedReassignBooking(booking);
                            setIsReassignOpen(true);
                          }}
                        >
                          Reassign
                        </Button>
                      )}
                    </HStack>
                  </Flex>
                </Box>
              );
            })}
          </VStack>
        )}

        {/* Pagination */}
        {(totalDocs > 0 || displayedBookings.length > 0) && (
          <TablePagination
            page={page}
            rowsPerPage={limit}
            totalRows={totalDocs || displayedBookings.length}
            indexOfFirst={(page - 1) * limit}
            indexOfLast={Math.min(page * limit, totalDocs || displayedBookings.length)}
            totalPages={totalPages || Math.ceil((totalDocs || displayedBookings.length) / limit) || 1}
            onPageChange={setPage}
            onRowsPerPageChange={(newLimit) => {
              setLimit(newLimit);
              setPage(1);
            }}
            label="pooled bookings"
          />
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

      <AdminCancelBookingModal
        isOpen={Boolean(cancelBooking)}
        onClose={() => setCancelBooking(null)}
        booking={cancelBooking}
        onSuccess={() => fetchPoolData(true)}
      />

      <AdminRescheduleBookingModal
        isOpen={Boolean(rescheduleBooking)}
        onClose={() => setRescheduleBooking(null)}
        booking={rescheduleBooking}
        onSuccess={() => fetchPoolData(true)}
      />

      <AdminArchiveBookingModal
        isOpen={Boolean(archiveBooking)}
        onClose={() => setArchiveBooking(null)}
        booking={archiveBooking}
        onSuccess={() => fetchPoolData(true)}
      />
    </Box>
  );
}
