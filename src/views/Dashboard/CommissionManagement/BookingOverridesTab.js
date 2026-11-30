import React, { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Select,
  SimpleGrid,
  Text,
  Tooltip,
  VStack,
} from "@chakra-ui/react";
import {
  DataTable,
  FilterBar,
  KpiCard,
  RefreshButton,
  StatusBadge,
} from "components/common";
import { useAppToast } from "components/feedback";
import ErrorState from "components/feedback/ErrorState";
import {
  MdAttachMoney,
  MdBlock,
  MdCheckCircle,
  MdEdit,
} from "react-icons/md";
import { overrideBookingCommission } from "api/commission";
import useBookings from "./useBookings";
import OverrideDrawer from "./OverrideDrawer";
import {
  buildOverridePayload,
  canOverrideBooking,
  formatCurrency,
  formatDate,
  formatPercent,
  normalizeBooking,
  shortId,
} from "./normalizers";

const SORT_OPTIONS = [
  { value: "date_desc", label: "Newest first" },
  { value: "date_asc", label: "Oldest first" },
  { value: "amount_desc", label: "Amount (high–low)" },
  { value: "amount_asc", label: "Amount (low–high)" },
  { value: "commission_desc", label: "Commission (high–low)" },
];

const paymentColor = (status) => {
  const value = String(status || "").toLowerCase();
  if (value === "paid") return "green";
  if (value === "failed") return "red";
  if (value === "refunded") return "purple";
  return "orange";
};

const settlementColor = (status) => {
  const value = String(status || "").toLowerCase();
  if (value === "settled") return "green";
  if (value === "eligible") return "teal";
  if (value === "processing") return "blue";
  return "gray";
};

