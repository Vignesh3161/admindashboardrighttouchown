import React, { useCallback, useEffect, useMemo, useState } from "react";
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
  AppModal,
  DataTable,
  EmptyState,
  FilterBar,
  RefreshButton,
} from "components/common";
import { useAppToast } from "components/feedback";
import ErrorState from "components/feedback/ErrorState";
import { FaFileCsv, FaHistory } from "react-icons/fa";
import { getAuditLogs } from "api/audit";
import {
  actorLabel,
  downloadTextFile,
  formatDateTime,
  formatPercent,
  getAuditRateChange,
  isValidObjectId,
  normalizeAuditLog,
  targetLabel,
  toCsv,
} from "./normalizers";

const ACTION_OPTIONS = [
  { value: "all", label: "All actions" },
  { value: "COMMISSION_RULE_CREATED", label: "Rate updates" },
  { value: "COMMISSION_BOOKING_OVERRIDE", label: "Booking overrides" },
];

const TARGET_OPTIONS = [
  { value: "all", label: "All targets" },
  { value: "Service", label: "Services" },
  { value: "ServiceBooking", label: "Bookings" },
];

const actionMeta = (action) => {
  if (action === "COMMISSION_RULE_CREATED") {
    return { label: "Rate update", colorScheme: "teal" };
  }
  if (action === "COMMISSION_BOOKING_OVERRIDE") {
    return { label: "Booking override", colorScheme: "purple" };
  }
  return { label: action || "Unknown", colorScheme: "gray" };
};

const renderJson = (value) =>
  value === null || value === undefined
    ? "—"
    : JSON.stringify(value, null, 2);

