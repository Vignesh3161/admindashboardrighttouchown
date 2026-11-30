import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  IconButton,
  Select,
  Text,
  Tooltip,
  VStack,
} from "@chakra-ui/react";
import {
  DataTable,
  FilterBar,
  RefreshButton,
  StatusBadge,
} from "components/common";
import { useAppToast } from "components/feedback";
import ErrorState from "components/feedback/ErrorState";
import { FaEdit, FaHistory } from "react-icons/fa";
import { MdAdd } from "react-icons/md";
import { setServiceCommission } from "api/commission";
import KpiBanner from "./KpiBanner";
import RuleDrawer from "./RuleDrawer";
import HistoryDrawer from "./HistoryDrawer";
import {
  buildRatePayload,
  computeRuleStats,
  formatDate,
  formatPercent,
} from "./normalizers";

const SORT_OPTIONS = [
  { value: "name_asc", label: "Name (A–Z)" },
  { value: "name_desc", label: "Name (Z–A)" },
  { value: "rate_desc", label: "Rate (high–low)" },
  { value: "rate_asc", label: "Rate (low–high)" },
  { value: "date_desc", label: "Effective date" },
];

export default function RulesTab({
  items,
  isLoading,
  error,
  meta,
  lastUpdated,
  onReload,
}) {
  const toast = useAppToast();

  const [search, setSearch] = useState("");
  const [ruleType, setRuleType] = useState("all");
  const [margin, setMargin] = useState("all");
  const [status, setStatus] = useState("all");
  const [sortBy, setSortBy] = useState("name_asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [historyItem, setHistoryItem] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const stats = useMemo(() => computeRuleStats(items), [items]);

  useEffect(() => {
    setPage(1);
  }, [search, ruleType, margin, status, pageSize]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      if (query) {
        const haystack = `${item.serviceName} ${item.category} ${item.id}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (ruleType === "custom" && !item.isCustom) return false;
      if (ruleType === "default" && item.isCustom) return false;
      if (margin === "high" && item.effectivePercentage <= 20) return false;
      if (
        margin === "standard" &&
        (item.effectivePercentage < 10 || item.effectivePercentage > 20)
      ) {
        return false;
      }
      if (margin === "low" && item.effectivePercentage >= 10) return false;
      if (status === "active" && !item.isServiceActive) return false;
      if (status === "inactive" && item.isServiceActive) return false;
      return true;
    });
  }, [items, search, ruleType, margin, status]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    switch (sortBy) {
      case "name_desc":
        return list.sort((a, b) =>
          b.serviceName.localeCompare(a.serviceName)
        );
      case "rate_desc":
        return list.sort(
          (a, b) => b.effectivePercentage - a.effectivePercentage
        );
      case "rate_asc":
        return list.sort(
          (a, b) => a.effectivePercentage - b.effectivePercentage
        );
      case "date_desc":
        return list.sort(
          (a, b) =>
            new Date(b.ruleEffectiveFrom || 0) -
            new Date(a.ruleEffectiveFrom || 0)
        );
      case "name_asc":
      default:
        return list.sort((a, b) => a.serviceName.localeCompare(b.serviceName));
    }
  }, [filtered, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sorted.slice(start, start + pageSize);
  }, [safePage, pageSize, sorted]);

  const clearFilters = () => {
    setSearch("");
    setRuleType("all");
    setMargin("all");
    setStatus("all");
  };

  const activeFiltersCount = [
    search.trim() ? 1 : 0,
    ruleType !== "all" ? 1 : 0,
    margin !== "all" ? 1 : 0,
    status !== "all" ? 1 : 0,
  ].reduce((sum, value) => sum + value, 0);

  const handleSelectAll = () => {
    clearFilters();
  };

  const handleSelectHighMargin = () => {
    setRuleType("all");
    setMargin((previous) => (previous === "high" ? "all" : "high"));
  };

  const openCreate = () => {
    setEditingItem(null);
    setSubmitError(null);
    setDrawerOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setSubmitError(null);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    if (isSubmitting) return;
    setDrawerOpen(false);
    setEditingItem(null);
    setSubmitError(null);
  };

  const handleSaveRate = async ({ serviceId, percentage, reason }) => {
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const { error: apiError } = await setServiceCommission(
        serviceId,
        buildRatePayload(percentage, reason)
      );
      if (apiError) throw new Error(apiError);

      toast({
        title: "Commission rate updated",
        description: `The new rate of ${percentage}% applies to new bookings immediately.`,
        status: "success",
        duration: 3500,
        isClosable: true,
      });

      setDrawerOpen(false);
      setEditingItem(null);
      onReload({ force: true });
    } catch (saveError) {
      setSubmitError(saveError);
      toast.error(saveError, {
        title: "Could not update rate",
        description: "Please review the details and try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const columns = [
    {
      key: "serviceName",
      label: "Service",
      minWidth: "220px",
      cell: (row) => (
        <Box minW="0">
          <Text
            fontSize="sm"
            fontWeight="700"
            color="gray.800"
            noOfLines={1}
          >
            {row.serviceName}
          </Text>
          <Text fontSize="xs" color="gray.500" noOfLines={1}>
            {row.category}
          </Text>
        </Box>
      ),
    },
    {
      key: "effectivePercentage",
      label: "Rate",
      align: "right",
      cell: (row) => (
        <VStack align="flex-end" spacing={0.5}>
          <Badge
            colorScheme={row.isCustom ? "teal" : "gray"}
            fontSize="xs"
            px={2}
            py={0.5}
            borderRadius="full"
          >
            {formatPercent(row.effectivePercentage)}
          </Badge>
          <Text fontSize="10px" color="gray.500">
            {row.isCustom ? "Custom rule" : "Default fallback"}
          </Text>
        </VStack>
      ),
    },
    {
      key: "livePercentage",
      label: "Live rate",
      align: "right",
      cell: (row) => (
        <Text
          fontSize="xs"
          fontWeight="600"
          color={
            row.livePercentage !== row.effectivePercentage
              ? "orange.600"
              : "gray.600"
          }
        >
          {formatPercent(row.livePercentage)}
        </Text>
      ),
    },
    {
      key: "ruleEffectiveFrom",
      label: "Effective from",
      cell: (row) => (
        <Text fontSize="xs" color="gray.600">
          {row.isCustom ? formatDate(row.ruleEffectiveFrom) : "Platform default"}
        </Text>
      ),
    },
    {
      key: "isServiceActive",
      label: "Status",
      cell: (row) => (
        <StatusBadge
          colorScheme={row.isServiceActive ? "green" : "gray"}
          label={row.isServiceActive ? "Active" : "Inactive"}
        />
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      sortable: false,
      cell: (row) => (
        <HStack spacing={1} justify="flex-end">
          <Button
            size="xs"
            variant="outline"
            colorScheme="teal"
            leftIcon={<FaEdit />}
            onClick={() => openEdit(row)}
          >
            Edit rate
          </Button>
          <Tooltip label="View rate history">
            <IconButton
              aria-label={`View rate history for ${row.serviceName}`}
              icon={<FaHistory />}
              size="xs"
              variant="ghost"
              colorScheme="blue"
              onClick={() => setHistoryItem(row)}
            />
          </Tooltip>
        </HStack>
      ),
    },
  ];

  const emptyAction =
    items.length === 0 ? (
      <Button size="sm" colorScheme="teal" onClick={openCreate}>
        Set the first rate
      </Button>
    ) : (
      <Button size="sm" variant="outline" onClick={clearFilters}>
        Clear filters
      </Button>
    );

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
            Service commission rates
          </Text>
          <Text fontSize="xs" color="gray.500">
            Set the platform commission for each service. New rates apply to new
            bookings immediately.
          </Text>
        </Box>
        <HStack spacing={2}>
          <Button
            leftIcon={<MdAdd />}
            size="sm"
            variant="brand"
            onClick={openCreate}
            isDisabled={items.length === 0}
          >
            Set rate
          </Button>
          <RefreshButton
            onClick={() => onReload({ force: true })}
            aria-label="Refresh commission rates"
          />
        </HStack>
      </Flex>

      <KpiBanner
        stats={stats}
        isLoading={isLoading}
        platformFallbackPercentage={meta?.platformFallbackPercentage}
        ruleType={ruleType}
        margin={margin}
        onSelectAll={handleSelectAll}
        onSelectCustom={() => {
          setRuleType((previous) =>
            previous === "custom" ? "all" : "custom"
          );
          setMargin("all");
        }}
        onSelectDefault={() => {
          setRuleType((previous) =>
            previous === "default" ? "all" : "default"
          );
          setMargin("all");
        }}
        onSelectHighMargin={handleSelectHighMargin}
      />

      {meta?.partial ? (
        <Alert status="warning" borderRadius="10px">
          <AlertIcon />
          <AlertDescription fontSize="sm">
            Showing the first {items.length} services. The list is capped for
            performance.
          </AlertDescription>
        </Alert>
      ) : null}

      {error && items.length > 0 ? (
        <ErrorState
          compact
          error={error}
          title="Could not refresh commission rates"
          onRetry={() => onReload({ force: true })}
        />
      ) : null}

      <FilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search service or category..."
        chips={[
          {
            id: "ruleType",
            label: "Rule",
            value: ruleType,
            options: [
              { value: "all", label: "All" },
              { value: "custom", label: "Custom" },
              { value: "default", label: "Default" },
            ],
            onChange: setRuleType,
          },
          {
            id: "margin",
            label: "Margin",
            value: margin,
            options: [
              { value: "all", label: "All" },
              { value: "high", label: "High (>20%)" },
              { value: "standard", label: "Standard (10–20%)" },
              { value: "low", label: "Low (<10%)" },
            ],
            onChange: setMargin,
          },
          {
            id: "status",
            label: "Service",
            value: status,
            options: [
              { value: "all", label: "All" },
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ],
            onChange: setStatus,
          },
        ]}
        activeFiltersCount={activeFiltersCount}
        onClearAll={clearFilters}
        totalResults={filtered.length}
        actions={
          <HStack spacing={2}>
            <Select
              size="sm"
              w="180px"
              borderRadius="8px"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              aria-label="Sort commission rates"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  Sort: {option.label}
                </option>
              ))}
            </Select>
          </HStack>
        }
      />

      {error && items.length === 0 ? (
        <ErrorState
          error={error}
          title="Could not load commission rates"
          description="Check your connection and try again."
          onRetry={() => onReload({ force: true })}
        />
      ) : (
        <DataTable
          columns={columns}
          rows={paged}
          keyExtractor={(row) => row.id || row.serviceName}
          isLoading={isLoading}
          showIndex
          sortable={false}
          emptyTitle={
            items.length === 0
              ? "No services available"
              : "No services match these filters"
          }
          emptyDescription={
            items.length === 0
              ? "Add services to the catalog before setting commission rates."
              : "Try changing the rule type, margin, or service status filters."
          }
          emptyAction={emptyAction}
          pagination={{
            page: safePage,
            totalPages,
            totalRows: sorted.length,
            indexOfFirst: (safePage - 1) * pageSize,
            indexOfLast: Math.min(safePage * pageSize, sorted.length),
            rowsPerPage: pageSize,
            onPageChange: setPage,
            onRowsPerPageChange: setPageSize,
            label: "services",
          }}
        />
      )}

      <Flex justify="space-between" align="center" gap={2} wrap="wrap">
        <Text fontSize="xs" color="gray.500">
          Default fallback:{" "}
          <Text as="span" fontWeight="700">
            {formatPercent(meta?.platformFallbackPercentage)}
          </Text>{" "}
          • Maximum allowed:{" "}
          <Text as="span" fontWeight="700">
            {formatPercent(meta?.maxAllowedPercentage)}
          </Text>
        </Text>
        {lastUpdated ? (
          <Text fontSize="xs" color="gray.400">
            Updated {lastUpdated.toLocaleTimeString("en-IN")}
          </Text>
        ) : null}
      </Flex>

      <RuleDrawer
        isOpen={drawerOpen}
        onClose={closeDrawer}
        item={editingItem}
        serviceOptions={items}
        maxAllowedPercentage={meta?.maxAllowedPercentage || 60}
        platformFallbackPercentage={meta?.platformFallbackPercentage || 0}
        onSubmit={handleSaveRate}
        isSubmitting={isSubmitting}
        error={submitError}
      />

      <HistoryDrawer
        isOpen={Boolean(historyItem)}
        onClose={() => setHistoryItem(null)}
        item={historyItem}
        platformFallbackPercentage={meta?.platformFallbackPercentage || 0}
      />
    </VStack>
  );
}
