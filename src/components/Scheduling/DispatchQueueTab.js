// src/components/Scheduling/DispatchQueueTab.js
// Dispatch Queue & Worker Operations Tab — User Friendly & Easy to Read
import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Box,
  Button,
  Flex,
  Text,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
  Spinner,
  Center,
  Badge,
  HStack,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  VStack,
  Icon,
  Tooltip,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  useColorMode,
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverHeader,
  PopoverBody,
  PopoverArrow,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider,
} from "@chakra-ui/react";
import {
  FaSearch,
  FaCopy,
  FaCheck,
  FaRedoAlt,
  FaTimes,
  FaExclamationTriangle,
  FaCheckCircle,
  FaClock,
  FaEye,
  FaPlay,
  FaStop,
  FaInfoCircle,
  FaSlidersH,
} from "react-icons/fa";
import { MdRefresh } from "react-icons/md";
import { useAppToast, ErrorState } from "components/feedback";
import StatusBadge from "components/common/StatusBadge";
import { TableSkeleton } from "components/common";
import TablePagination from "components/common/TablePagination";
import ConfirmActionModal from "components/common/ConfirmActionModal";
import { useAppSelector } from "store/hooks";
import { selectIsOwner, selectRole, selectUser } from "store/slices/authSlice";
import { hasActionPermission } from "config/accessPolicy";
import {
  ADMIN_BOOKING_EVENT,
  ADMIN_DISPATCH_EVENT,
  ADMIN_SCHEDULED_POOL_EVENT,
} from "hooks/useAdminSocket";
import { useAdminLiveSync } from "hooks/useAdminLiveSync";
import {
  getDispatchPending,
  getDispatchFailed,
  retryDispatch,
  retryFailedDispatches,
  restartDispatchWorker,
  stopDispatchWorker,
} from "api/scheduling";
import {
  formatFriendlyDateTime,
  formatFriendlyRelativeTime,
  formatFriendlyDispatchError,
  normalizeDispatchQueuePage,
} from "./schedulingFormatters";

