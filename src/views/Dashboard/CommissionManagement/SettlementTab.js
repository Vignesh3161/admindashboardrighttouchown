import React, { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Divider,
  Flex,
  HStack,
  Input,
  SimpleGrid,
  Text,
  VStack,
} from "@chakra-ui/react";
import {
  DataTable,
  FilterBar,
  KpiCard,
  RefreshButton,
  StatusBadge,
} from "components/common";
import ErrorState from "components/feedback/ErrorState";
import { useAppDispatch, useAppSelector } from "store/hooks";
import {
  fetchFinanceSummary,
  fetchPaymentsLedger,
  selectFinanceSummary,
  selectPaymentsLedger,
  selectFinanceSummaryStatus,
} from "store/slices/financeSlice";
import {
  MdAccountBalanceWallet,
  MdAttachMoney,
  MdPayments,
  MdTrendingUp,
} from "react-icons/md";
import { formatCurrency, formatDate, shortId } from "./normalizers";

const STATUS_OPTIONS = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "success", label: "Success" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
  { value: "manual_review", label: "Manual review" },
];

const MODE_COLORS = {
  online: "blue",
  offline: "orange",
  cash: "green",
  bank_transfer: "purple",
  upi_direct: "teal",
  cheque: "gray",
  card: "cyan",
  other: "gray",
};

const statusColor = (status) => {
  const value = String(status || "").toLowerCase();
  if (value === "success") return "green";
  if (value === "failed") return "red";
  if (value === "refunded") return "purple";
  if (value === "manual_review") return "orange";
  return "gray";
};

const settlementColor = (status) => {
  const value = String(status || "").toLowerCase();
  if (value === "settled") return "green";
  if (value === "eligible") return "teal";
  if (value === "processing") return "blue";
  return "gray";
};

