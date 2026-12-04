import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useAppToast } from "components/feedback";
import {
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  VStack,
  Text,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Icon,
  Tabs,
  TabList,
  Tab,
  Badge,
  IconButton,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Tag,
  TagLabel,
  TagCloseButton,
  Select,
} from "@chakra-ui/react";
import {
  FaSearch,
  FaRedo,
  FaTimes,
  FaFileCsv,
  FaMoneyBillWave,
  FaSlidersH,
  FaListAlt,
  FaUserCog,
  FaClock,
  FaMoneyCheckAlt,
  FaCheckCircle,
  FaBan,
  FaUndoAlt,
  FaWallet,
  FaShieldAlt,
} from "react-icons/fa";
import { MdFileDownload, MdArrowDropDown } from "react-icons/md";

import RefreshButton from "components/common/RefreshButton";

// Reusable TechnicianPayouts Components
import {
  TechnicianPayoutsTable,
  WithdrawalDetailsDrawer,
  PayoutReceiptModal,
  RecordBankTransferModal,
  ApproveWithdrawalModal,
  RejectWithdrawalModal,
  TechnicianProfileDrawer,
  PayoutSettingsModal,
  RevertPaidModal,
  FreezePayoutModal,
  TechnicianWalletDetailsCard,
  TechnicianSearchCombobox,
  SendMoneyModal,
  TechnicianWalletAdjustmentModal,
  PenaltyPolicyTab,
  WalletTransactionsTab,
} from "components/TechnicianPayouts";

import {
  generateWithdrawalsCsv,
  generateBulkBankCsv,
  downloadCsvFile,
} from "components/TechnicianPayouts/payoutExportUtils";

import Card from "components/Card/Card.js";
import CardBody from "components/Card/CardBody.js";

// API & Store
import { getWithdrawals } from "api/wallet";
import { useAppDispatch, useAppSelector } from "store/hooks";
import {
  fetchTechnicians as fetchTechniciansShared,
  selectTechnicians,
} from "store/slices/techniciansSlice";
import {
  fetchWalletSummary,
  fetchAutoPayoutSummary as fetchAutoPayoutSummaryThunk,
  selectWalletSummary,
  selectAutoPayoutSummary,
} from "store/slices/walletSlice";
import { selectIsOwner, selectRole } from "store/slices/authSlice";
import { isWalletAdjustmentEnabled } from "config/featureFlags";
import { ADMIN_FINANCE_EVENT } from "hooks/useAdminSocket";
import { useAdminLiveSync } from "hooks/useAdminLiveSync";

// Status tab definitions mapped to backend withdrawal statuses
const STATUS_TABS = [
  { id: "all", label: "All Withdrawals", status: "", countKey: "all", icon: FaListAlt },
  { id: "requested", label: "Pending Review", status: "requested,pending", countKey: "requested", icon: FaClock },
  { id: "approved", label: "Ready to Disburse", status: "approved", countKey: "approved", icon: FaMoneyCheckAlt },
  { id: "paid", label: "Paid & Settled", status: "paid", countKey: "paid", icon: FaCheckCircle },
  { id: "rejected", label: "Rejected / Cancelled", status: "rejected,cancelled", countKey: "rejected", icon: FaBan },
  { id: "failed", label: "Reverted / Failed", status: "failed", countKey: "failed", icon: FaUndoAlt },
];