export default function BookingOverridesTab({
  rateByServiceId,
  platformFallbackPercentage = 0,
  maxAllowedPercentage = 60,
}) {
  const toast = useAppToast();
  const {
    bookings,
    isLoading,
    isLoadingMore,
    error,
    hasMore,
    lastUpdated,
    reload,
    loadMore,
  } = useBookings();

  const [search, setSearch] = useState("");
  const [overrideFilter, setOverrideFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date_desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [selectedBooking, setSelectedBooking] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const normalized = useMemo(
    () =>
      bookings.map((booking) =>
        normalizeBooking(booking, rateByServiceId)
      ),
    [bookings, rateByServiceId]
  );

  useEffect(() => {
    setPage(1);
  }, [search, overrideFilter, paymentFilter, pageSize]);

  const stats = useMemo(() => {
    const overridden = normalized.filter(
      (booking) => booking.commissionOverridden
    ).length;
    const locked = normalized.filter(
      (booking) => !canOverrideBooking(booking).allowed
    ).length;
    const rates = normalized
      .map((booking) => Number(booking.commissionPercentage))
      .filter((value) => Number.isFinite(value));
    const average = rates.length
      ? rates.reduce((sum, value) => sum + value, 0) / rates.length
      : 0;

    return {
      loaded: normalized.length,
      overridden,
      locked,
      average: Math.round(average * 100) / 100,
    };
  }, [normalized]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return normalized.filter((booking) => {
      if (query) {
        const haystack = `${booking.bookingRef} ${booking.customerName} ${booking.customerMobile} ${booking.serviceName}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (overrideFilter === "overridden" && !booking.commissionOverridden) {
        return false;
      }
      if (overrideFilter === "standard" && booking.commissionOverridden) {
        return false;
      }
      if (
        paymentFilter !== "all" &&
        String(booking.paymentStatus).toLowerCase() !== paymentFilter
      ) {
        return false;
      }
      return true;
    });
  }, [normalized, search, overrideFilter, paymentFilter]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    switch (sortBy) {
      case "date_asc":
        return list.sort(
          (a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0)
        );
      case "amount_desc":
        return list.sort((a, b) => b.totalAmount - a.totalAmount);
      case "amount_asc":
        return list.sort((a, b) => a.totalAmount - b.totalAmount);
      case "commission_desc":
        return list.sort(
          (a, b) => b.commissionPercentage - a.commissionPercentage
        );
      case "date_desc":
      default:
        return list.sort(
          (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        );
    }
  }, [filtered, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [safePage, pageSize, sorted]);

  const activeFiltersCount = [
    search.trim() ? 1 : 0,
    overrideFilter !== "all" ? 1 : 0,
    paymentFilter !== "all" ? 1 : 0,
  ].reduce((sum, value) => sum + value, 0);

  const clearFilters = () => {
    setSearch("");
    setOverrideFilter("all");
    setPaymentFilter("all");
  };

  const openOverride = (booking) => {
    setSubmitError(null);
    setSelectedBooking(booking);
  };

  const closeOverride = () => {
    if (isSubmitting) return;
    setSelectedBooking(null);
    setSubmitError(null);
  };

  const handleSubmitOverride = async ({ percentage, reason }) => {
    if (!selectedBooking?.id) return;
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const { error: apiError } = await overrideBookingCommission(
        selectedBooking.id,
        buildOverridePayload(percentage, reason)
      );
      if (apiError) throw new Error(apiError);

      toast({
        title: "Commission override applied",
        description: `Booking #${shortId(
          selectedBooking.bookingRef,
          8
        )} now uses ${percentage}% commission.`,
        status: "success",
        duration: 3500,
        isClosable: true,
      });

      setSelectedBooking(null);
      reload();
    } catch (overrideError) {
      setSubmitError(overrideError);
      toast.error(overrideError, {
        title: "Could not apply override",
        description:
          "The booking may already be paid, settled, or linked to a pending payout.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns = [
    {
      key: "bookingRef",
      label: "Booking",
      minWidth: "160px",
      cell: (row) => (
        <Box minW="0">
          <Text fontSize="sm" fontWeight="700" color="gray.800">
            #{shortId(row.bookingRef, 8)}
          </Text>
          <Text fontSize="xs" color="gray.500">
            {formatDate(row.createdAt)}
          </Text>
        </Box>
      ),
    },
    {
      key: "customerName",
      label: "Customer",
      minWidth: "170px",
      cell: (row) => (
        <Box minW="0">
          <Text fontSize="sm" fontWeight="600" noOfLines={1}>
            {row.customerName}
          </Text>
          <Text fontSize="xs" color="gray.500" noOfLines={1}>
            {row.customerMobile || "—"}
          </Text>
        </Box>
      ),
    },
    {
      key: "serviceName",
      label: "Service",
      minWidth: "160px",
      cell: (row) => (
        <Text fontSize="xs" color="gray.600" noOfLines={2}>
          {row.serviceName}
        </Text>
      ),
    },
    {
      key: "totalAmount",
      label: "Amount",
      align: "right",
      cell: (row) => (
        <VStack align="flex-end" spacing={0.5}>
          <Text fontSize="sm" fontWeight="700">
            {formatCurrency(row.totalAmount)}
          </Text>
          <Text fontSize="10px" color="gray.500">
            Base {formatCurrency(row.baseAmount)}
          </Text>
        </VStack>
      ),
    },
    {
      key: "commissionPercentage",
      label: "Commission",
      align: "right",
      cell: (row) => (
        <VStack align="flex-end" spacing={0.5}>
          <HStack spacing={1}>
            <Badge
              colorScheme={row.commissionOverridden ? "purple" : "teal"}
              fontSize="10px"
              borderRadius="full"
            >
              {formatPercent(row.commissionPercentage)}
            </Badge>
            {row.commissionOverridden ? (
              <Badge colorScheme="purple" variant="outline" fontSize="9px">
                Override
              </Badge>
            ) : null}
          </HStack>
          <Text fontSize="10px" color="gray.500">
            {formatCurrency(row.commissionAmount)}
          </Text>
        </VStack>
      ),
    },
    {
      key: "paymentStatus",
      label: "Payment",
      cell: (row) => (
        <StatusBadge
          colorScheme={paymentColor(row.paymentStatus)}
          label={String(row.paymentStatus)}
        />
      ),
    },
    {
      key: "settlementStatus",
      label: "Settlement",
      cell: (row) => (
        <StatusBadge
          colorScheme={settlementColor(row.settlementStatus)}
          label={String(row.settlementStatus)}
        />
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      sortable: false,
      cell: (row) => {
        const permission = canOverrideBooking(row);
        return (
          <Tooltip
            label={
              permission.allowed
                ? "Change the commission for this booking"
                : permission.reason
            }
            hasArrow
          >
            <Box as="span" display="inline-block">
              <Button
                size="xs"
                variant="outline"
                colorScheme="purple"
                leftIcon={<MdEdit />}
                isDisabled={!permission.allowed}
                onClick={() => openOverride(row)}
              >
                Override
              </Button>
            </Box>
          </Tooltip>
        );
      },
    },
  ];

  return (
    <VStack align="stretch" spacing={4}>
      <Flex
        justify="space-between"
        align={{ base: "flex-start", md: "center" }}
        gap={3}
        wrap="wrap"
      >
        <Box>
          <Text fontSize="md" fontWeight="800" color="gray.800">
            Booking-level overrides
          </Text>
          <Text fontSize="xs" color="gray.500">
            Adjust the commission for a specific booking before payment. Paid or
            settled bookings cannot be changed.
          </Text>
        </Box>
        <RefreshButton
          onClick={reload}
          isLoading={isLoading}
          aria-label="Refresh bookings"
        />
      </Flex>

      <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={3}>
        <KpiCard
          title="Bookings loaded"
          value={stats.loaded}
          footnote={`Latest ${stats.loaded} bookings`}
          icon={MdAttachMoney}
          iconBg="teal.50"
          iconColor="teal.600"
        />
        <KpiCard
          title="Overrides applied"
          value={stats.overridden}
          footnote="Custom booking rates"
          icon={MdCheckCircle}
          iconBg="purple.50"
          iconColor="purple.600"
        />
        <KpiCard
          title="Cannot change"
          value={stats.locked}
          footnote="Paid, settled, or closed"
          icon={MdBlock}
          iconBg="orange.50"
          iconColor="orange.600"
        />
        <KpiCard
          title="Average commission"
          value={formatPercent(stats.average)}
          footnote={`Default rule ${formatPercent(
            platformFallbackPercentage
          )}`}
          icon={MdEdit}
          iconBg="blue.50"
          iconColor="blue.600"
        />
      </SimpleGrid>

      {error && normalized.length > 0 ? (
        <ErrorState
          compact
          error={error}
          title="Could not refresh bookings"
          onRetry={reload}
        />
      ) : null}

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search booking, customer, or service..."
        chips={[
          {
            id: "override",
            label: "Commission",
            value: overrideFilter,
            options: [
              { value: "all", label: "All" },
              { value: "overridden", label: "Overridden" },
              { value: "standard", label: "Standard" },
            ],
            onChange: setOverrideFilter,
          },
          {
            id: "payment",
            label: "Payment",
            value: paymentFilter,
            options: [
              { value: "all", label: "All" },
              { value: "pending", label: "Pending" },
              { value: "paid", label: "Paid" },
              { value: "refunded", label: "Refunded" },
            ],
            onChange: setPaymentFilter,
          },
        ]}
        activeFiltersCount={activeFiltersCount}
        onClearAll={clearFilters}
        totalResults={filtered.length}
        actions={
          <Select
            size="sm"
            w="180px"
            borderRadius="8px"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
            aria-label="Sort bookings"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                Sort: {option.label}
              </option>
            ))}
          </Select>
        }
      />

      {error && normalized.length === 0 ? (
        <ErrorState
          error={error}
          title="Could not load bookings"
          description="Check your connection and try again."
          onRetry={reload}
        />
      ) : (
        <DataTable
          columns={columns}
          rows={paged}
          keyExtractor={(row) => row.id}
          isLoading={isLoading}
          showIndex
          sortable={false}
          emptyTitle={
            normalized.length === 0
              ? "No bookings found"
              : "No bookings match these filters"
          }
          emptyDescription={
            normalized.length === 0
              ? "Bookings will appear here once customers place orders."
              : "Try changing the commission or payment filters."
          }
          emptyAction={
            normalized.length === 0 ? (
              <Button size="sm" variant="outline" onClick={reload}>
                Refresh
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            )
          }
          pagination={{
            page: safePage,
            totalPages,
            totalRows: sorted.length,
            indexOfFirst: (safePage - 1) * pageSize,
            indexOfLast: Math.min(safePage * pageSize, sorted.length),
            rowsPerPage: pageSize,
            onPageChange: setPage,
            onRowsPerPageChange: setPageSize,
            label: "bookings",
          }}
        />
      )}

      <Flex justify="space-between" align="center" gap={2} wrap="wrap">
        <Text fontSize="xs" color="gray.500">
          Showing the latest {normalized.length} bookings. Search older bookings
          from the Bookings page.
        </Text>
        <HStack spacing={3}>
          {lastUpdated ? (
            <Text fontSize="xs" color="gray.400">
              Updated {lastUpdated.toLocaleTimeString("en-IN")}
            </Text>
          ) : null}
          {hasMore ? (
            <Button
              size="xs"
              variant="outline"
              onClick={loadMore}
              isLoading={isLoadingMore}
              loadingText="Loading"
            >
              Load more
            </Button>
          ) : null}
        </HStack>
      </Flex>

      <OverrideDrawer
        isOpen={Boolean(selectedBooking)}
        onClose={closeOverride}
        booking={selectedBooking}
        maxAllowedPercentage={maxAllowedPercentage}
        onSubmit={handleSubmitOverride}
        isSubmitting={isSubmitting}
        error={submitError}
      />
    </VStack>
  );
}