export default function DispatchQueueTab({
  onInspectBooking,
  stats,
  health,
  onRefreshStats,
}) {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";
  const isOwner = useAppSelector(selectIsOwner);
  const authUser = useAppSelector(selectUser);
  const userRole = useAppSelector(selectRole);
  const canAssignDispatch =
    isOwner || hasActionPermission(authUser || { role: userRole }, "scheduling", "assign_dispatch");

  const [queueTab, setQueueTab] = useState(0); // 0: Pending, 1: Failed
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [confirmAction, setConfirmAction] = useState("");
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  // Search & Pagination
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 25, totalPages: 1 });
  const [copiedKey, setCopiedKey] = useState("");

  const copyToClipboard = (text, key, label = "Item") => {
    if (!text) return;
    navigator.clipboard?.writeText(String(text).trim());
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 2000);
    toast({
      title: "Copied!",
      description: `${label}: ${text}`,
      status: "info",
      duration: 1800,
      isClosable: true,
    });
  };

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const isPending = queueTab === 0;
      const params = { page, limit };
      if (isPending) params.status = "all"; // return both pending and inflight

      const fn = isPending ? getDispatchPending : getDispatchFailed;
      const { data, error } = await fn(params);

      if (error) {
        setLoadError(error);
        toast.error(error, {
          title: "Failed to load dispatch queue",
          duration: 3000,
          isClosable: true,
        });
        return;
      }

      const normalized = normalizeDispatchQueuePage(data, limit);
      setRows(normalized.items);
      setPagination(normalized.pagination);
    } catch (err) {
      console.error("loadQueue error:", err);
      setLoadError(err);
      toast.error(err, {
        title: "Failed to load dispatch queue",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [queueTab, page, limit, toast]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  useAdminLiveSync(
    [ADMIN_DISPATCH_EVENT, ADMIN_BOOKING_EVENT, ADMIN_SCHEDULED_POOL_EVENT],
    () => {
      loadQueue();
    },
    { debounceMs: 450 }
  );

  // Actions
  const handleRetryOne = async (row) => {
    const id = row?._id || row?.dispatchId || row?.id || row?.bookingId;
    if (!id) return;
    setActionLoadingId(id);
    const { error, status } = await retryDispatch(id);
    setActionLoadingId(null);

    if (error) {
      if (status === 409) {
        toast({
          title: "Already Active in Queue",
          description: "This booking is currently being processed or broadcasted to technicians.",
          status: "info",
          duration: 3500,
          isClosable: true,
        });
        return;
      }
      toast.error(error, { title: "Retry failed", duration: 3500, isClosable: true });
      return;
    }

    toast({
      title: "Alert Requeued",
      description: `Booking alert #${String(id).slice(-8)} will be sent to technicians again.`,
      status: "success",
      duration: 2500,
      isClosable: true,
    });
    loadQueue();
    if (onRefreshStats) onRefreshStats();
  };

  const openConfirm = (action) => {
    setConfirmAction(action);
    setIsConfirmOpen(true);
  };

  const handleConfirmAction = async () => {
    if (confirmAction === "retry-all") {
      const { error } = await retryFailedDispatches();
      if (error) throw new Error(error);
      toast({
        title: "All failed alerts requeued",
        description: "Every undelivered job alert is being sent to technicians again.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      loadQueue();
      if (onRefreshStats) onRefreshStats();
      return;
    }

    const isStop = confirmAction === "stop";
    const { error } = isStop
      ? await stopDispatchWorker()
      : await restartDispatchWorker();

    if (error) throw new Error(error);

    toast({
      title: isStop ? "Auto-dispatch stopped" : "Auto-dispatch restarted",
      description: isStop
        ? "New bookings will not reach technicians until you restart."
        : "Automatic technician matching has resumed.",
      status: "success",
      duration: 3000,
      isClosable: true,
    });
    if (onRefreshStats) onRefreshStats();
  };

  const confirmContent =
    confirmAction === "retry-all"
      ? {
          title: "Retry every undelivered alert?",
          description:
            "All undelivered job alerts will be sent to eligible technicians again.",
          confirmText: "Retry all",
          cancelText: "Go back",
          confirmColorScheme: "red",
          icon: FaRedoAlt,
        }
      : confirmAction === "stop"
      ? {
          title: "Stop auto-dispatch?",
          description:
            "New bookings will not reach technicians until you restart. Customers will wait.",
          confirmText: "Stop auto-dispatch",
          cancelText: "Keep running",
          confirmColorScheme: "red",
          icon: FaStop,
        }
      : {
          title: "Restart auto-dispatch?",
          description:
            "Automatic technician matching will restart and resume sending new bookings.",
          confirmText: "Restart auto-dispatch",
          cancelText: "Go back",
          confirmColorScheme: "orange",
          icon: FaPlay,
        };

  // Filtered rows by search
  const filteredRows = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase().trim();
    return rows.filter((r) => {
      const idStr = String(r?._id || r?.id || r?.bookingId || "").toLowerCase();
      const errStr = String(r?.error || r?.errorMessage || r?.reason || "").toLowerCase();
      const statusStr = String(r?.status || "").toLowerCase();
      return idStr.includes(q) || errStr.includes(q) || statusStr.includes(q);
    });
  }, [rows, search]);

  const idOf = (r) => r?._id || r?.dispatchId || r?.id || "—";
  const bookingOf = (r) => r?.bookingId?._id || r?.bookingId || r?.orderId || "";

  return (
    <Box>
      {/* Top Controls Bar */}
      <Flex
        direction={{ base: "column", md: "row" }}
        justify="space-between"
        align={{ base: "flex-start", md: "center" }}
        mb={4}
        gap={3}
      >
        <HStack spacing={2} flexWrap="wrap">
          <InputGroup size="sm" maxW="300px">
            <InputLeftElement pointerEvents="none">
              <Icon as={FaSearch} color="gray.400" />
            </InputLeftElement>
            <Input
              placeholder="Search by Job ID or failure reason..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              borderRadius="8px"
            />
            {search && (
              <InputRightElement>
                <IconButton
                  size="xs"
                  icon={<FaTimes size={10} />}
                  variant="ghost"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                />
              </InputRightElement>
            )}
          </InputGroup>

          <Button
            size="sm"
            variant="ghost"
            leftIcon={<MdRefresh size={16} />}
            onClick={() => {
              loadQueue();
              if (onRefreshStats) onRefreshStats();
            }}
          >
            Refresh
          </Button>
        </HStack>

        <HStack spacing={2} flexWrap="wrap">
          {queueTab === 1 && canAssignDispatch && (
            <Button
              size="sm"
              colorScheme="red"
              variant="solid"
              leftIcon={<FaRedoAlt size={11} />}
              onClick={() => openConfirm("retry-all")}
            >
              Retry all undelivered
            </Button>
          )}

          {isOwner && (
            <Menu placement="bottom-end" isLazy>
              <MenuButton
                as={Button}
                size="sm"
                variant="outline"
                leftIcon={<FaSlidersH size={11} />}
              >
                Advanced
              </MenuButton>
              <MenuList fontSize="xs" shadow="lg" zIndex={20}>
                <Box px={3} py={1.5}>
                  <Text fontSize="2xs" fontWeight="700" color="orange.600">
                    Caution: affects live job matching
                  </Text>
                </Box>
                <MenuDivider />
                <MenuItem
                  icon={<FaPlay size={10} />}
                  onClick={() => openConfirm("restart")}
                >
                  Restart auto-dispatch
                </MenuItem>
                <MenuItem
                  icon={<FaStop size={10} />}
                  color="red.500"
                  onClick={() => openConfirm("stop")}
                >
                  Stop auto-dispatch
                </MenuItem>
              </MenuList>
            </Menu>
          )}
        </HStack>
      </Flex>

      {/* Queue Tabs */}
      <Tabs
        index={queueTab}
        onChange={(idx) => {
          setQueueTab(idx);
          setPage(1);
        }}
        colorScheme="teal"
        variant="solid-rounded"
        size="sm"
        mb={4}
      >
        <TabList>
          <Tab>
            <HStack spacing={1.5}>
              <Icon as={FaClock} />
              <Text>Sending now</Text>
              <Badge colorScheme="teal" borderRadius="full" px={2} fontSize="3xs">
                {stats?.pending ?? (queueTab === 0 ? rows.length : "—")}
              </Badge>
            </HStack>
          </Tab>
          <Tab>
            <HStack spacing={1.5}>
              <Icon as={FaExclamationTriangle} />
              <Text>Not delivered</Text>
              <Badge colorScheme="red" borderRadius="full" px={2} fontSize="3xs">
                {stats?.failed ?? (queueTab === 1 ? rows.length : "—")}
              </Badge>
            </HStack>
          </Tab>
        </TabList>

        <TabPanels>
          {[0, 1].map((tabIdx) => (
            <TabPanel key={tabIdx} px={0} py={2}>
              {loading ? (
                <Box py={4}>
                  <TableSkeleton rows={6} columns={6} />
                </Box>
              ) : loadError && filteredRows.length === 0 ? (
                <Box py={8}>
                  <ErrorState
                    error={loadError}
                    title="Could not load delivery alerts"
                    onRetry={loadQueue}
                    retryLabel="Reload Alerts"
                  />
                </Box>
              ) : filteredRows.length === 0 ? (
                <Center py={16}>
                  <VStack spacing={3}>
                    <Box p={4} bg={isDark ? "gray.800" : "gray.50"} borderRadius="full" color="green.500">
                      <Icon as={FaCheckCircle} boxSize={8} />
                    </Box>
                    <Text fontWeight="700" color="gray.600">
                      {tabIdx === 0 ? "Nothing stuck" : "No undelivered alerts"}
                    </Text>
                    <Text fontSize="xs" color="gray.500" maxW="360px" textAlign="center">
                      {tabIdx === 0
                        ? "Nothing stuck. Every job has been sent to technicians."
                        : "Every booking alert was delivered to technicians without errors."}
                    </Text>
                  </VStack>
                </Center>
              ) : (
                <Box
                  overflowX="auto"
                  borderRadius="12px"
                  border="1px solid"
                  borderColor={isDark ? "gray.700" : "gray.200"}
                >
                  <Table variant="simple" size="sm">
                    <Thead bg={isDark ? "gray.800" : "gray.50"}>
                      <Tr>
                        <Th py={3.5}>ALERT ID</Th>
                        <Th py={3.5}>BOOKING</Th>
                        <Th py={3.5}>DELIVERY STATUS</Th>
                        <Th py={3.5}>ATTEMPTS</Th>
                        {tabIdx === 1 && <Th py={3.5}>WHY IT FAILED</Th>}
                        <Th py={3.5}>TIME (IST)</Th>
                        <Th
                          py={3.5}
                          textAlign="right"
                          position="sticky"
                          right={0}
                          bg={isDark ? "gray.800" : "gray.50"}
                          boxShadow="-4px 0 8px -4px rgba(0,0,0,0.08)"
                        >
                          ACTIONS
                        </Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {filteredRows.map((r, i) => {
                        const rowId = idOf(r);
                        const bId = bookingOf(r);
                        const status = String(r?.status || (tabIdx === 0 ? "pending" : "failed")).toLowerCase();
                        const attempts = r?.attempts ?? r?.retryCount ?? 1;
                        const errorFormatted = formatFriendlyDispatchError(
                          r?.error || r?.errorMessage || r?.lastError || r?.reason
                        );
                        const rawTimestamp = r?.createdAt || r?.updatedAt || r?.scheduledFor;
                        const friendlyTime = formatFriendlyDateTime(rawTimestamp);
                        const relativeTime = formatFriendlyRelativeTime(rawTimestamp);

                        return (
                          <Tr key={rowId + i} _hover={{ bg: isDark ? "gray.800" : "gray.50" }}>
                            {/* Job ID */}
                            <Td py={3}>
                              <HStack spacing={1}>
                                <Text
                                  fontSize="xs"
                                  fontFamily="mono"
                                  fontWeight="700"
                                  color={isDark ? "teal.300" : "teal.700"}
                                >
                                  #{String(rowId).slice(-8)}
                                </Text>
                                <Tooltip label="Copy Dispatch ID" hasArrow>
                                  <IconButton
                                    size="2xs"
                                    icon={
                                      <Icon
                                        as={copiedKey === `did_${rowId}` ? FaCheck : FaCopy}
                                        boxSize={2.5}
                                      />
                                    }
                                    variant="ghost"
                                    colorScheme={copiedKey === `did_${rowId}` ? "green" : "gray"}
                                    onClick={() => copyToClipboard(rowId, `did_${rowId}`, "Dispatch ID")}
                                    aria-label="Copy Dispatch ID"
                                  />
                                </Tooltip>
                              </HStack>
                            </Td>

                            {/* Booking ID */}
                            <Td py={3}>
                              {bId ? (
                                <Badge
                                  cursor="pointer"
                                  variant="subtle"
                                  colorScheme="blue"
                                  fontSize="2xs"
                                  px={2}
                                  py={0.5}
                                  borderRadius="md"
                                  onClick={() => onInspectBooking && onInspectBooking(bId)}
                                  _hover={{ bg: "blue.100" }}
                                >
                                  Booking #{String(bId).slice(-8)}
                                </Badge>
                              ) : (
                                <Text fontSize="xs" color="gray.400">
                                  —
                                </Text>
                              )}
                            </Td>

                            {/* Status */}
                            <Td py={3}>
                              <StatusBadge
                                colorScheme={
                                  status === "failed"
                                    ? "red"
                                    : status === "inflight"
                                    ? "purple"
                                    : "yellow"
                                }
                                label={
                                  status === "failed"
                                    ? "Not delivered"
                                    : status === "inflight"
                                    ? "Sending"
                                    : "Queued"
                                }
                                variant={status === "failed" ? "solid" : "subtle"}
                                showDot
                              />
                            </Td>

                            {/* Attempts */}
                            <Td py={3} fontSize="xs">
                              <StatusBadge
                                colorScheme={attempts > 1 ? "orange" : "gray"}
                                label={`Attempt ${attempts}`}
                                variant="subtle"
                              />
                            </Td>

                            {/* Error Reason (Failed only) */}
                            {tabIdx === 1 && (
                              <Td py={3} maxW="300px">
                                <VStack align="flex-start" spacing={0.5}>
                                  <HStack spacing={1}>
                                    <Text fontSize="xs" fontWeight="700" color="red.600">
                                      {errorFormatted.title}
                                    </Text>
                                    {errorFormatted.raw && (
                                      <Popover trigger="hover" placement="top">
                                        <PopoverTrigger>
                                          <Box cursor="pointer" color="gray.400">
                                            <Icon as={FaInfoCircle} boxSize={3} />
                                          </Box>
                                        </PopoverTrigger>
                                        <PopoverContent fontSize="2xs" p={2} maxW="280px">
                                          <PopoverArrow />
                                          <PopoverHeader fontWeight="bold" fontSize="3xs">
                                            Technical Stack Trace
                                          </PopoverHeader>
                                          <PopoverBody fontFamily="mono" color="red.600">
                                            {errorFormatted.raw}
                                          </PopoverBody>
                                        </PopoverContent>
                                      </Popover>
                                    )}
                                  </HStack>
                                  <Text fontSize="3xs" color="gray.500" noOfLines={2}>
                                    {errorFormatted.details}
                                  </Text>
                                </VStack>
                              </Td>
                            )}

                            {/* Timestamp */}
                            <Td py={3}>
                              <VStack align="flex-start" spacing={0}>
                                <Text fontSize="xs" fontWeight="600">
                                  {friendlyTime}
                                </Text>
                                <Text fontSize="3xs" color="gray.400">
                                  {relativeTime}
                                </Text>
                              </VStack>
                            </Td>

                            {/* Actions */}
                            <Td
                              py={3}
                              textAlign="right"
                              position="sticky"
                              right={0}
                              bg={isDark ? "gray.800" : "white"}
                              boxShadow="-4px 0 8px -4px rgba(0,0,0,0.08)"
                            >
                              <HStack spacing={1.5} justify="flex-end">
                                {canAssignDispatch && (
                                  <Button
                                    size="xs"
                                    colorScheme="teal"
                                    variant="solid"
                                    leftIcon={<FaRedoAlt size={10} />}
                                    isLoading={actionLoadingId === rowId}
                                    onClick={() => handleRetryOne(r)}
                                  >
                                    Retry
                                  </Button>
                                )}

                                {bId && onInspectBooking && (
                                  <Button
                                    size="xs"
                                    variant="outline"
                                    leftIcon={<FaEye size={10} />}
                                    onClick={() => onInspectBooking(bId)}
                                  >
                                    Details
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
              )}

              {/* Pagination */}
              {filteredRows.length > 0 && (
                <Box mt={4}>
                  <TablePagination
                    page={pagination.page || page}
                    totalPages={pagination.totalPages || 1}
                    totalRows={pagination.total || rows.length}
                    indexOfFirst={(pagination.page - 1) * (pagination.limit || limit)}
                    indexOfLast={Math.min(
                      (pagination.page || page) * (pagination.limit || limit),
                      pagination.total || rows.length
                    )}
                    rowsPerPage={pagination.limit || limit}
                    onPageChange={setPage}
                    onRowsPerPageChange={(value) => {
                      setLimit(value);
                      setPage(1);
                    }}
                    label="alerts"
                  />
                </Box>
              )}
            </TabPanel>
          ))}
        </TabPanels>
      </Tabs>

      <ConfirmActionModal
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleConfirmAction}
        title={confirmContent.title}
        description={confirmContent.description}
        confirmText={confirmContent.confirmText}
        cancelText={confirmContent.cancelText}
        confirmColorScheme={confirmContent.confirmColorScheme}
        icon={confirmContent.icon}
        details={
          confirmAction === "retry-all"
            ? [
                "All undelivered job alerts will be re-sent automatically.",
                "Jobs already being sent will not be duplicated.",
              ]
            : undefined
        }
      />
    </Box>
  );
}