export default function TechnicianPayouts() {
  const isDark = false;
  const toast = useAppToast();
  const dispatch = useAppDispatch();

  // Role permissions (Owner vs Admin)
  const reduxIsOwner = useAppSelector(selectIsOwner);
  const reduxRole = useAppSelector(selectRole);
  const [currentUser, setCurrentUser] = useState(null);

  // Redux Shared Data
  const reduxWalletSummary = useAppSelector(selectWalletSummary);
  const reduxAutoSummary = useAppSelector(selectAutoPayoutSummary);
  const rawTechnicians = useAppSelector(selectTechnicians);
  const techniciansList = useMemo(() => rawTechnicians || [], [rawTechnicians]);

  // Console Mode: "queue" (Disbursement Queue) vs "directory" (Technician Wallets & Liquidity)
  const [consoleMode, setConsoleMode] = useState("queue");

  // Local Component State
  const [withdrawals, setWithdrawals] = useState([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  // Selected Technician filter
  const [selectedTechFilter, setSelectedTechFilter] = useState("");

  // Tab & Filters State
  const [activeTabId, setActiveTabId] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [originFilter, setOriginFilter] = useState("");
  const [datePreset, setDatePreset] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  // Modal / Drawer Target Objects
  const [selectedDrawerId, setSelectedDrawerId] = useState(null);
  const [targetReceiptId, setTargetReceiptId] = useState(null);
  const [targetRecordTransfer, setTargetRecordTransfer] = useState(null);
  const [targetApprove, setTargetApprove] = useState(null);
  const [targetReject, setTargetReject] = useState(null);
  const [targetRevertPaid, setTargetRevertPaid] = useState(null);
  const [targetFreezeTech, setTargetFreezeTech] = useState(null);
  const [selectedProfileTechId, setSelectedProfileTechId] = useState(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isSendMoneyOpen, setIsSendMoneyOpen] = useState(false);
  const [sendMoneyInitialTechId, setSendMoneyInitialTechId] = useState("");
  const [isWalletAdjustmentOpen, setIsWalletAdjustmentOpen] = useState(false);
  const [walletAdjustmentInitialSource, setWalletAdjustmentInitialSource] = useState("bonus");
  const [walletAdjustmentInitialTechId, setWalletAdjustmentInitialTechId] = useState("");
  const [walletRefreshKey, setWalletRefreshKey] = useState(0);

  // 1. Load User from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem("user");
      if (stored) {
        setCurrentUser(JSON.parse(stored));
      }
    } catch (e) {
      console.warn("Could not parse current user:", e);
    }
  }, []);

  const isOwner = Boolean(
    reduxIsOwner ||
    currentUser?.role?.toLowerCase() === "owner" ||
    reduxRole === "owner"
  );

  // 2. Fetch Technicians for Send Money & Wallet Console dropdown
  useEffect(() => {
    dispatch(fetchTechniciansShared());
  }, [dispatch]);

  // 3. Fetch Platform Wallet Summary & Auto Payout Summary
  const refreshSummaries = useCallback(async () => {
    try {
      await Promise.all([
        dispatch(fetchWalletSummary({ force: true })).unwrap().catch((err) => console.warn("Wallet summary refresh warning:", err)),
        dispatch(fetchAutoPayoutSummaryThunk({ force: true })).unwrap().catch((err) => console.warn("Auto payout summary refresh warning:", err)),
      ]);
    } catch (err) {
      console.warn("Error refreshing summaries:", err);
    }
  }, [dispatch]);

  // 4. Fetch Withdrawals with Active Filters & Server-Side Pagination
  const fetchWithdrawalsList = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const activeTabObj = STATUS_TABS.find((t) => t.id === activeTabId);
      const params = {
        page,
        limit,
      };

      if (activeTabObj && activeTabObj.status) {
        params.status = activeTabObj.status;
      }
      if (selectedTechFilter) {
        params.technicianId = selectedTechFilter;
      }
      if (originFilter) {
        params.origin = originFilter;
      }
      if (datePreset) {
        params.preset = datePreset;
      }
      if (minAmount !== "" && Number.isFinite(Number(minAmount))) {
        params.minAmount = Number(minAmount);
      }
      if (maxAmount !== "" && Number.isFinite(Number(maxAmount))) {
        params.maxAmount = Number(maxAmount);
      }
      if (searchTerm.trim()) {
        const term = searchTerm.trim();
        params.search = term;
        if (term.length === 24 && /^[0-9a-fA-F]{24}$/.test(term)) {
          params.withdrawalId = term;
        } else if (term.toUpperCase().startsWith("UTR")) {
          params.utr = term;
        } else if (/^\d{10}$/.test(term)) {
          params.mobileNumber = term;
        }
      }

      const { data, error } = await getWithdrawals(params);

      if (error) {
        setLoadError(error);
        toast.error(error, { title: "Error Loading Withdrawals", duration: 4000, isClosable: true });
        setWithdrawals([]);
        setTotalRecords(0);
        setTotalPages(1);
      } else {
        setLoadError(null);
        const list = Array.isArray(data?.result)
          ? data.result
          : Array.isArray(data?.requests)
          ? data.requests
          : Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data)
          ? data
          : [];
        setWithdrawals(list);
        const totalCount = data?.total != null ? data.total : list.length;
        const calculatedPages = Math.ceil(totalCount / limit) || 1;
        setTotalRecords(totalCount);
        setTotalPages(data?.totalPages != null ? data.totalPages : calculatedPages);
      }
    } catch (err) {
      console.error("fetchWithdrawalsList error:", err);
      setLoadError(err);
      toast.error(err, { title: "Error Loading Withdrawals", duration: 4000, isClosable: true });
      setWithdrawals([]);
    } finally {
      setLoading(false);
    }
  }, [activeTabId, selectedTechFilter, originFilter, datePreset, minAmount, maxAmount, searchTerm, page, limit, toast]);

  // Initial and reactive load
  useEffect(() => {
    refreshSummaries();
  }, [refreshSummaries]);

  useEffect(() => {
    fetchWithdrawalsList();
  }, [fetchWithdrawalsList]);

  useAdminLiveSync(
    [ADMIN_FINANCE_EVENT],
    () => {
      refreshSummaries();
      fetchWithdrawalsList();
      dispatch(fetchTechniciansShared({ force: true }));
    },
    { debounceMs: 500 }
  );

  // Handle Tab Click
  const handleTabSelect = (tabId) => {
    setActiveTabId(tabId);
    setPage(1);
  };

  // Reset Filters
  const handleResetFilters = () => {
    setSearchTerm("");
    setSelectedTechFilter("");
    setOriginFilter("");
    setDatePreset("");
    setMinAmount("");
    setMaxAmount("");
    setPage(1);
  };

  const handleOpenSendMoney = (techOrId) => {
    const id =
      typeof techOrId === "string"
        ? techOrId
        : techOrId?._id || techOrId?.id || techOrId?.technicianId || "";
    setSendMoneyInitialTechId(id || selectedTechFilter || "");
    setIsSendMoneyOpen(true);
  };

  const handleOpenWalletAdjustment = (source = "bonus", technicianId = "") => {
    setWalletAdjustmentInitialSource(source);
    setWalletAdjustmentInitialTechId(technicianId || "");
    setIsWalletAdjustmentOpen(true);
  };

  const handleSendMoneySuccess = () => {
    const alreadyShowingAll =
      consoleMode === "queue" && activeTabId === "all" && page === 1;

    setConsoleMode("queue");
    setActiveTabId("all");
    setPage(1);
    setWalletRefreshKey((key) => key + 1);
    refreshSummaries();
    dispatch(fetchTechniciansShared({ force: true }));

    // When tab/page change, the effect refetches with the new values. If the
    // queue is already on "All Withdrawals", refresh it explicitly instead.
    if (alreadyShowingAll) {
      fetchWithdrawalsList();
    }
  };

  // Trigger Refresh
  const handleRefreshAll = async () => {
    setRefreshing(true);
    try {
      await Promise.all([refreshSummaries(), fetchWithdrawalsList()]);
      toast({
        title: "Data Refreshed",
        description: "Updated withdrawal requests and platform wallet summaries.",
        status: "info",
        duration: 2000,
        isClosable: true,
      });
    } finally {
      setRefreshing(false);
    }
  };

  // Export handlers
  const handleExportAll = () => {
    try {
      if (!withdrawals || withdrawals.length === 0) {
        toast({
          title: "No Data to Export",
          description: "There are no withdrawal records to export for the current filters.",
          status: "warning",
          duration: 3000,
          isClosable: true,
        });
        return;
      }
      const csv = generateWithdrawalsCsv(withdrawals);
      const filename = `RightTouch_Payouts_${activeTabId}_${new Date().toISOString().slice(0, 10)}.csv`;
      downloadCsvFile(csv, filename);
      toast({
        title: "Export Successful",
        description: `Exported ${withdrawals.length} records to ${filename}`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (err) {
      toast.error(err, { title: "Export Failed", duration: 4000, isClosable: true });
    }
  };

  const handleExportBankBatch = () => {
    try {
      const approvedOnly = withdrawals.filter((w) => String(w.status).toLowerCase() === "approved");
      if (approvedOnly.length === 0) {
        toast({
          title: "No Approved Records",
          description: "Bank batch export requires records with 'Approved' status.",
          status: "warning",
          duration: 3000,
          isClosable: true,
        });
        return;
      }
      const csv = generateBulkBankCsv(approvedOnly);
      const filename = `RightTouch_BankBatch_Upload_${new Date().toISOString().slice(0, 10)}.csv`;
      downloadCsvFile(csv, filename);
      toast({
        title: "Batch File Exported",
        description: `Exported ${approvedOnly.length} approved payments ready for bank upload.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (err) {
      toast.error(err, { title: "Batch Export Failed", duration: 4000, isClosable: true });
    }
  };

  // Calculate live counts for each tab
  const tabCounts = useMemo(() => {
    const withdrawalsData = reduxWalletSummary?.withdrawals || reduxWalletSummary?.result?.withdrawals || {};
    const autoSummary = reduxAutoSummary?.result || reduxAutoSummary || {};

    const pending =
      withdrawalsData?.pending?.count ??
      withdrawalsData?.requested?.count ??
      autoSummary?.pendingApprovalCount ??
      0;

    const approved =
      withdrawalsData?.approved?.count ??
      autoSummary?.approvedAwaitingTransferCount ??
      0;

    const paid =
      withdrawalsData?.paid?.count ??
      autoSummary?.allTimePaidCount ??
      0;

    const rejected =
      withdrawalsData?.rejected?.count ??
      withdrawalsData?.cancelled?.count ??
      0;

    const failed =
      withdrawalsData?.failed?.count ??
      withdrawalsData?.reverted?.count ??
      0;

    return {
      all: totalRecords,
      requested: pending,
      approved: approved,
      paid: paid,
      rejected: rejected,
      failed: failed,
    };
  }, [reduxWalletSummary, reduxAutoSummary, totalRecords]);

  // Selected tech object for active filter chip display
  const selectedTechObj = useMemo(() => {
    if (!selectedTechFilter) return null;
    return techniciansList.find((t) => String(t._id || t.id || t.technicianId) === String(selectedTechFilter));
  }, [selectedTechFilter, techniciansList]);

  const selectedTechDisplayName = useMemo(() => {
    if (!selectedTechObj) return "";
    return (
      selectedTechObj.name ||
      (selectedTechObj.userId?.fname ? `${selectedTechObj.userId.fname} ${selectedTechObj.userId.lname || ""}`.trim() : "") ||
      selectedTechObj.fname ||
      "Technician"
    );
  }, [selectedTechObj]);

  const containerCardStyle = {
    bg: isDark ? "gray.850" : "white",
    borderRadius: "20px",
    border: "1px solid",
    borderColor: isDark ? "gray.800" : "gray.100",
    boxShadow: isDark
      ? "0 8px 30px -4px rgba(0, 0, 0, 0.5)"
      : "0 4px 24px -2px rgba(0, 0, 0, 0.05), 0 2px 8px -1px rgba(0, 0, 0, 0.02)",
    overflow: "hidden",
  };

  return (
    <Box pt={0} px={0} pb="40px">
      <VStack spacing={6} align="stretch">
        {/* ================= 1. PAGE HEADER ================= */}
        <Flex
          direction={{ base: "column", lg: "row" }}
          justify="space-between"
          align={{ base: "flex-start", lg: "center" }}
          gap={4}
        >
          <Box>
            <Heading as="h1" size="lg" fontWeight="900" letterSpacing="-0.5px" color={isDark ? "white" : "gray.850"}>
              Pay to Technician
            </Heading>
          </Box>

          {/* Header Action Buttons */}
          <HStack spacing={3} flexWrap="wrap">
            {/* Payout Policy & Limits Modal Button */}
            {isOwner && (
              <Button
                size="sm"
                variant="outline"
                borderRadius="10px"
                fontWeight="700"
                leftIcon={<FaSlidersH size={13} />}
                onClick={() => setIsSettingsOpen(true)}
              >
                Withdrawal Limits & Policy
              </Button>
            )}

            {isOwner && isWalletAdjustmentEnabled() && (
              <Button
                size="sm"
                variant="outline"
                borderRadius="10px"
                fontWeight="700"
                colorScheme="teal"
                leftIcon={<FaWallet size={13} />}
                onClick={() => handleOpenWalletAdjustment("bonus")}
              >
                Wallet Adjustment
              </Button>
            )}

            {/* Export Menu */}
            <Menu placement="bottom-end">
              <MenuButton
                as={Button}
                size="sm"
                variant="outline"
                fontWeight="700"
                leftIcon={<MdFileDownload size={18} />}
                rightIcon={<MdArrowDropDown />}
                borderRadius="10px"
              >
                Export
              </MenuButton>
              <MenuList fontSize="xs" shadow="xl" borderRadius="12px" py={1.5} minW="220px">
                <MenuItem icon={<FaFileCsv color="#008080" size={14} />} onClick={handleExportAll}>
                  Export Filtered CSV ({withdrawals.length} records)
                </MenuItem>
                <MenuItem icon={<FaMoneyBillWave color="#2B6CB0" size={14} />} onClick={handleExportBankBatch}>
                  Export Bank Batch File (Approved Only)
                </MenuItem>
              </MenuList>
            </Menu>

            {/* Refresh Button */}
            <RefreshButton
              isLoading={refreshing}
              onClick={handleRefreshAll}
              aria-label="Refresh payouts"
            />
          </HStack>
        </Flex>

        {/* ================= 2. CONSOLE MODE SWITCHER ================= */}
        <Box
          position={{ base: "static", md: "sticky" }}
          top={{ base: "0", md: "64px" }}
          zIndex="900"
          bg="gray.50"
          pt={{ base: 1, md: 2 }}
          pb={{ base: 2, md: 3 }}
        >
        <HStack
          spacing={2}
          p={1.5}
          bg={isDark ? "gray.800" : "gray.100"}
          borderRadius="14px"
          w="fit-content"
          border="1px solid"
          borderColor={isDark ? "gray.700" : "gray.200"}
          boxShadow="sm"
        >
          <Button
            size="sm"
            borderRadius="10px"
            variant={consoleMode === "queue" ? "solid" : "ghost"}
            colorScheme={consoleMode === "queue" ? "teal" : "gray"}
            leftIcon={<FaListAlt />}
            onClick={() => setConsoleMode("queue")}
            fontWeight="800"
            fontSize="xs"
            px={4}
          >
            <HStack spacing={2}>
              <Text>Payout Requests</Text>
              <Badge
                borderRadius="full"
                px={2}
                py={0.5}
                fontSize="3xs"
                bg={consoleMode === "queue" ? "whiteAlpha.300" : isDark ? "gray.700" : "gray.200"}
                color={consoleMode === "queue" ? "white" : isDark ? "gray.200" : "gray.700"}
              >
                {totalRecords}
              </Badge>
            </HStack>
          </Button>
          <Button
            size="sm"
            borderRadius="10px"
            variant={consoleMode === "directory" ? "solid" : "ghost"}
            colorScheme={consoleMode === "directory" ? "teal" : "gray"}
            leftIcon={<FaUserCog />}
            onClick={() => setConsoleMode("directory")}
            fontWeight="800"
            fontSize="xs"
            px={4}
          >
            <HStack spacing={2}>
              <Text>Technician Wallets</Text>
              <Badge
                borderRadius="full"
                px={2}
                py={0.5}
                fontSize="3xs"
                bg={consoleMode === "directory" ? "whiteAlpha.300" : isDark ? "gray.700" : "gray.200"}
                color={consoleMode === "directory" ? "white" : isDark ? "gray.200" : "gray.700"}
              >
                {techniciansList.length}
              </Badge>
            </HStack>
          </Button>
          <Button
            size="sm"
            borderRadius="10px"
            variant={consoleMode === "transactions" ? "solid" : "ghost"}
            colorScheme={consoleMode === "transactions" ? "teal" : "gray"}
            leftIcon={<FaWallet />}
            onClick={() => setConsoleMode("transactions")}
            fontWeight="800"
            fontSize="xs"
            px={4}
          >
            <HStack spacing={2}>
              <Text>Transaction Records</Text>
            </HStack>
          </Button>
          {isOwner && (
            <Button
              size="sm"
              borderRadius="10px"
              variant={consoleMode === "penalty" ? "solid" : "ghost"}
              colorScheme={consoleMode === "penalty" ? "teal" : "gray"}
              leftIcon={<FaShieldAlt />}
              onClick={() => setConsoleMode("penalty")}
              fontWeight="800"
              fontSize="xs"
              px={4}
            >
              <HStack spacing={2}>
                <Text>Penalty & Policy</Text>
              </HStack>
            </Button>
          )}
        </HStack>
        </Box>

        {/* ================= MODE A: DISBURSEMENT QUEUE ================= */}
        {consoleMode === "queue" && (
          <VStack spacing={6} align="stretch">
            {/* MAIN CONTENT CARD */}
            <Card {...containerCardStyle}>
              <CardBody p={{ base: "16px", md: "24px" }}>
                <VStack spacing={5} align="stretch">
                  {/* STATUS TABS WITH LIVE COUNTERS */}
                  <Tabs
                    variant="soft-rounded"
                    colorScheme="teal"
                    index={STATUS_TABS.findIndex((t) => t.id === activeTabId)}
                    onChange={(idx) => handleTabSelect(STATUS_TABS[idx].id)}
                    overflowX="auto"
                    pb={1}
                  >
                    <TabList gap={2} flexWrap="nowrap">
                      {STATUS_TABS.map((tab) => {
                        const count = tabCounts[tab.countKey];
                        const isSelected = activeTabId === tab.id;
                        return (
                          <Tab
                            key={tab.id}
                            fontSize="xs"
                            fontWeight="800"
                            borderRadius="full"
                            px={4}
                            py={2}
                            whiteSpace="nowrap"
                            _selected={{
                              bg: "teal.600",
                              color: "white",
                              boxShadow: "0 2px 8px rgba(0, 128, 128, 0.35)",
                            }}
                          >
                            <HStack spacing={1.5}>
                              {tab.icon && <Icon as={tab.icon} boxSize={3} />}
                              <Text>{tab.label}</Text>
                              {count !== undefined && count > 0 && (
                                <Badge
                                  borderRadius="full"
                                  px={2}
                                  py={0.5}
                                  fontSize="2xs"
                                  bg={isSelected ? "whiteAlpha.300" : isDark ? "gray.700" : "gray.200"}
                                  color={isSelected ? "white" : isDark ? "gray.200" : "gray.700"}
                                >
                                  {count}
                                </Badge>
                              )}
                            </HStack>
                          </Tab>
                        );
                      })}
                    </TabList>
                  </Tabs>

                  {/* FILTERS TOOLBAR */}
                  <VStack spacing={3} align="stretch">
                    <Flex
                      direction={{ base: "column", md: "row" }}
                      gap={3}
                      align={{ base: "stretch", md: "center" }}
                      justify="space-between"
                      bg={isDark ? "gray.800" : "gray.50"}
                      p={3}
                      borderRadius="14px"
                      border="1px solid"
                      borderColor={isDark ? "gray.700" : "gray.200"}
                    >
                      <HStack spacing={3} flex={1} flexWrap="wrap">
                        {/* Search Input with Clear Button */}
                        <InputGroup size="sm" maxW={{ base: "full", md: "360px" }}>
                          <InputLeftElement pointerEvents="none">
                            <Icon as={FaSearch} color="gray.400" />
                          </InputLeftElement>
                          <Input
                            borderRadius="10px"
                            placeholder="Search by Tech, Mobile, ID, or UTR..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            bg={isDark ? "gray.900" : "white"}
                            fontWeight="600"
                            fontSize="xs"
                          />
                          {searchTerm && (
                            <InputRightElement>
                              <IconButton
                                size="2xs"
                                icon={<FaTimes />}
                                variant="ghost"
                                aria-label="Clear Search"
                                onClick={() => setSearchTerm("")}
                              />
                            </InputRightElement>
                          )}
                        </InputGroup>

                        {/* Technician Filter */}
                        <TechnicianSearchCombobox
                          technicians={techniciansList}
                          selectedTechId={selectedTechFilter}
                          onSelect={(id) => {
                            setSelectedTechFilter(id);
                            setPage(1);
                          }}
                          allowAll={true}
                          allLabel="All Technicians"
                          placeholder="All Technicians"
                          isDark={isDark}
                          width={{ base: "full", sm: "260px" }}
                        />

                        <Select
                          size="sm"
                          maxW={{ base: "full", sm: "170px" }}
                          borderRadius="10px"
                          value={originFilter}
                          onChange={(e) => {
                            setOriginFilter(e.target.value);
                            setPage(1);
                          }}
                          bg={isDark ? "gray.900" : "white"}
                          fontSize="xs"
                          fontWeight="600"
                        >
                          <option value="">All Sources</option>
                          <option value="technician_request">Technician Request</option>
                          <option value="admin_direct">Admin Direct</option>
                        </Select>

                        <Select
                          size="sm"
                          maxW={{ base: "full", sm: "160px" }}
                          borderRadius="10px"
                          value={datePreset}
                          onChange={(e) => {
                            setDatePreset(e.target.value);
                            setPage(1);
                          }}
                          bg={isDark ? "gray.900" : "white"}
                          fontSize="xs"
                          fontWeight="600"
                        >
                          <option value="">All Dates</option>
                          <option value="today">Today</option>
                          <option value="last7days">Last 7 days</option>
                          <option value="last30days">Last 30 days</option>
                          <option value="thismonth">This month</option>
                          <option value="lastmonth">Last month</option>
                        </Select>

                        <Input
                          size="sm"
                          type="number"
                          min="0"
                          placeholder="Min ₹"
                          value={minAmount}
                          onChange={(e) => {
                            setMinAmount(e.target.value);
                            setPage(1);
                          }}
                          maxW={{ base: "full", sm: "110px" }}
                          borderRadius="10px"
                          bg={isDark ? "gray.900" : "white"}
                          fontSize="xs"
                          fontWeight="600"
                        />
                        <Input
                          size="sm"
                          type="number"
                          min="0"
                          placeholder="Max ₹"
                          value={maxAmount}
                          onChange={(e) => {
                            setMaxAmount(e.target.value);
                            setPage(1);
                          }}
                          maxW={{ base: "full", sm: "110px" }}
                          borderRadius="10px"
                          bg={isDark ? "gray.900" : "white"}
                          fontSize="xs"
                          fontWeight="600"
                        />
                      </HStack>

                      {/* Reset Filters Button */}
                      {(searchTerm || selectedTechFilter || originFilter || datePreset || minAmount || maxAmount) && (
                        <Button
                          size="xs"
                          variant="ghost"
                          colorScheme="red"
                          leftIcon={<FaRedo />}
                          onClick={handleResetFilters}
                          borderRadius="8px"
                        >
                          Reset Filters
                        </Button>
                      )}
                    </Flex>

                    {/* Active Filter Chips */}
                    {(searchTerm || selectedTechFilter || originFilter || datePreset || minAmount || maxAmount) && (
                      <HStack spacing={2} flexWrap="wrap" px={1}>
                        <Text fontSize="xs" color="gray.500" fontWeight="600">
                          Active Filters:
                        </Text>
                        {searchTerm && (
                          <Tag size="sm" borderRadius="full" variant="subtle" colorScheme="teal">
                            <TagLabel>Search: &quot;{searchTerm}&quot;</TagLabel>
                            <TagCloseButton onClick={() => setSearchTerm("")} />
                          </Tag>
                        )}
                        {selectedTechFilter && (
                          <Tag size="sm" borderRadius="full" variant="subtle" colorScheme="blue">
                            <TagLabel>Technician: {selectedTechDisplayName}</TagLabel>
                            <TagCloseButton onClick={() => setSelectedTechFilter("")} />
                          </Tag>
                        )}
                        {originFilter && (
                          <Tag size="sm" borderRadius="full" variant="subtle" colorScheme="purple">
                            <TagLabel>Source: {originFilter === "admin_direct" ? "Admin Direct" : "Technician Request"}</TagLabel>
                            <TagCloseButton onClick={() => setOriginFilter("")} />
                          </Tag>
                        )}
                        {datePreset && (
                          <Tag size="sm" borderRadius="full" variant="subtle" colorScheme="orange">
                            <TagLabel>Date: {datePreset}</TagLabel>
                            <TagCloseButton onClick={() => setDatePreset("")} />
                          </Tag>
                        )}
                        {(minAmount || maxAmount) && (
                          <Tag size="sm" borderRadius="full" variant="subtle" colorScheme="green">
                            <TagLabel>Amount: ₹{minAmount || 0} - ₹{maxAmount || "∞"}</TagLabel>
                            <TagCloseButton onClick={() => { setMinAmount(""); setMaxAmount(""); }} />
                          </Tag>
                        )}
                      </HStack>
                    )}
                  </VStack>

                  {/* TABLE */}
                  <TechnicianPayoutsTable
                    withdrawals={withdrawals}
                    loading={loading}
                    error={loadError}
                    page={page}
                    totalPages={totalPages}
                    total={totalRecords}
                    limit={limit}
                    isOwner={isOwner}
                    onPageChange={(p) => setPage(p)}
                    onLimitChange={(l) => {
                      setLimit(l);
                      setPage(1);
                    }}
                    onViewDetails={(item) => setSelectedDrawerId(item._id || item.withdrawalId)}
                    onViewReceipt={(item) => setTargetReceiptId(item._id || item.withdrawalId)}
                    onRecordTransfer={(item) => setTargetRecordTransfer(item)}
                    onApprove={(item) => setTargetApprove(item)}
                    onReject={(item) => setTargetReject(item)}
                    onCancel={(item) => setTargetReject(item)}
                    onViewTechnician={(techId) => setSelectedProfileTechId(techId)}
                    onRevertPaid={(item) => setTargetRevertPaid(item)}
                    onFreezeTechnician={(tech) => setTargetFreezeTech(tech)}
                    onRetry={fetchWithdrawalsList}
                    onResetFilters={handleResetFilters}
                  />
                </VStack>
              </CardBody>
            </Card>
          </VStack>
        )}

        {/* ================= MODE B: TECHNICIAN WALLETS DIRECTORY ================= */}
        {consoleMode === "directory" && (
          <TechnicianWalletDetailsCard
            technicians={techniciansList}
            selectedTechId={selectedTechFilter}
            refreshKey={walletRefreshKey}
            onSelectTechnician={(id) => setSelectedTechFilter(id)}
            onOpenFreeze={(tech) => setTargetFreezeTech(tech)}
            onOpenSendMoney={(tech) => handleOpenSendMoney(tech)}
            onFilterTableByTech={(id) => {
              setSelectedTechFilter(id);
              setConsoleMode("queue");
            }}
          />
        )}

        {/* ================= MODE C: TRANSACTION RECORDS ================= */}
        {consoleMode === "transactions" && (
          <Card {...containerCardStyle}>
            <CardBody p={{ base: "16px", md: "24px" }}>
              <WalletTransactionsTab />
            </CardBody>
          </Card>
        )}

        {/* ================= MODE D: PENALTY & POLICY ================= */}
        {consoleMode === "penalty" && isOwner && (
          <PenaltyPolicyTab
            technicians={techniciansList}
            isOwner={isOwner}
            onRecordManualPenalty={(techId) =>
              handleOpenWalletAdjustment("penalty", techId)
            }
            onChanged={refreshSummaries}
          />
        )}
      </VStack>

      {/* ================= MODALS & DRAWERS ================= */}

      {/* Technician Profile & Liquidity 360° Drawer */}
      <TechnicianProfileDrawer
        isOpen={!!selectedProfileTechId}
        onClose={() => setSelectedProfileTechId(null)}
        technicianId={selectedProfileTechId}
        onOpenFreeze={(tech) => setTargetFreezeTech(tech)}
        onOpenSendMoney={(tech) => {
          setSelectedProfileTechId(null);
          handleOpenSendMoney(tech);
        }}
        onViewReceipt={(id) => setTargetReceiptId(id)}
        onViewWithdrawalDetails={(id) => setSelectedDrawerId(id)}
      />

      {/* Details Slide-out Drawer */}
      <WithdrawalDetailsDrawer
        isOpen={!!selectedDrawerId}
        onClose={() => setSelectedDrawerId(null)}
        withdrawalId={selectedDrawerId}
        currentUser={currentUser}
        isOwner={isOwner}
        onOpenRecordTransfer={(item) => setTargetRecordTransfer(item)}
        onOpenApprove={(item) => setTargetApprove(item)}
        onOpenReject={(item) => setTargetReject(item)}
        onOpenCancel={(item) => setTargetReject(item)}
        onViewReceipt={(item) => setTargetReceiptId(item.withdrawalId || item._id)}
        onOpenTechnicianProfile={(techId) => setSelectedProfileTechId(techId)}
        onRevertPaid={(item) => setTargetRevertPaid(item)}
      />

      {/* Official Payout Receipt Modal */}
      {targetReceiptId && (
        <PayoutReceiptModal
          isOpen={!!targetReceiptId}
          onClose={() => setTargetReceiptId(null)}
          withdrawalId={targetReceiptId}
        />
      )}

      {/* Record Bank Transfer (Mark Paid) Modal */}
      {targetRecordTransfer && (
        <RecordBankTransferModal
          isOpen={!!targetRecordTransfer}
          onClose={() => setTargetRecordTransfer(null)}
          withdrawal={targetRecordTransfer}
          onSuccess={() => {
            fetchWithdrawalsList();
            refreshSummaries();
          }}
        />
      )}

      {/* Approve Withdrawal Modal */}
      {targetApprove && (
        <ApproveWithdrawalModal
          isOpen={!!targetApprove}
          onClose={() => setTargetApprove(null)}
          withdrawal={targetApprove}
          currentUser={currentUser}
          onSuccess={() => {
            fetchWithdrawalsList();
            refreshSummaries();
          }}
        />
      )}

      {/* Reject Withdrawal Modal */}
      {targetReject && (
        <RejectWithdrawalModal
          isOpen={!!targetReject}
          onClose={() => setTargetReject(null)}
          withdrawal={targetReject}
          mode="cancel"
          onSuccess={() => {
            fetchWithdrawalsList();
            refreshSummaries();
          }}
        />
      )}

      {/* Revert Paid Modal (Owner Only) */}
      {targetRevertPaid && (
        <RevertPaidModal
          isOpen={!!targetRevertPaid}
          onClose={() => setTargetRevertPaid(null)}
          withdrawal={targetRevertPaid}
          currentUser={currentUser}
          onSuccess={() => {
            fetchWithdrawalsList();
            refreshSummaries();
          }}
        />
      )}

      {/* Freeze / Unfreeze Payouts Modal */}
      {targetFreezeTech && (
        <FreezePayoutModal
          isOpen={!!targetFreezeTech}
          onClose={() => setTargetFreezeTech(null)}
          technician={targetFreezeTech}
          onSuccess={() => {
            fetchWithdrawalsList();
            refreshSummaries();
          }}
        />
      )}

      {/* Direct Admin Payout Modal */}
      {isSendMoneyOpen && (
        <SendMoneyModal
          isOpen={isSendMoneyOpen}
          onClose={() => setIsSendMoneyOpen(false)}
          technicians={techniciansList}
          initialTechnicianId={sendMoneyInitialTechId}
          onSuccess={handleSendMoneySuccess}
        />
      )}

      {/* Manual Technician Wallet Adjustment Modal */}
      {isWalletAdjustmentOpen && (
        <TechnicianWalletAdjustmentModal
          isOpen={isWalletAdjustmentOpen}
          onClose={() => {
            setIsWalletAdjustmentOpen(false);
            setWalletAdjustmentInitialSource("bonus");
            setWalletAdjustmentInitialTechId("");
          }}
          technicians={techniciansList}
          initialTechnicianId={walletAdjustmentInitialTechId}
          initialSource={walletAdjustmentInitialSource}
          isOwner={isOwner}
          onSuccess={() => {
            setWalletRefreshKey((key) => key + 1);
            refreshSummaries();
            dispatch(fetchTechniciansShared({ force: true }));
          }}
        />
      )}

      {/* Global Payout Policy & Limits Modal */}
      {isSettingsOpen && (
        <PayoutSettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          isOwner={isOwner}
          onSuccess={() => {
            refreshSummaries();
          }}
        />
      )}
    </Box>
  );
}