export default function SettlementTab() {
  const dispatch = useAppDispatch();

  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const dateError =
    from && to && new Date(from) > new Date(to)
      ? "The start date must be before the end date."
      : "";

  const ledgerParams = useMemo(
    () => ({
      page,
      limit: pageSize,
      ...(status !== "all" ? { status } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    }),
    [from, page, pageSize, status, to]
  );

  const summaryData = useAppSelector(selectFinanceSummary());
  const summaryStatus = useAppSelector(selectFinanceSummaryStatus());
  const summaryError = useAppSelector(
    (state) => state.finance.summary[JSON.stringify({})]?.error
  );
  const ledger = useAppSelector(selectPaymentsLedger(ledgerParams));
  const ledgerStatus = useAppSelector(
    (state) => state.finance.ledger[JSON.stringify(ledgerParams)]?.status
  );

  useEffect(() => {
    dispatch(fetchFinanceSummary());
  }, [dispatch]);

  useEffect(() => {
    if (dateError) return;
    dispatch(fetchPaymentsLedger(ledgerParams));
  }, [dateError, dispatch, ledgerParams]);

  useEffect(() => {
    setPage(1);
  }, [status, from, to, pageSize]);

  const summary = summaryData?.summary || {};
  const revenue = summaryData?.ledger || {};
  const rows = ledger?.list || [];
  const meta = ledger?.meta || {};
  const total = meta.total ?? rows.length;
  const totalPages = meta.totalPages ?? 1;
  const isLoadingSummary =
    summaryStatus === "loading" || summaryStatus === "idle";
  const isLoadingLedger =
    !dateError &&
    (ledgerStatus === "loading" || ledgerStatus === undefined);

  const activeFiltersCount = [
    status !== "all" ? 1 : 0,
    from ? 1 : 0,
    to ? 1 : 0,
  ].reduce((sum, value) => sum + value, 0);

  const clearFilters = () => {
    setStatus("all");
    setFrom("");
    setTo("");
  };

  const refresh = () => {
    dispatch(fetchFinanceSummary({ force: true }));
    dispatch(fetchPaymentsLedger({ ...ledgerParams, force: true }));
  };

  const value = (amount) => (isLoadingSummary ? "…" : formatCurrency(amount));
  const revenueValue = (amount) =>
    isLoadingSummary ? "…" : formatCurrency(amount);

  const columns = [
    {
      key: "paymentId",
      label: "Payment",
      minWidth: "160px",
      cell: (row) => (
        <Box minW="0">
          <Text fontSize="sm" fontWeight="700" color="gray.800">
            {row.providerPaymentId
              ? shortId(row.providerPaymentId, 10)
              : `#${shortId(row.paymentId, 8)}`}
          </Text>
          <Text fontSize="xs" color="gray.500">
            {formatDate(row.paidAt || row.createdAt)}
          </Text>
        </Box>
      ),
    },
    {
      key: "bookingId",
      label: "Booking",
      minWidth: "130px",
      cell: (row) => (
        <Text fontSize="xs" color="gray.600" fontFamily="mono">
          #{shortId(row.bookingId, 8)}
        </Text>
      ),
    },
    {
      key: "customer",
      label: "Customer",
      minWidth: "160px",
      cell: (row) => (
        <Box minW="0">
          <Text fontSize="sm" fontWeight="600" noOfLines={1}>
            {row.customer?.name || "Customer"}
          </Text>
          <Text fontSize="xs" color="gray.500" noOfLines={1}>
            {row.customer?.mobile || "—"}
          </Text>
        </Box>
      ),
    },
    {
      key: "service",
      label: "Service",
      minWidth: "150px",
      cell: (row) => (
        <Text fontSize="xs" color="gray.600" noOfLines={2}>
          {row.service || "—"}
        </Text>
      ),
    },
    {
      key: "mode",
      label: "Mode",
      cell: (row) => (
        <Badge
          colorScheme={MODE_COLORS[row.mode] || "gray"}
          fontSize="10px"
          borderRadius="full"
          textTransform="capitalize"
        >
          {String(row.mode || "online").replace("_", " ")}
        </Badge>
      ),
    },
    {
      key: "totalAmount",
      label: "Collected",
      align: "right",
      cell: (row) => (
        <Text fontSize="sm" fontWeight="700">
          {formatCurrency(row.totalAmount)}
        </Text>
      ),
    },
    {
      key: "commissionAmount",
      label: "Commission",
      align: "right",
      cell: (row) => (
        <Text fontSize="xs" fontWeight="700" color="teal.700">
          {formatCurrency(row.commissionAmount)}
        </Text>
      ),
    },
    {
      key: "technicianAmount",
      label: "Technician",
      align: "right",
      cell: (row) => (
        <Text fontSize="xs" fontWeight="600" color="blue.700">
          {formatCurrency(row.technicianAmount)}
        </Text>
      ),
    },
    {
      key: "status",
      label: "Payment",
      cell: (row) => (
        <StatusBadge
          colorScheme={statusColor(row.status)}
          label={String(row.status || "—").replace("_", " ")}
        />
      ),
    },
    {
      key: "settlementStatus",
      label: "Settlement",
      cell: (row) => (
        <StatusBadge
          colorScheme={settlementColor(row.settlementStatus)}
          label={row.settlementStatus || "—"}
        />
      ),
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
            Commission settlement overview
          </Text>
          <Text fontSize="xs" color="gray.500">
            Read-only view of collected payments, platform commission, and
            technician payouts from the finance ledger.
          </Text>
        </Box>
        <RefreshButton
          onClick={refresh}
          isLoading={isLoadingSummary || isLoadingLedger}
          aria-label="Refresh settlement data"
        />
      </Flex>

      {summaryStatus === "failed" ? (
        <ErrorState
          compact
          error={summaryError || "Could not load the finance summary."}
          title="Could not load settlement summary"
          onRetry={refresh}
        />
      ) : null}

      <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} spacing={3}>
        <KpiCard
          title="Total collected"
          value={value(summary.totalCollected)}
          footnote="All successful payments"
          icon={MdAttachMoney}
          iconBg="teal.50"
          iconColor="teal.600"
        />
        <KpiCard
          title="Commission earned"
          value={value(summary.totalCommission)}
          footnote="Platform revenue"
          icon={MdTrendingUp}
          iconBg="purple.50"
          iconColor="purple.600"
        />
        <KpiCard
          title="Payable to technicians"
          value={value(summary.totalPayableToTechnician)}
          footnote={`Paid out ${formatCurrency(
            summary.totalPaidOutToTechnician
          )}`}
          icon={MdPayments}
          iconBg="blue.50"
          iconColor="blue.600"
        />
        <KpiCard
          title="Held by platform"
          value={value(summary.totalHeldByPlatform)}
          footnote="Collected minus paid out"
          icon={MdAccountBalanceWallet}
          iconBg="orange.50"
          iconColor="orange.600"
        />
      </SimpleGrid>

      <Box
        p={4}
        borderRadius="12px"
        border="1px solid"
        borderColor="gray.200"
        bg="white"
      >
        <Flex
          justify="space-between"
          align={{ base: "flex-start", md: "center" }}
          gap={4}
          wrap="wrap"
        >
          <Box>
            <Text fontSize="xs" color="gray.500" fontWeight="600">
              NET PLATFORM REVENUE
            </Text>
            <Text fontSize="xl" fontWeight="800" color="gray.800">
              {revenueValue(revenue.netPlatformRevenue)}
            </Text>
            <Text fontSize="10px" color="gray.400" mt={0.5}>
              After payouts, refunds, and payment fees
            </Text>
          </Box>
          <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
            <Box>
              <Text fontSize="10px" color="gray.500">
                Payments in
              </Text>
              <Text fontSize="sm" fontWeight="700">
                {revenueValue(revenue.customerPaymentsIn)}
              </Text>
            </Box>
            <Box>
              <Text fontSize="10px" color="gray.500">
                Payouts out
              </Text>
              <Text fontSize="sm" fontWeight="700">
                {revenueValue(revenue.payoutsOut)}
              </Text>
            </Box>
            <Box>
              <Text fontSize="10px" color="gray.500">
                Refunds
              </Text>
              <Text fontSize="sm" fontWeight="700">
                {revenueValue(revenue.refundsOut)}
              </Text>
            </Box>
            <Box>
              <Text fontSize="10px" color="gray.500">
                Gateway fees
              </Text>
              <Text fontSize="sm" fontWeight="700">
                {revenueValue(
                  (revenue.gatewayFees || 0) + (revenue.gatewayFeeTax || 0)
                )}
              </Text>
            </Box>
          </SimpleGrid>
        </Flex>
      </Box>

      <FilterBar
        chips={[
          {
            id: "status",
            label: "Payment status",
            value: status,
            options: STATUS_OPTIONS,
            onChange: setStatus,
          },
        ]}
        activeFiltersCount={activeFiltersCount}
        onClearAll={clearFilters}
        totalResults={total}
        actions={
          <HStack spacing={2} wrap="wrap">
            <Input
              type="date"
              size="sm"
              w="150px"
              borderRadius="8px"
              value={from}
              max={to || undefined}
              onChange={(event) => setFrom(event.target.value)}
              aria-label="Payments from date"
            />
            <Text fontSize="xs" color="gray.500">
              to
            </Text>
            <Input
              type="date"
              size="sm"
              w="150px"
              borderRadius="8px"
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
              aria-label="Payments to date"
            />
          </HStack>
        }
      />

      {dateError ? (
        <Text fontSize="xs" color="red.500" fontWeight="600">
          {dateError}
        </Text>
      ) : null}

      {ledgerStatus === "failed" ? (
        <ErrorState
          compact
          error="Could not load payment records."
          title="Could not load payment records"
          onRetry={refresh}
        />
      ) : null}

      <DataTable
        columns={columns}
        rows={rows}
        keyExtractor={(row) => row.paymentId || row._id}
        isLoading={isLoadingLedger}
        sortable={false}
        emptyTitle="No payments in this range"
        emptyDescription="Adjust the payment status or date filters to see more records."
        emptyAction={
          activeFiltersCount > 0 ? (
            <Button size="sm" variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          ) : null
        }
        pagination={{
          page,
          totalPages,
          totalRows: total,
          indexOfFirst: total === 0 ? 0 : (page - 1) * pageSize + 1,
          indexOfLast: Math.min(page * pageSize, total),
          rowsPerPage: pageSize,
          onPageChange: setPage,
          onRowsPerPageChange: setPageSize,
          label: "payments",
        }}
      />

      <Divider />

      <Text fontSize="xs" color="gray.500">
        Settlement status comes from the linked booking. Commission and
        technician amounts reflect the payment split at the time of payment.
      </Text>
    </VStack>
  );
}