export default function AuditTrailTab() {
  const toast = useAppToast();

  const [action, setAction] = useState("all");
  const [targetType, setTargetType] = useState("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedLog, setSelectedLog] = useState(null);

  const trimmedSearch = search.trim();
  const idError =
    trimmedSearch && !isValidObjectId(trimmedSearch)
      ? "Enter the full 24-character service or booking ID."
      : "";
  const dateError =
    from && to && new Date(from) > new Date(to)
      ? "The start date must be before the end date."
      : "";

  const params = useMemo(
    () => ({
      skip: (page - 1) * pageSize,
      limit: pageSize,
      ...(action !== "all" ? { action } : {}),
      ...(targetType !== "all" ? { targetType } : {}),
      ...(isValidObjectId(trimmedSearch) ? { targetId: trimmedSearch } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
    }),
    [action, from, page, pageSize, targetType, to, trimmedSearch]
  );

  useEffect(() => {
    setPage(1);
  }, [action, targetType, search, from, to, pageSize]);

  useEffect(() => {
    if (idError || dateError) {
      setIsLoading(false);
      return undefined;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    (async () => {
      const { data, error: apiError } = await getAuditLogs(params);
      if (cancelled) return;

      if (apiError) {
        setError(new Error(apiError));
        setLogs([]);
        setTotal(0);
        setTotalPages(1);
      } else {
        const result = data?.result || {};
        const list = Array.isArray(result.logs)
          ? result.logs
          : Array.isArray(result)
          ? result
          : [];
        setLogs(list.map(normalizeAuditLog));
        setTotal(Number(result.total) || 0);
        setTotalPages(Math.max(1, Number(result.totalPages) || 1));
      }
      setIsLoading(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [params, idError, dateError, reloadKey]);

  const activeFiltersCount = [
    action !== "all" ? 1 : 0,
    targetType !== "all" ? 1 : 0,
    trimmedSearch ? 1 : 0,
    from ? 1 : 0,
    to ? 1 : 0,
  ].reduce((sum, value) => sum + value, 0);

  const clearFilters = () => {
    setAction("all");
    setTargetType("all");
    setSearch("");
    setFrom("");
    setTo("");
  };

  const handleExport = useCallback(() => {
    if (!logs.length) return;
    const headers = [
      "Time",
      "Action",
      "Target type",
      "Target ID",
      "Before rate",
      "After rate",
      "Reason",
      "Actor",
    ];
    const rows = logs.map((log) => {
      const change = getAuditRateChange(log);
      return [
        formatDateTime(log.createdAt),
        log.action,
        log.targetType,
        log.targetId,
        change.beforePercentage,
        change.afterPercentage,
        log.reason,
        actorLabel(log),
      ];
    });

    downloadTextFile(
      `commission-audit-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(headers, rows)
    );
    toast({
      title: "Audit page exported",
      description: `${logs.length} entries exported to CSV.`,
      status: "success",
      duration: 2500,
      isClosable: true,
    });
  }, [logs, toast]);

  const columns = [
    {
      key: "createdAt",
      label: "When",
      minWidth: "150px",
      cell: (log) => (
        <Text fontSize="xs" color="gray.600">
          {formatDateTime(log.createdAt)}
        </Text>
      ),
    },
    {
      key: "action",
      label: "Change",
      minWidth: "190px",
      cell: (log) => {
        const meta = actionMeta(log.action);
        return (
          <VStack align="flex-start" spacing={1}>
            <Badge
              colorScheme={meta.colorScheme}
              fontSize="10px"
              borderRadius="full"
            >
              {meta.label}
            </Badge>
            <Text fontSize="10px" color="gray.500">
              {targetLabel(log)}
            </Text>
          </VStack>
        );
      },
    },
    {
      key: "rateChange",
      label: "Rate",
      cell: (log) => {
        const change = getAuditRateChange(log);
        if (
          change.beforePercentage === null &&
          change.afterPercentage === null
        ) {
          return (
            <Text fontSize="xs" color="gray.400">
              —
            </Text>
          );
        }
        return (
          <HStack spacing={1.5}>
            <Text fontSize="xs" color="gray.500">
              {change.beforePercentage !== null
                ? formatPercent(change.beforePercentage)
                : "—"}
            </Text>
            <Text fontSize="xs" color="gray.400">
              →
            </Text>
            <Text fontSize="xs" fontWeight="700" color="teal.700">
              {change.afterPercentage !== null
                ? formatPercent(change.afterPercentage)
                : "—"}
            </Text>
          </HStack>
        );
      },
    },
    {
      key: "reason",
      label: "Reason",
      minWidth: "180px",
      cell: (log) => (
        <Text fontSize="xs" color="gray.600" noOfLines={2}>
          {log.reason || "—"}
        </Text>
      ),
    },
    {
      key: "actor",
      label: "Actor",
      minWidth: "140px",
      cell: (log) => (
        <Text fontSize="xs" color="gray.600" noOfLines={1}>
          {actorLabel(log)}
        </Text>
      ),
    },
    {
      key: "details",
      label: "",
      align: "right",
      sortable: false,
      cell: (log) => (
        <Button
          size="xs"
          variant="ghost"
          colorScheme="teal"
          onClick={() => setSelectedLog(log)}
        >
          Details
        </Button>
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
            Commission audit trail
          </Text>
          <Text fontSize="xs" color="gray.500">
            Every rate change and booking override is recorded with the actor,
            reason, and before/after values.
          </Text>
        </Box>
        <HStack spacing={2}>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<FaFileCsv />}
            onClick={handleExport}
            isDisabled={logs.length === 0}
          >
            Export page
          </Button>
          <RefreshButton
            onClick={() => setReloadKey((key) => key + 1)}
            isLoading={isLoading}
            aria-label="Refresh audit trail"
          />
        </HStack>
      </Flex>

      {error ? (
        <ErrorState
          compact
          error={error}
          title="Could not load the audit trail"
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      ) : null}

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by service or booking ID..."
        chips={[
          {
            id: "action",
            label: "Action",
            value: action,
            options: ACTION_OPTIONS,
            onChange: setAction,
          },
          {
            id: "target",
            label: "Target",
            value: targetType,
            options: TARGET_OPTIONS,
            onChange: setTargetType,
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
              aria-label="Audit entries from date"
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
              aria-label="Audit entries to date"
            />
          </HStack>
        }
      />

      {idError ? (
        <Text fontSize="xs" color="red.500" fontWeight="600">
          {idError}
        </Text>
      ) : null}
      {dateError ? (
        <Text fontSize="xs" color="red.500" fontWeight="600">
          {dateError}
        </Text>
      ) : null}

      {!isLoading && !error && logs.length === 0 && !idError && !dateError ? (
        <EmptyState
          icon={FaHistory}
          title="No audit entries yet"
          description="Rate changes and booking overrides will appear here."
          actionLabel={activeFiltersCount > 0 ? "Clear filters" : undefined}
          onAction={activeFiltersCount > 0 ? clearFilters : undefined}
        />
      ) : (
        <DataTable
          columns={columns}
          rows={logs}
          keyExtractor={(log) => log.id}
          isLoading={isLoading}
          sortable={false}
          emptyTitle="No audit entries match these filters"
          emptyDescription="Try a different action, target, or date range."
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
            label: "entries",
          }}
        />
      )}

      <AppModal
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Audit entry"
        subtitle={
          selectedLog
            ? `${actionMeta(selectedLog.action).label} • ${formatDateTime(
                selectedLog.createdAt
              )}`
            : ""
        }
        icon={FaHistory}
        size="2xl"
        footer={
          <Button size="sm" variant="outline" onClick={() => setSelectedLog(null)}>
            Close
          </Button>
        }
      >
        {selectedLog ? (
          <VStack align="stretch" spacing={4}>
            <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
              <Box>
                <Text fontSize="10px" color="gray.500" fontWeight="700">
                  ACTOR
                </Text>
                <Text fontSize="sm" fontWeight="600">
                  {actorLabel(selectedLog)}
                </Text>
              </Box>
              <Box>
                <Text fontSize="10px" color="gray.500" fontWeight="700">
                  TARGET
                </Text>
                <Text fontSize="sm" fontWeight="600">
                  {targetLabel(selectedLog)}
                </Text>
              </Box>
              <Box>
                <Text fontSize="10px" color="gray.500" fontWeight="700">
                  REASON
                </Text>
                <Text fontSize="sm" fontWeight="600">
                  {selectedLog.reason || "—"}
                </Text>
              </Box>
              <Box>
                <Text fontSize="10px" color="gray.500" fontWeight="700">
                  RATE CHANGE
                </Text>
                <Text fontSize="sm" fontWeight="600">
                  {(() => {
                    const change = getAuditRateChange(selectedLog);
                    return `${formatPercent(
                      change.beforePercentage
                    )} → ${formatPercent(change.afterPercentage)}`;
                  })()}
                </Text>
              </Box>
            </SimpleGrid>

            <Divider />

            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
              <Box>
                <Text fontSize="10px" color="gray.500" fontWeight="700" mb={1.5}>
                  BEFORE
                </Text>
                <Box
                  as="pre"
                  p={3}
                  bg="gray.50"
                  border="1px solid"
                  borderColor="gray.200"
                  borderRadius="8px"
                  fontSize="10px"
                  maxH="260px"
                  overflow="auto"
                  whiteSpace="pre-wrap"
                  wordBreak="break-word"
                >
                  {renderJson(selectedLog.before)}
                </Box>
              </Box>
              <Box>
                <Text fontSize="10px" color="gray.500" fontWeight="700" mb={1.5}>
                  AFTER
                </Text>
                <Box
                  as="pre"
                  p={3}
                  bg="gray.50"
                  border="1px solid"
                  borderColor="gray.200"
                  borderRadius="8px"
                  fontSize="10px"
                  maxH="260px"
                  overflow="auto"
                  whiteSpace="pre-wrap"
                  wordBreak="break-word"
                >
                  {renderJson(selectedLog.after)}
                </Box>
              </Box>
            </SimpleGrid>

            {selectedLog.metadata ? (
              <Box>
                <Text fontSize="10px" color="gray.500" fontWeight="700" mb={1.5}>
                  METADATA
                </Text>
                <Box
                  as="pre"
                  p={3}
                  bg="gray.50"
                  border="1px solid"
                  borderColor="gray.200"
                  borderRadius="8px"
                  fontSize="10px"
                  maxH="200px"
                  overflow="auto"
                  whiteSpace="pre-wrap"
                  wordBreak="break-word"
                >
                  {renderJson(selectedLog.metadata)}
                </Box>
              </Box>
            ) : null}
          </VStack>
        ) : null}
      </AppModal>
    </VStack>
  );
}
