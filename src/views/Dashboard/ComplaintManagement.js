import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Box,
  Flex,
  Text,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Select,
  SimpleGrid,
  Heading,
  VStack,
  HStack,
  Center,
  Spinner,
  Textarea,
  Image,
  Icon,
  Tag,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Drawer,
  DrawerOverlay,
  DrawerContent,
  DrawerHeader,
  DrawerCloseButton,
  DrawerBody,
  DrawerFooter,
  useColorMode,
  Alert,
  AlertIcon,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  Tooltip,
  Avatar,
  Divider,
} from "@chakra-ui/react";
import {
  FaSearch,
  FaUser,
  FaUserTie,
  FaShieldAlt,
  FaTools,
  FaBoxOpen,
  FaCalendarAlt,
  FaMoneyBillWave,
  FaExclamationTriangle,
  FaCheckCircle,
  FaClock,
  FaTimes,
  FaCopy,
  FaCheck,
  FaHistory,
  FaLock,
  FaEye,
  FaRedoAlt,
} from "react-icons/fa";
import {
  MdReportProblem,
  MdGavel,
  MdPriceCheck,
  MdOutlineAssignmentTurnedIn,
} from "react-icons/md";
import { useAppToast, ErrorState } from "components/feedback";
import RefreshButton from "components/common/RefreshButton";
import StatusBadge from "components/common/StatusBadge";
import Card from "components/Card/Card.js";
import { TableSkeleton, KpiCard, PageHeader } from "components/common";
import ConfirmActionModal from "components/common/ConfirmActionModal";
import TablePagination from "components/common/TablePagination";
import {
  listComplaints,
  getComplaintDetail,
  rejectComplaint,
  updateComplaintStatus,
  recommendPenaltyReversal,
  approvePenaltyReversal,
  rejectPenaltyReversal,
  recommendPenalty,
  applyPenaltyDirect,
  approvePenalty,
  rejectPenalty,
  waivePenalty,
  listRefunds,
  verifyRefund,
  approveRefund,
  rejectRefund,
  executeRefund,
  retryRefund,
  recordComplaintManualRefund,
  addComplaintNote,
  requestComplaintInfo,
  decideAppeal,
  reopenComplaint,
  assignComplaint,
} from "api/refundsComplaints";
import { listPrivilegedUsers } from "api/adminUsers";
import { useAppSelector } from "store/hooks";
import { ADMIN_COMPLAINT_EVENT, ADMIN_FINANCE_EVENT } from "hooks/useAdminSocket";
import { useAdminLiveSync } from "hooks/useAdminLiveSync";

const formatINR = (val) => {
  const num = parseFloat(val || 0);
  if (isNaN(num)) return "₹0.00";
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDate = (val) => {
  if (!val) return "—";
  try {
    const d = new Date(val);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
};

const apiData = (res) => {
  if (res?.error) {
    const error = new Error(res.error);
    error.errorInfo = res.errorInfo;
    throw error;
  }
  return res?.data;
};

export default function ComplaintManagement() {
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";
  const toast = useAppToast();

  const user = useAppSelector((s) => s.auth?.user);
  const roleFromStore = useAppSelector((s) => s.auth?.role);
  const rawRole = String(user?.role || roleFromStore || "").toLowerCase();
  const isOwner = rawRole === "owner";
  const hasPerm = (actionKey) => {
    if (isOwner) return true;
    if (rawRole !== "admin") return false;
    const mod = user?.adminPermissions?.complaints;
    return Boolean(mod?.enabled && Array.isArray(mod.actions) && mod.actions.includes(actionKey));
  };
  const canManageComplaints = hasPerm("manage_complaints");
  const canAdjudicatePenalties = hasPerm("adjudicate_penalties");
  const canRecordManualRefund = hasPerm("record_manual_refund");
  const canApproveRefund = isOwner || rawRole === "finance_approver";

  const [activeTab, setActiveTab] = useState(0);
  const [complaints, setComplaints] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [complaintsError, setComplaintsError] = useState(null);
  const [refundsError, setRefundsError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(15);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });
  const [tabSummary, setTabSummary] = useState(null);
  const [copiedKey, setCopiedKey] = useState("");

  // Drawer detail state
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [adminTeam, setAdminTeam] = useState([]);
  const [assignedAdminId, setAssignedAdminId] = useState("");

  // Action state in drawer
  const [resolutionNote, setResolutionNote] = useState("");
  const [faultParty, setFaultParty] = useState("technician");
  const [reversalAmount, setReversalAmount] = useState("");
  const [reversalNote, setReversalNote] = useState("");
  const [penaltyAmount, setPenaltyAmount] = useState("");
  const [penaltyReason, setPenaltyReason] = useState("");
  const [penaltyNote, setPenaltyNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Manual refund modal
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [isRefundSubmitting, setIsRefundSubmitting] = useState(false);
  const [refundForm, setRefundForm] = useState({
    amount: "",
    faultParty: "technician",
    destinationType: "bank",
    accountName: "",
    accountNumber: "",
    ifscCode: "",
    vpa: "",
    utr: "",
    payoutMode: "NEFT",
    proofUrl: "",
    transferDate: "",
    note: "",
  });

  // Evidence Image Modal
  const [previewImage, setPreviewImage] = useState(null);

  // Confirmation modal
  const [confirmModalData, setConfirmModalData] = useState({
    isOpen: false,
    title: "",
    description: "",
    confirmText: "Confirm",
    confirmColorScheme: "teal",
    icon: MdGavel,
    onConfirm: null,
  });

  const copyToClipboard = (text, key, label = "Item") => {
    if (!text) return;
    navigator.clipboard?.writeText(String(text).trim());
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 2000);
    toast({
      title: `${label} copied`,
      description: String(text).trim(),
      status: "info",
      duration: 1800,
      isClosable: true,
    });
  };

  const activeTabFilter = useMemo(() => {
    switch (activeTab) {
      case 1:
        return { bookingType: "service" };
      case 2:
        return { bookingType: "product" };
      case 3:
        return { faultParty: "technician" };
      case 4:
        return { faultParty: "customer" };
      case 6:
        return { penaltyOnly: true };
      default:
        return {};
    }
  }, [activeTab]);

  // Fetch Complaints
  const fetchComplaintsData = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setIsLoading(true);
      setComplaintsError(null);
      const baseParams = {
        status: statusFilter === "all" ? "all" : statusFilter,
        search: debouncedSearch || undefined,
      };
      const requests = [];

      if (activeTab !== 5) {
        requests.push(
          listComplaints({
            ...baseParams,
            ...activeTabFilter,
            page: currentPage,
            limit: itemsPerPage,
          })
        );
      }
      if (activeTab !== 0) {
        requests.push(
          listComplaints({ ...baseParams, page: 1, limit: 1 })
        );
      }

      const responses = await Promise.all(requests);
      let listIndex = 0;

      if (activeTab !== 5) {
        const data = apiData(responses[listIndex++]) || {};
        const result = data.result || {};
        const reports = Array.isArray(result.reports)
          ? result.reports
          : Array.isArray(data.reports)
          ? data.reports
          : [];
        setComplaints(reports);
        const meta = data.pagination || result.pagination || {};
        setPagination({
          page: meta.page || currentPage,
          limit: meta.limit || itemsPerPage,
          total: meta.total ?? reports.length,
          totalPages: meta.totalPages || 1,
        });
      }

      if (activeTab !== 0) {
        const overview = apiData(responses[listIndex]) || {};
        setTabSummary(overview.result?.summary || null);
      } else {
        const data = apiData(responses[0]) || {};
        setTabSummary(data.result?.summary || null);
      }
    } catch (err) {
      console.error("Failed to fetch complaints:", err);
      setComplaintsError(err);
      toast.error(err, { title: "Failed to load complaints" });
    } finally {
      if (!quiet) setIsLoading(false);
    }
  }, [
    activeTab,
    activeTabFilter,
    currentPage,
    debouncedSearch,
    itemsPerPage,
    statusFilter,
    toast,
  ]);

  // Fetch Refunds
  const fetchRefundsData = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setIsLoading(true);
      setRefundsError(null);
      const res = await listRefunds();
      const data = apiData(res) || {};
      const list =
        data.result?.refunds ||
        data.refunds ||
        data.items ||
        (Array.isArray(data.result) ? data.result : []);
      setRefunds(list);
    } catch (err) {
      console.error("Failed to fetch refunds:", err);
      setRefundsError(err);
      toast.error(err, { title: "Failed to load refunds" });
    } finally {
      if (!quiet) setIsLoading(false);
    }
  }, [toast]);

  const loadAllData = useCallback(async (quiet = false) => {
    await Promise.all([fetchComplaintsData(quiet), fetchRefundsData(quiet)]);
  }, [fetchComplaintsData, fetchRefundsData]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = apiData(await listPrivilegedUsers()) || {};
        const users = data.result || data.users || [];
        if (!cancelled) {
          setAdminTeam(
            users.filter((u) =>
              ["admin", "owner"].includes(String(u.role || "").toLowerCase())
            )
          );
        }
      } catch {
        if (!cancelled) setAdminTeam([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (searchTerm === debouncedSearch) return undefined;
    const timeout = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(timeout);
  }, [searchTerm, debouncedSearch]);

  useAdminLiveSync(
    [ADMIN_COMPLAINT_EVENT, ADMIN_FINANCE_EVENT],
    () => {
      loadAllData(true);
    },
    { debounceMs: 450 }
  );

  const handleManualRefresh = async () => {
    try {
      setIsRefreshing(true);
      await loadAllData(true);
      toast({
        title: "Complaints & Reports refreshed",
        description: "Latest dispute records and resolution states loaded.",
        status: "success",
        duration: 2000,
        isClosable: true,
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const tabCounts = useMemo(() => {
    const byBookingType = tabSummary?.byBookingType || {};
    const byFaultParty = tabSummary?.byFaultParty || {};
    const total = tabSummary?.total ?? complaints.length;
    return {
      all: total,
      services: Math.max(0, total - (byBookingType.product || 0)),
      products: byBookingType.product || 0,
      technicians: byFaultParty.technician || 0,
      customers: byFaultParty.customer || 0,
      penalties: tabSummary?.penaltyCount || 0,
    };
  }, [complaints.length, tabSummary]);

  // Overall Statistics
  const stats = useMemo(() => {
    const byStatus = tabSummary?.byStatus || {};
    const total = tabSummary?.total ?? complaints.length;
    const underReview =
      (byStatus.open || 0) + (byStatus.under_review || 0);
    const resolved = Object.entries(byStatus).reduce(
      (sum, [status, count]) =>
        status.startsWith("resolved") ? sum + (count || 0) : sum,
      0
    );
    const pendingRefunds = refunds.filter((r) => {
      const status = (r.status || "draft").toLowerCase();
      return !["processed", "abandoned", "rejected", "cancelled"].includes(status);
    }).length;

    return {
      total,
      underReview,
      resolved,
      pendingRefunds,
    };
  }, [complaints.length, refunds, tabSummary]);

  // Drawer Dossier Opener
  const openComplaintDrawer = async (item) => {
    try {
      setIsLoadingDetail(true);
      setIsDrawerOpen(true);
      setResolutionNote("");
      setReversalAmount("");
      setReversalNote("");
      setPenaltyAmount("");
      setPenaltyReason("");
      setPenaltyNote("");
      setAssignedAdminId("");

      const data = apiData(await getComplaintDetail(item._id)) || {};
      const result = data.result || {};
      const report = result.report || data.report || result.complaint || data.complaint;
      const defaults = result.defaults || data.defaults || {};
      if (report) {
        setSelectedComplaint({
          ...report,
          booking: result.booking || data.booking,
          reserveHolds: result.reserveHolds || data.reserveHolds,
          refund: result.refund || data.refund || report.refundId || null,
          customerPayout: result.customerPayout || data.customerPayout || null,
          payment: result.payment || data.payment || null,
          defaults,
        });
        setFaultParty(defaults.faultParty || report.faultParty || "technician");
        setAssignedAdminId(
          report.assignedAdminId?._id || report.assignedAdminId || ""
        );
        setPenaltyAmount(
          defaults.penaltyAmountPaise
            ? String(defaults.penaltyAmountPaise / 100)
            : ""
        );
        const payoutDestination = result.customerPayout?.destination || {};
        const suggestedRefundPaise =
          (result.refund || data.refund)?.netRefundPaise ??
          defaults.refundAmountPaise ??
          0;
        setRefundForm({
          amount: suggestedRefundPaise
            ? String(suggestedRefundPaise / 100)
            : "",
          faultParty: defaults.faultParty || report.faultParty || "technician",
          destinationType: payoutDestination.type === "vpa" ? "upi" : "bank",
          accountName: payoutDestination.accountName || "",
          accountNumber: payoutDestination.accountNumber || "",
          ifscCode: payoutDestination.ifscCode || "",
          vpa: payoutDestination.vpa || "",
          utr: defaults.utr || "",
          payoutMode: "NEFT",
          proofUrl: "",
          transferDate: "",
          note: "",
        });
      } else {
        setSelectedComplaint(item);
      }
    } catch (err) {
      setSelectedComplaint(item);
      toast.error(err, { title: "Failed to load complaint details" });
    } finally {
      setIsLoadingDetail(false);
    }
  };

  // Reversal Recommendation (Admin / Owner)
  const handleRecommendReversal = async () => {
    if (!reversalAmount || isNaN(reversalAmount) || Number(reversalAmount) <= 0) {
      toast.error("Please enter a valid reversal amount in ₹");
      return;
    }
    if (!reversalNote.trim()) {
      toast.error("Please provide an investigation note justifying the reversal");
      return;
    }
    try {
      setIsSubmitting(true);
      const amountPaise = Math.round(Number(reversalAmount) * 100);
      apiData(
        await recommendPenaltyReversal(selectedComplaint._id, {
          amountPaise,
          note: reversalNote,
        })
      );
      toast.success("Penalty reversal recommended to Owner for approval");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to recommend penalty reversal");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Approve Reversal (Owner or Admin with adjudicate_penalties)
  const handleApproveReversal = async () => {
    if (!canAdjudicatePenalties) {
      toast.error("Penalty adjudication permission required to execute financial reversal");
      return;
    }
    try {
      setIsSubmitting(true);
      const amountPaise =
        selectedComplaint.recommendedReversalPaise ||
        Math.round(Number(reversalAmount || 100) * 100);
      apiData(
        await approvePenaltyReversal(selectedComplaint._id, {
          amountPaise,
          note: reversalNote || "Owner approved penalty reversal",
        })
      );
      toast.success("Penalty reversed and technician wallet credited successfully!");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to approve penalty reversal");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Reject Reversal (Owner or Admin with adjudicate_penalties)
  const handleRejectReversal = async () => {
    if (!canAdjudicatePenalties) {
      toast.error("Penalty adjudication permission required to reject reversal appeal");
      return;
    }
    try {
      setIsSubmitting(true);
      apiData(
        await rejectPenaltyReversal(selectedComplaint._id, {
          reason: reversalNote || "Owner rejected penalty reversal appeal",
        })
      );
      toast.success("Penalty reversal appeal dismissed");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to reject reversal appeal");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Recommend Penalty (Admin / Owner)
  const handleRecommendPenalty = async () => {
    if (!penaltyAmount || isNaN(penaltyAmount) || Number(penaltyAmount) <= 0) {
      toast.error("Please enter a valid penalty amount in ₹");
      return;
    }
    if (!penaltyReason.trim()) {
      toast.error("Please provide a violation note justifying the penalty");
      return;
    }
    try {
      setIsSubmitting(true);
      const amountPaise = Math.round(Number(penaltyAmount) * 100);
      apiData(
        await recommendPenalty(selectedComplaint._id, {
          amountPaise,
          note: penaltyReason,
        })
      );
      toast.success("Penalty recommended to Owner for adjudication");
      setPenaltyAmount("");
      setPenaltyReason("");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to recommend penalty");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Approve & Apply Penalty (Owner only)
  const handleApprovePenalty = async () => {
    if (!isOwner) {
      toast.error("Owner authorization required to apply a penalty");
      return;
    }
    try {
      setIsSubmitting(true);
      apiData(
        await approvePenalty(selectedComplaint._id, {
          note: penaltyNote || "Owner approved and applied penalty",
        })
      );
      toast.success("Penalty applied to technician wallet");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to apply penalty");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Owner can apply a penalty directly without an Admin recommendation first.
  const handleApplyPenaltyDirect = async () => {
    if (!isOwner) {
      toast.error("Owner authorization required to apply a penalty");
      return;
    }
    const amount =
      penaltyAmount ||
      (selectedComplaint?.defaults?.penaltyAmountPaise
        ? String(selectedComplaint.defaults.penaltyAmountPaise / 100)
        : "");
    if (!amount || Number(amount) <= 0) {
      toast.error("Enter a valid penalty amount in ₹");
      return;
    }
    try {
      setIsSubmitting(true);
      const data = apiData(
        await applyPenaltyDirect(selectedComplaint._id, {
          amountPaise: Math.round(Number(amount) * 100),
          note:
            penaltyNote ||
            penaltyReason ||
            "Owner applied penalty directly after review",
        })
      );
      toast.success(data?.message || "Penalty applied to technician wallet");
      setPenaltyAmount("");
      setPenaltyReason("");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to apply penalty");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Waive Penalty (Owner only)
  const handleWaivePenalty = async () => {
    if (!isOwner) {
      toast.error("Owner authorization required to waive a penalty");
      return;
    }
    try {
      setIsSubmitting(true);
      apiData(
        await waivePenalty(selectedComplaint._id, {
          note: penaltyNote || "Owner waived penalty",
        })
      );
      toast.success("Penalty waived without deduction");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to waive penalty");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Reject Penalty (Owner only)
  const handleRejectPenalty = async () => {
    if (!isOwner) {
      toast.error("Owner authorization required to reject a penalty");
      return;
    }
    try {
      setIsSubmitting(true);
      apiData(
        await rejectPenalty(selectedComplaint._id, {
          note: penaltyNote || "Owner rejected penalty",
        })
      );
      toast.success("Penalty proposal rejected and dismissed");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to reject penalty");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Admin recommendation: one click sends the prefilled penalty to Owner
  const handleRecommendPenaltyToOwner = async () => {
    if (!canAdjudicatePenalties) {
      toast.error("Penalty adjudication permission required to recommend a penalty");
      return;
    }
    const amount = penaltyAmount || (selectedComplaint?.defaults?.penaltyAmountPaise
      ? String(selectedComplaint.defaults.penaltyAmountPaise / 100)
      : "");
    if (!amount || Number(amount) <= 0) {
      toast.error("Enter a valid penalty amount in ₹");
      return;
    }
    if (!penaltyNote.trim()) {
      toast.error("Provide a reason for the penalty recommendation");
      return;
    }
    try {
      setIsSubmitting(true);
      apiData(
        await recommendPenalty(selectedComplaint._id, {
          amountPaise: Math.round(Number(amount) * 100),
          note: penaltyNote,
        })
      );
      toast.success("Penalty recommended to Owner");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to recommend penalty");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Adjudication Status Update
  const handleExecuteStatusUpdate = async (newStatus, withRefund = false) => {
    if (withRefund && !isOwner) {
      toast.error("Owner authorization required to execute financial refund");
      return;
    }

    try {
      setIsSubmitting(true);
      apiData(
        await updateComplaintStatus(selectedComplaint._id, {
          status: newStatus,
          resolutionNote: resolutionNote || "Adjudicated by admin",
          faultParty,
        })
      );
      toast.success(
        `Complaint updated to ${newStatus.replace(/_/g, " ").toUpperCase()}`
      );
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to update complaint status");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Reject / Dismiss Complaint
  const handleRejectComplaint = async () => {
    if (!resolutionNote.trim()) {
      toast.error("Please provide a dismissal reason in the investigation notes");
      return;
    }
    try {
      setIsSubmitting(true);
      apiData(
        await rejectComplaint(selectedComplaint._id, {
          reason: resolutionNote,
        })
      );
      toast.success("Complaint dismissed and closed");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to reject complaint");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Refund Actions
  const handleVerifySingleRefund = async (refundId) => {
    try {
      apiData(await verifyRefund(refundId, { note: "Verified from complaint management" }));
      toast.success("Refund verified and ready for approval");
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to verify refund");
    }
  };

  const handleApproveSingleRefund = async (refundId) => {
    if (!canApproveRefund) {
      toast.error("Owner or Finance Approver credentials required to approve refunds");
      return;
    }
    try {
      apiData(await approveRefund(refundId, user?.id || user?._id || "owner"));
      toast.success("Refund approved");
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to approve refund");
    }
  };

  const handleRejectSingleRefund = async (refundId) => {
    try {
      apiData(await rejectRefund(refundId, { reason: "Rejected from complaint management" }));
      toast.success("Refund rejected");
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to reject refund");
    }
  };

  const handleExecuteSingleRefund = async (refundId) => {
    try {
      apiData(await executeRefund(refundId, {}));
      toast.success("Refund sent to Razorpay for processing");
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to execute refund");
    }
  };

  const handleRetrySingleRefund = async (refundId) => {
    try {
      apiData(await retryRefund(refundId));
      toast.success("Refund payout requeued");
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to retry refund");
    }
  };

  const updateRefundForm = (key, value) =>
    setRefundForm((prev) => ({ ...prev, [key]: value }));

  const openManualRefundModal = () => {
    const defaults = selectedComplaint?.defaults || {};
    setRefundForm((prev) => ({
      ...prev,
      amount: prev.amount ||
        (defaults.refundAmountPaise ? String(defaults.refundAmountPaise / 100) : ""),
      faultParty: prev.faultParty || defaults.faultParty || "technician",
    }));
    setIsRefundModalOpen(true);
  };

  const handleRecordManualRefund = async () => {
    if (!selectedComplaint?._id) return;
    const amountPaise = Math.round(Number(refundForm.amount) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      toast.error("Enter a valid refund amount in ₹");
      return;
    }
    if (!refundForm.utr.trim()) {
      toast.error("UTR / transaction reference is required");
      return;
    }
    if (!refundForm.proofUrl.trim()) {
      toast.error("Transfer proof URL is required");
      return;
    }
    const destination =
      refundForm.destinationType === "upi"
        ? { type: "vpa", vpa: refundForm.vpa.trim() }
        : {
            type: "bank",
            accountName: refundForm.accountName.trim(),
            accountNumber: refundForm.accountNumber.trim(),
            ifscCode: refundForm.ifscCode.trim().toUpperCase(),
          };
    if (
      refundForm.destinationType === "upi" &&
      !destination.vpa
    ) {
      toast.error("Enter the customer UPI ID");
      return;
    }
    if (
      refundForm.destinationType === "bank" &&
      (!destination.accountName || !destination.accountNumber || !destination.ifscCode)
    ) {
      toast.error("Enter the customer bank account name, number, and IFSC");
      return;
    }

    try {
      setIsRefundSubmitting(true);
      const data = apiData(
        await recordComplaintManualRefund(selectedComplaint._id, {
          amountPaise,
          faultParty: refundForm.faultParty,
          destination,
          utr: refundForm.utr.trim().toUpperCase(),
          payoutMode: refundForm.payoutMode,
          proofUrl: refundForm.proofUrl.trim(),
          transferDate: refundForm.transferDate || null,
          note: refundForm.note.trim() || null,
        })
      );
      if (data?.result?.requiresApproval) {
        toast.info(
          "Refund created and sent for approval. Open Admin Payments to approve it.",
          { title: "Approval required" }
        );
      } else {
        toast.success("Manual refund recorded. Complaint resolved after bank transfer.");
      }
      setIsRefundModalOpen(false);
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to record manual refund");
    } finally {
      setIsRefundSubmitting(false);
    }
  };

  // Investigation / lifecycle actions
  const handleAddInternalNote = async () => {
    if (!resolutionNote.trim()) {
      toast.error("Write a note before saving");
      return;
    }
    try {
      setIsSubmitting(true);
      apiData(await addComplaintNote(selectedComplaint._id, { note: resolutionNote }));
      toast.success("Internal note added");
      setResolutionNote("");
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to add note");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestInfo = async () => {
    if (!resolutionNote.trim()) {
      toast.error("Describe the information required");
      return;
    }
    try {
      setIsSubmitting(true);
      apiData(await requestComplaintInfo(selectedComplaint._id, { note: resolutionNote }));
      toast.success("Additional information requested from customer");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to request information");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDecideAppeal = async (decision) => {
    try {
      setIsSubmitting(true);
      apiData(
        await decideAppeal(selectedComplaint._id, {
          decision,
          note: resolutionNote || `Appeal ${decision} by Owner`,
        })
      );
      toast.success(`Appeal ${decision}`);
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to decide appeal");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReopenComplaint = async () => {
    try {
      setIsSubmitting(true);
      apiData(
        await reopenComplaint(selectedComplaint._id, {
          reason: resolutionNote || "Reopened for further investigation",
        })
      );
      toast.success("Complaint reopened");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to reopen complaint");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAssignComplaint = async () => {
    if (!assignedAdminId) {
      toast.error("Select a team member to assign this complaint");
      return;
    }
    try {
      setIsSubmitting(true);
      apiData(
        await assignComplaint(selectedComplaint._id, { assignedAdminId })
      );
      toast.success("Complaint assigned");
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to assign complaint");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Helper to extract booking/item details
  const getComplaintItemDetails = (c) => {
    if (!c) return { name: "N/A", type: "SERVICE", ref: "—", cost: 0 };
    const isProd = c.bookingType === "product" || c.productId;
    const type = isProd ? "PRODUCT" : "SERVICE";

    let name = isProd ? "Retail Product" : "Home Service";
    if (typeof c.serviceId === "object" && c.serviceId?.serviceName) {
      name = c.serviceId.serviceName;
    } else if (typeof c.productId === "object" && c.productId?.productName) {
      name = c.productId.productName;
    } else if (c.booking && typeof c.booking === "object") {
      name =
        c.booking.serviceName ||
        c.booking.serviceId?.serviceName ||
        c.booking.productName ||
        name;
    }

    const ref =
      c.booking?.bookingNumber ||
      c.booking?._id ||
      c.bookingId?._id ||
      c.bookingId ||
      "—";
    const cost =
      c.booking?.totalAmount ||
      c.booking?.grandTotal ||
      c.amount ||
      c.totalAmount ||
      0;

    return { name, type, ref, cost };
  };

  // Helper render for complaint table
  const renderComplaintTable = (list, entityTypeLabel) => {
    if (isLoading) return <TableSkeleton rows={8} columns={7} />;
    if (complaintsError) {
      return (
        <Box py={8}>
          <ErrorState
            error={complaintsError}
            title="Failed to load complaints"
            onRetry={() => fetchComplaintsData()}
            retryLabel="Reload Complaints"
          />
        </Box>
      );
    }
    if (!list || list.length === 0) {
      return (
        <Center py={16} flexDirection="column" gap={3}>
          <Box p={4} bg={isDark ? "gray.700" : "gray.50"} borderRadius="full" color="teal.500">
            <Icon as={MdReportProblem} boxSize={8} />
          </Box>
          <Text fontSize="md" fontWeight="800" color={isDark ? "gray.200" : "gray.700"}>
            No {entityTypeLabel} Found
          </Text>
          <Text fontSize="xs" color="gray.500" maxW="380px" textAlign="center">
            There are currently no complaints or dispute reports matching this category and active filters.
          </Text>
        </Center>
      );
    }

    const startIndex = (currentPage - 1) * itemsPerPage;

    return (
      <Box>
        <Box
          overflowX="auto"
          borderRadius="14px"
          border="1px solid"
          borderColor={isDark ? "gray.700" : "gray.200"}
        >
          <Table variant="simple" size="sm">
            <Thead bg={isDark ? "gray.750" : "gray.50"}>
              <Tr>
                <Th py={3.5} fontSize="2xs">COMPLAINT &amp; ID</Th>
                <Th py={3.5} fontSize="2xs">CUSTOMER</Th>
                <Th py={3.5} fontSize="2xs">TECHNICIAN</Th>
                <Th py={3.5} fontSize="2xs">RELATED ITEM / REF</Th>
                <Th py={3.5} fontSize="2xs">CATEGORY</Th>
                <Th py={3.5} fontSize="2xs">STATUS</Th>
                <Th py={3.5} fontSize="2xs">PENALTY STATUS</Th>
                <Th py={3.5} fontSize="2xs" textAlign="right">ACTION</Th>
              </Tr>
            </Thead>
            <Tbody>
              {list.map((c) => {
                const cust = c.customerId;
                const tech = c.technicianId?.userId;
                const custName = cust
                  ? `${cust.fname || ""} ${cust.lname || ""}`.trim() ||
                    cust.mobileNumber ||
                    "Customer"
                  : c.reportedBy || "Customer";
                const techName = tech
                  ? `${tech.fname || ""} ${tech.lname || ""}`.trim() ||
                    tech.username ||
                    "Technician"
                  : c.technicianName || "Unassigned";
                const item = getComplaintItemDetails(c);
                const cid = c._id || c.id;

                return (
                  <Tr
                    key={cid}
                    cursor="pointer"
                    _hover={{ bg: isDark ? "gray.750" : "teal.50" }}
                    transition="background 0.15s ease"
                    onClick={() => openComplaintDrawer(c)}
                  >
                    {/* Complaint & ID */}
                    <Td py={3.5} maxW="240px">
                      <VStack align="flex-start" spacing={1}>
                        <HStack spacing={1}>
                          <Badge
                            colorScheme="purple"
                            variant="subtle"
                            fontSize="2xs"
                            fontFamily="mono"
                            fontWeight="700"
                            borderRadius="md"
                            px={1.5}
                          >
                            #{String(cid).slice(-8)}
                          </Badge>
                          {c.image && (
                            <Badge colorScheme="blue" fontSize="3xs" borderRadius="full">
                              Photo Evidence
                            </Badge>
                          )}
                        </HStack>
                        <Text
                          fontSize="xs"
                          fontWeight="700"
                          color={isDark ? "white" : "gray.850"}
                          noOfLines={1}
                        >
                          {c.complaint || c.description || "Complaint logged"}
                        </Text>
                        <Text fontSize="3xs" color="gray.400">
                          {formatDate(c.createdAt)}
                        </Text>
                      </VStack>
                    </Td>

                    {/* Customer */}
                    <Td py={3.5} maxW="150px">
                      <HStack spacing={2}>
                        <Avatar size="2xs" name={custName} bg="teal.500" color="white" />
                        <VStack align="flex-start" spacing={0} minW={0}>
                          <Text fontSize="xs" fontWeight="700" noOfLines={1}>
                            {custName}
                          </Text>
                          {cust?.mobileNumber && (
                            <Text fontSize="3xs" color="gray.500" fontFamily="mono">
                              {cust.mobileNumber}
                            </Text>
                          )}
                        </VStack>
                      </HStack>
                    </Td>

                    {/* Technician */}
                    <Td py={3.5} maxW="150px">
                      <HStack spacing={2}>
                        <Avatar size="2xs" name={techName} bg="orange.400" color="white" />
                        <VStack align="flex-start" spacing={0} minW={0}>
                          <Text fontSize="xs" fontWeight="700" noOfLines={1}>
                            {techName}
                          </Text>
                          {tech?.mobileNumber && (
                            <Text fontSize="3xs" color="gray.500" fontFamily="mono">
                              {tech.mobileNumber}
                            </Text>
                          )}
                        </VStack>
                      </HStack>
                    </Td>

                    {/* Related Item */}
                    <Td py={3.5} maxW="170px">
                      <VStack align="flex-start" spacing={0.5}>
                        <HStack spacing={1}>
                          <Icon
                            as={item.type === "PRODUCT" ? FaBoxOpen : FaTools}
                            boxSize={2.5}
                            color={item.type === "PRODUCT" ? "purple.500" : "teal.500"}
                          />
                          <Text fontSize="xs" fontWeight="700" noOfLines={1}>
                            {item.name}
                          </Text>
                        </HStack>
                        <Text fontSize="3xs" color="gray.400" fontFamily="mono">
                          Ref: #{String(item.ref).slice(-8)}
                        </Text>
                      </VStack>
                    </Td>

                    {/* Category */}
                    <Td py={3.5}>
                      <Badge
                        colorScheme="blue"
                        variant="subtle"
                        fontSize="3xs"
                        borderRadius="full"
                        px={2}
                        py={0.5}
                        fontWeight="700"
                      >
                        {(c.category || c.reason || "general").replace(/_/g, " ")}
                      </Badge>
                    </Td>

                    {/* Status */}
                    <Td py={3.5}>
                      <StatusBadge
                        colorScheme={
                          c.status?.includes("resolved")
                            ? "green"
                            : c.status === "open"
                            ? "red"
                            : c.status === "under_review"
                            ? "blue"
                            : "gray"
                        }
                        label={c.status?.replace(/_/g, " ") || "open"}
                        variant="subtle"
                        showDot
                      />
                    </Td>

                    {/* Penalty Status */}
                    <Td py={3.5}>
                      <Badge
                        fontSize="3xs"
                        px={2}
                        py={0.5}
                        borderRadius="md"
                        colorScheme={
                          ["applied", "partially_reversed"].includes(c.penaltyStatus)
                            ? "red"
                            : ["reversed", "waived"].includes(c.penaltyStatus)
                            ? "green"
                            : ["reversal_recommended", "pending_owner_approval"].includes(
                                c.penaltyStatus
                              )
                            ? "purple"
                            : c.penaltyStatus === "pending_investigation"
                            ? "orange"
                            : "gray"
                        }
                      >
                        {c.penaltyStatus?.replace(/_/g, " ") || "none"}
                      </Badge>
                    </Td>

                    {/* Action */}
                    <Td py={3.5} textAlign="right" onClick={(e) => e.stopPropagation()}>
                      <Button
                        size="xs"
                        variant="outline"
                        colorScheme="teal"
                        borderRadius="8px"
                        leftIcon={<FaEye size={10} />}
                        onClick={() => openComplaintDrawer(c)}
                      >
                        Review
                      </Button>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>

        {pagination.total > 0 && (
          <Box
            mt={3}
            borderRadius="12px"
            border="1px solid"
            borderColor={isDark ? "gray.700" : "gray.200"}
            overflow="hidden"
          >
            <TablePagination
              page={currentPage}
              totalPages={pagination.totalPages}
              totalRows={pagination.total}
              indexOfFirst={startIndex}
              indexOfLast={Math.min(startIndex + itemsPerPage, pagination.total)}
              rowsPerPage={itemsPerPage}
              onPageChange={setCurrentPage}
              onRowsPerPageChange={(v) => {
                setItemsPerPage(v);
                setCurrentPage(1);
              }}
              label="complaints"
            />
          </Box>
        )}
      </Box>
    );
  };

  // Render Refunds Table
  const renderRefundsTable = () => {
    if (isLoading) return <TableSkeleton rows={6} columns={6} />;
    if (refundsError) {
      return (
        <Box py={8}>
          <ErrorState
            error={refundsError}
            title="Failed to load refunds"
            onRetry={() => fetchRefundsData()}
            retryLabel="Reload Refunds"
          />
        </Box>
      );
    }
    if (!refunds || refunds.length === 0) {
      return (
        <Center py={16} flexDirection="column" gap={3}>
          <Box p={4} bg={isDark ? "gray.700" : "gray.50"} borderRadius="full" color="green.500">
            <Icon as={MdPriceCheck} boxSize={8} />
          </Box>
          <Text fontSize="md" fontWeight="800" color={isDark ? "gray.200" : "gray.700"}>
            No Refund Requests Pending
          </Text>
          <Text fontSize="xs" color="gray.500">
            All customer refund requests and payout disbursements are currently processed.
          </Text>
        </Center>
      );
    }

    return (
      <Box
        overflowX="auto"
        borderRadius="14px"
        border="1px solid"
        borderColor={isDark ? "gray.700" : "gray.200"}
      >
        <Table variant="simple" size="sm">
          <Thead bg={isDark ? "gray.750" : "gray.50"}>
            <Tr>
              <Th py={3.5} fontSize="2xs">REFUND ID &amp; BOOKING</Th>
              <Th py={3.5} fontSize="2xs">CUSTOMER</Th>
              <Th py={3.5} fontSize="2xs">AMOUNT</Th>
              <Th py={3.5} fontSize="2xs">REASON</Th>
              <Th py={3.5} fontSize="2xs">STATUS</Th>
              <Th py={3.5} fontSize="2xs">DATE</Th>
              <Th py={3.5} fontSize="2xs" textAlign="right">ACTIONS</Th>
            </Tr>
          </Thead>
          <Tbody>
            {refunds.map((r) => {
              const rId = r._id || r.id;
              const status = (r.status || "draft").toLowerCase();
              const rail = r.rail || (r.providerRefundId ? "razorpay_reverse" : "manual_bank");
              const isManual = rail === "manual_bank";
              const bookingId = r.bookingId?._id || r.bookingId || "—";
              const reportId = r.reportId?._id || r.reportId;
              const customer = r.customerId || r.userId;
              const customerName = customer
                ? `${customer.fname || ""} ${customer.lname || ""}`.trim() ||
                  customer.mobileNumber ||
                  "Customer"
                : r.customerName || "Customer";
              const amountPaise =
                r.netRefundPaise ?? r.amountPaise ?? (Number(r.amount) || 0) * 100;
              const statusScheme =
                status === "processed"
                  ? "green"
                  : ["failed", "rejected", "abandoned"].includes(status)
                  ? "red"
                  : ["draft", "verified"].includes(status)
                  ? "purple"
                  : status === "manual_review"
                  ? "orange"
                  : "blue";

              return (
                <Tr key={rId} _hover={{ bg: isDark ? "gray.750" : "gray.50" }}>
                  <Td py={3.5}>
                    <VStack align="flex-start" spacing={0.5}>
                      <Badge colorScheme="purple" fontSize="2xs" fontFamily="mono">
                        #{String(rId).slice(-8)}
                      </Badge>
                      <Text fontSize="3xs" color="gray.400" fontFamily="mono">
                        Booking: #{String(bookingId).slice(-8)}
                      </Text>
                      <Badge
                        colorScheme={isManual ? "teal" : "blue"}
                        variant="subtle"
                        fontSize="3xs"
                      >
                        {isManual ? "Manual bank transfer" : "Razorpay reverse"}
                      </Badge>
                    </VStack>
                  </Td>

                  <Td py={3.5}>
                    <Text fontSize="xs" fontWeight="700">
                      {customerName}
                    </Text>
                    <Text fontSize="3xs" color="gray.500">
                      {customer?.mobileNumber || r.customerPhone || ""}
                    </Text>
                  </Td>

                  <Td py={3.5}>
                    <Text fontSize="xs" fontWeight="800" color="green.600">
                      {formatINR(amountPaise / 100)}
                    </Text>
                  </Td>

                  <Td py={3.5} maxW="200px">
                    <Text fontSize="xs" color="gray.600" noOfLines={1}>
                      {r.reason || "Customer dispute refund"}
                    </Text>
                  </Td>

                  <Td py={3.5}>
                    <StatusBadge
                      colorScheme={statusScheme}
                      label={status.replace(/_/g, " ")}
                      variant="subtle"
                    />
                  </Td>

                  <Td py={3.5} fontSize="2xs" color="gray.500">
                    {formatDate(r.createdAt)}
                  </Td>

                  <Td py={3.5} textAlign="right">
                    <HStack spacing={1.5} justify="flex-end">
                      {status === "draft" && canManageComplaints && (
                        <Button
                          size="xs"
                          colorScheme="purple"
                          variant="outline"
                          borderRadius="8px"
                          onClick={() => handleVerifySingleRefund(rId)}
                        >
                          Verify
                        </Button>
                      )}
                      {status === "verified" && canApproveRefund && (
                        <Button
                          size="xs"
                          colorScheme="green"
                          borderRadius="8px"
                          leftIcon={<FaCheck size={10} />}
                          onClick={() => handleApproveSingleRefund(rId)}
                        >
                          Approve
                        </Button>
                      )}
                      {status === "approved" && !isManual && (
                        <Button
                          size="xs"
                          colorScheme="blue"
                          borderRadius="8px"
                          onClick={() => handleExecuteSingleRefund(rId)}
                        >
                          Send to Razorpay
                        </Button>
                      )}
                      {["approved", "manual_review", "initiated", "retrying"].includes(status) &&
                        isManual &&
                        reportId && (
                          <Button
                            size="xs"
                            colorScheme="teal"
                            borderRadius="8px"
                            leftIcon={<FaMoneyBillWave size={10} />}
                            onClick={() => openComplaintDrawer({ _id: reportId })}
                          >
                            Record Transfer
                          </Button>
                        )}
                      {["draft", "verified"].includes(status) && canManageComplaints && (
                        <IconButton
                          size="xs"
                          variant="ghost"
                          colorScheme="red"
                          icon={<FaTimes size={10} />}
                          onClick={() => handleRejectSingleRefund(rId)}
                          aria-label="Reject refund"
                        />
                      )}
                      {status === "failed" && (
                        <IconButton
                          size="xs"
                          variant="outline"
                          colorScheme="teal"
                          icon={<FaRedoAlt size={10} />}
                          onClick={() => handleRetrySingleRefund(rId)}
                          aria-label="Retry payout"
                        />
                      )}
                    </HStack>
                  </Td>
                </Tr>
              );
            })}
          </Tbody>
        </Table>
      </Box>
    );
  };

  return (
    <Box pt={0} px={0} pb="40px">
      <Box p={{ base: 2, md: 4 }} pb={2}>
        {/* Page Header */}
        <PageHeader
          title="Complaint Management"
          subtitle="Consolidated adjudication hub for customer disputes, service & product complaints, technician grievances, and financial refunds"
          mb={4}
          actions={
            <RefreshButton
              onClick={handleManualRefresh}
              isLoading={isLoading || isRefreshing}
              size="sm"
              aria-label="Refresh complaints"
            />
          }
        />

        {/* Top 4 KPI Metrics */}
        <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} spacing={3.5} mb={5}>
          <KpiCard
            title="Total Disputes Logged"
            value={stats.total}
            footnote="All filed customer & technician issues"
            icon={MdReportProblem}
            iconBg={isDark ? "gray.700" : "purple.50"}
            iconColor={isDark ? "purple.300" : "purple.600"}
            isLoading={isLoading}
          />
          <KpiCard
            title="Under Active Review"
            value={stats.underReview}
            footnote={
              stats.underReview > 0
                ? "Disputes awaiting adjudication decision"
                : "No pending disputes under review"
            }
            icon={FaExclamationTriangle}
            iconBg={
              stats.underReview > 0
                ? isDark
                  ? "orange.900"
                  : "orange.50"
                : isDark
                ? "gray.700"
                : "gray.50"
            }
            iconColor={
              stats.underReview > 0
                ? isDark
                  ? "orange.200"
                  : "orange.500"
                : isDark
                ? "gray.400"
                : "gray.500"
            }
            isLoading={isLoading}
          />
          <KpiCard
            title="Resolved Disputes"
            value={stats.resolved}
            footnote="Settled with or without refund"
            icon={FaCheckCircle}
            iconBg={isDark ? "gray.700" : "green.50"}
            iconColor={isDark ? "green.300" : "green.600"}
            isLoading={isLoading}
          />
          <KpiCard
            title="Refunds in Queue"
            value={stats.pendingRefunds}
            footnote={
              stats.pendingRefunds > 0
                ? "Pending executive payout approval"
                : "Zero payout holds pending"
            }
            icon={FaMoneyBillWave}
            iconBg={
              stats.pendingRefunds > 0
                ? isDark
                  ? "red.900"
                  : "red.50"
                : isDark
                ? "gray.700"
                : "teal.50"
            }
            iconColor={
              stats.pendingRefunds > 0
                ? isDark
                  ? "red.200"
                  : "red.500"
                : isDark
                ? "teal.200"
                : "teal.600"
            }
            isLoading={isLoading}
          />
        </SimpleGrid>

        {/* Filter Controls Bar */}
        <Box
          p={3.5}
          mb={4}
          borderRadius="12px"
          bg={isDark ? "gray.800" : "gray.50"}
          border="1px solid"
          borderColor={isDark ? "gray.700" : "gray.200"}
        >
          <Flex
            direction={{ base: "column", md: "row" }}
            gap={3}
            align={{ base: "stretch", md: "center" }}
            justify="space-between"
          >
            <HStack spacing={2.5} flex="1" flexWrap="wrap">
              <InputGroup size="sm" minW={{ base: "100%", md: "300px" }} flex="1">
                <InputLeftElement pointerEvents="none">
                  <Icon as={FaSearch} color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search complaint text..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  borderRadius="8px"
                  bg={isDark ? "gray.900" : "white"}
                />
                {searchTerm && (
                  <InputRightElement>
                    <IconButton
                      size="xs"
                      icon={<FaTimes size={10} />}
                      variant="ghost"
                      onClick={() => setSearchTerm("")}
                      aria-label="Clear search"
                    />
                  </InputRightElement>
                )}
              </InputGroup>

              <Select
                size="sm"
                w={{ base: "100%", sm: "auto" }}
                minW="180px"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                borderRadius="8px"
                bg={isDark ? "gray.900" : "white"}
              >
                <option value="all">All Statuses</option>
                <option value="open">Open (Action Needed)</option>
                <option value="under_review">Under Review</option>
                <option value="resolved_refunded">Resolved (Refunded)</option>
                <option value="resolved_no_refund">Resolved (No Refund)</option>
                <option value="withdrawn">Withdrawn</option>
              </Select>
            </HStack>

            <HStack spacing={2}>
              <Badge colorScheme="teal" variant="subtle" borderRadius="full" px={2.5} py={1} fontSize="xs">
                {activeTab === 5
                  ? `${refunds.length} Total Refunds`
                  : `${pagination.total} Total Complaints`}
              </Badge>
            </HStack>
          </Flex>
        </Box>

        {/* Tabbed Navigation Across Consolidated Entities */}
        <Card
          bg={isDark ? "gray.800" : "white"}
          borderRadius="16px"
          border="1px solid"
          borderColor={isDark ? "gray.700" : "gray.200"}
          boxShadow="sm"
          overflow="hidden"
        >
          <Tabs
            variant="line"
            colorScheme="teal"
            index={activeTab}
            onChange={(idx) => {
              setActiveTab(idx);
              setCurrentPage(1);
            }}
          >
            <TabList
              px={{ base: 2, md: 4 }}
              borderBottom="1px solid"
              borderColor={isDark ? "gray.700" : "gray.200"}
              overflowX="auto"
              overflowY="hidden"
              pb={1}
            >
              <Tab fontWeight="700" fontSize="sm" py={3.5} whiteSpace="nowrap">
                <HStack spacing={2}>
                  <Icon as={MdReportProblem} boxSize={3.5} />
                  <Text>All Complaints</Text>
                  <Badge colorScheme="teal" borderRadius="full" fontSize="2xs">
                    {tabCounts.all}
                  </Badge>
                </HStack>
              </Tab>

              <Tab fontWeight="700" fontSize="sm" py={3.5} whiteSpace="nowrap">
                <HStack spacing={2}>
                  <Icon as={FaTools} boxSize={3.5} />
                  <Text>Services</Text>
                  <Badge colorScheme="blue" borderRadius="full" fontSize="2xs">
                    {tabCounts.services}
                  </Badge>
                </HStack>
              </Tab>

              <Tab fontWeight="700" fontSize="sm" py={3.5} whiteSpace="nowrap">
                <HStack spacing={2}>
                  <Icon as={FaBoxOpen} boxSize={3.5} />
                  <Text>Products</Text>
                  <Badge colorScheme="purple" borderRadius="full" fontSize="2xs">
                    {tabCounts.products}
                  </Badge>
                </HStack>
              </Tab>

              <Tab fontWeight="700" fontSize="sm" py={3.5} whiteSpace="nowrap">
                <HStack spacing={2}>
                  <Icon as={FaUserTie} boxSize={3.5} />
                  <Text>Technicians</Text>
                  <Badge colorScheme="orange" borderRadius="full" fontSize="2xs">
                    {tabCounts.technicians}
                  </Badge>
                </HStack>
              </Tab>

              <Tab fontWeight="700" fontSize="sm" py={3.5} whiteSpace="nowrap">
                <HStack spacing={2}>
                  <Icon as={FaUser} boxSize={3.5} />
                  <Text>Customers</Text>
                  <Badge colorScheme="cyan" borderRadius="full" fontSize="2xs">
                    {tabCounts.customers}
                  </Badge>
                </HStack>
              </Tab>

              <Tab fontWeight="700" fontSize="sm" py={3.5} whiteSpace="nowrap">
                <HStack spacing={2}>
                  <Icon as={FaMoneyBillWave} boxSize={3.5} />
                  <Text>Refunds &amp; Appeals</Text>
                  <Badge
                    colorScheme={refunds.length > 0 ? "red" : "gray"}
                    borderRadius="full"
                    fontSize="2xs"
                  >
                    {refunds.length}
                  </Badge>
                </HStack>
              </Tab>

              <Tab fontWeight="700" fontSize="sm" py={3.5} whiteSpace="nowrap">
                <HStack spacing={2}>
                  <Icon as={FaShieldAlt} boxSize={3.5} />
                  <Text>Penalties &amp; Fines</Text>
                  <Badge
                    colorScheme={tabCounts.penalties > 0 ? "purple" : "gray"}
                    borderRadius="full"
                    fontSize="2xs"
                  >
                    {tabCounts.penalties}
                  </Badge>
                </HStack>
              </Tab>
            </TabList>

            <TabPanels p={4}>
              {/* Tab 0: All Complaints */}
              <TabPanel p={0}>
                {renderComplaintTable(complaints, "Disputes")}
              </TabPanel>

              {/* Tab 1: Service Complaints */}
              <TabPanel p={0}>
                {renderComplaintTable(complaints, "Service Complaints")}
              </TabPanel>

              {/* Tab 2: Product Complaints */}
              <TabPanel p={0}>
                {renderComplaintTable(complaints, "Product Complaints")}
              </TabPanel>

              {/* Tab 3: Technician Complaints */}
              <TabPanel p={0}>
                {renderComplaintTable(complaints, "Technician Complaints")}
              </TabPanel>

              {/* Tab 4: Customer Disputes */}
              <TabPanel p={0}>
                {renderComplaintTable(complaints, "Customer Disputes")}
              </TabPanel>

              {/* Tab 5: Refunds & Appeals */}
              <TabPanel p={0}>
                {renderRefundsTable()}
              </TabPanel>

              {/* Tab 6: Penalties & Infractions */}
              <TabPanel p={0}>
                {renderComplaintTable(complaints, "Penalties & Infractions")}
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Card>
      </Box>

      {/* ================= COMPLAINT DETAILS & RESOLUTION DOSSIER DRAWER ================= */}
      <Drawer
        isOpen={isDrawerOpen}
        placement="right"
        size="lg"
        onClose={() => setIsDrawerOpen(false)}
      >
        <DrawerOverlay />
        <DrawerContent bg={isDark ? "gray.900" : "white"}>
          <DrawerCloseButton />
          <DrawerHeader borderBottomWidth="1px" borderColor={isDark ? "gray.800" : "gray.100"}>
            <HStack spacing={3}>
              <Box p={2} bg="teal.50" borderRadius="lg" color="teal.600">
                <Icon as={MdGavel} boxSize={5} />
              </Box>
              <Box>
                <Text fontSize="md" fontWeight="bold" color={isDark ? "white" : "gray.800"}>
                  Complaint Adjudication Dossier
                </Text>
                <Text fontSize="xs" color="gray.500" fontFamily="mono">
                  #{String(selectedComplaint?._id).slice(-10)}
                </Text>
              </Box>
            </HStack>
          </DrawerHeader>

          <DrawerBody py={5}>
            {isLoadingDetail ? (
              <Center py={20}>
                <Spinner color="teal.500" />
              </Center>
            ) : selectedComplaint ? (
              <VStack spacing={5} align="stretch">
                {/* Status & Category Banner */}
                <Box
                  p={4}
                  borderRadius="xl"
                  bg={isDark ? "gray.800" : "gray.50"}
                  border="1px solid"
                  borderColor={isDark ? "gray.700" : "gray.200"}
                >
                  <Flex justify="space-between" align="center" flexWrap="wrap" gap={2}>
                    <HStack spacing={2}>
                      <Tag colorScheme="blue" borderRadius="md" fontWeight="bold">
                        {(selectedComplaint.category || "General").replace(/_/g, " ").toUpperCase()}
                      </Tag>
                      <StatusBadge
                        colorScheme={
                          selectedComplaint.status?.includes("resolved")
                            ? "green"
                            : selectedComplaint.status === "open"
                            ? "red"
                            : "blue"
                        }
                        label={selectedComplaint.status?.replace(/_/g, " ") || "open"}
                        variant="subtle"
                        showDot
                      />
                    </HStack>
                    <Text fontSize="2xs" color="gray.500">
                      Filed: {formatDate(selectedComplaint.createdAt)}
                    </Text>
                  </Flex>

                  <Text fontSize="xs" fontWeight="800" color="gray.500" textTransform="uppercase" mt={3.5}>
                    Complaint Statement
                  </Text>
                  <Text
                    fontSize="xs"
                    color={isDark ? "gray.200" : "gray.800"}
                    mt={1}
                    p={3}
                    bg={isDark ? "gray.850" : "white"}
                    borderRadius="md"
                    border="1px solid"
                    borderColor={isDark ? "gray.700" : "gray.200"}
                  >
                    {selectedComplaint.complaint ||
                      selectedComplaint.description ||
                      "No written statement provided."}
                  </Text>
                </Box>

                {/* Dispute Evidence Image */}
                {selectedComplaint.image && (
                  <Box>
                    <Text fontSize="xs" fontWeight="800" color="gray.500" textTransform="uppercase" mb={2}>
                      Dispute Evidence Attachment
                    </Text>
                    <Image
                      src={selectedComplaint.image}
                      alt="Dispute Evidence"
                      maxH="220px"
                      w="100%"
                      borderRadius="lg"
                      objectFit="cover"
                      cursor="pointer"
                      onClick={() => setPreviewImage(selectedComplaint.image)}
                      border="1px solid"
                      borderColor={isDark ? "gray.700" : "gray.200"}
                      fallback={<Text fontSize="xs" color="gray.400">Image attachment could not be loaded</Text>}
                    />
                  </Box>
                )}

                {/* Related Item / Booking Reference Card */}
                {(() => {
                  const item = getComplaintItemDetails(selectedComplaint);
                  return (
                    <Box
                      p={3.5}
                      borderRadius="lg"
                      bg={isDark ? "gray.800" : "gray.50"}
                      border="1px solid"
                      borderColor={isDark ? "gray.700" : "gray.200"}
                    >
                      <Flex justify="space-between" align="center" mb={2}>
                        <HStack spacing={1.5}>
                          <Icon
                            as={item.type === "PRODUCT" ? FaBoxOpen : FaTools}
                            color={item.type === "PRODUCT" ? "purple.500" : "teal.500"}
                          />
                          <Text fontSize="xs" fontWeight="800" textTransform="uppercase">
                            Booked Offering Details
                          </Text>
                        </HStack>
                        <Badge colorScheme={item.type === "PRODUCT" ? "purple" : "teal"} fontSize="3xs">
                          {item.type}
                        </Badge>
                      </Flex>

                      <SimpleGrid columns={2} spacing={2} fontSize="xs">
                        <Box>
                          <Text color="gray.500">Item Name:</Text>
                          <Text fontWeight="700">{item.name}</Text>
                        </Box>
                        <Box>
                          <Text color="gray.500">Booking / Order Ref:</Text>
                          <HStack spacing={1}>
                            <Text fontFamily="mono" fontWeight="700">#{item.ref}</Text>
                            {item.ref !== "—" && (
                              <IconButton
                                size="2xs"
                                variant="ghost"
                                icon={<FaCopy size={9} />}
                                onClick={() => copyToClipboard(item.ref, "item_ref", "Booking Reference")}
                                aria-label="Copy Ref"
                              />
                            )}
                          </HStack>
                        </Box>
                      </SimpleGrid>
                    </Box>
                  );
                })()}

                {/* Stakeholders Card */}
                <Box>
                  <Text fontSize="xs" fontWeight="800" color="gray.500" textTransform="uppercase" mb={2}>
                    Associated Stakeholders
                  </Text>
                  <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                    <Box
                      p={3}
                      borderRadius="lg"
                      bg={isDark ? "gray.800" : "gray.50"}
                      border="1px solid"
                      borderColor={isDark ? "gray.700" : "gray.200"}
                    >
                      <HStack spacing={1.5} mb={1}>
                        <Icon as={FaUser} boxSize={3.5} color="teal.500" />
                        <Text fontSize="2xs" color="gray.500" fontWeight="bold" textTransform="uppercase">
                          Customer
                        </Text>
                      </HStack>
                      <Text fontSize="sm" fontWeight="700">
                        {selectedComplaint.customerId
                          ? `${selectedComplaint.customerId.fname || ""} ${selectedComplaint.customerId.lname || ""}`.trim()
                          : selectedComplaint.reportedBy || "Customer"}
                      </Text>
                      <Text fontSize="xs" color="gray.500">
                        {selectedComplaint.customerId?.mobileNumber || selectedComplaint.customerId?.phone || "No phone"}
                      </Text>
                    </Box>

                    <Box
                      p={3}
                      borderRadius="lg"
                      bg={isDark ? "gray.800" : "gray.50"}
                      border="1px solid"
                      borderColor={isDark ? "gray.700" : "gray.200"}
                    >
                      <HStack spacing={1.5} mb={1}>
                        <Icon as={FaUserTie} boxSize={3.5} color="orange.400" />
                        <Text fontSize="2xs" color="gray.500" fontWeight="bold" textTransform="uppercase">
                          Assigned Technician
                        </Text>
                      </HStack>
                      <Text fontSize="sm" fontWeight="700">
                        {selectedComplaint.technicianId?.userId
                          ? `${selectedComplaint.technicianId.userId.fname || ""} ${selectedComplaint.technicianId.userId.lname || ""}`.trim()
                          : selectedComplaint.technicianName || "Unassigned"}
                      </Text>
                      <Text fontSize="xs" color="gray.500">
                        {selectedComplaint.technicianId?.userId?.mobileNumber || "No phone"}
                      </Text>
                    </Box>
                  </SimpleGrid>
                </Box>

                {/* Customer Refund Status */}
                <Box
                  p={4}
                  borderRadius="xl"
                  bg={isDark ? "gray.850" : "green.50"}
                  border="1px solid"
                  borderColor="green.200"
                >
                  <Flex justify="space-between" align="center" mb={2}>
                    <HStack spacing={2}>
                      <Icon as={FaMoneyBillWave} color="green.600" />
                      <Text fontSize="xs" fontWeight="800" color="green.800" textTransform="uppercase">
                        Customer Refund
                      </Text>
                    </HStack>
                    {selectedComplaint.refund?.status && (
                      <Badge
                        colorScheme={
                          selectedComplaint.refund.status === "processed"
                            ? "green"
                            : ["failed", "rejected", "abandoned"].includes(
                                selectedComplaint.refund.status
                              )
                            ? "red"
                            : "orange"
                        }
                      >
                        {String(selectedComplaint.refund.status).replace(/_/g, " ").toUpperCase()}
                      </Badge>
                    )}
                  </Flex>
                  <SimpleGrid columns={2} spacing={2} fontSize="xs" mb={3}>
                    <Box>
                      <Text color="gray.500">Refund Amount:</Text>
                      <Text fontWeight="800" color="green.700">
                        {formatINR(
                          (selectedComplaint.refund?.netRefundPaise ??
                            selectedComplaint.defaults?.refundAmountPaise ??
                            0) / 100
                        )}
                      </Text>
                    </Box>
                    <Box>
                      <Text color="gray.500">Rail:</Text>
                      <Text fontWeight="700">
                        {selectedComplaint.refund?.rail === "razorpay_reverse"
                          ? "Razorpay reverse"
                          : "Manual bank transfer"}
                      </Text>
                    </Box>
                    {selectedComplaint.defaults?.utr && (
                      <Box>
                        <Text color="gray.500">UTR / Reference:</Text>
                        <Text fontWeight="700" fontFamily="mono">
                          {selectedComplaint.defaults.utr}
                        </Text>
                      </Box>
                    )}
                    {selectedComplaint.customerPayout?.status && (
                      <Box>
                        <Text color="gray.500">Payout Status:</Text>
                        <Text fontWeight="700">
                          {String(selectedComplaint.customerPayout.status).replace(/_/g, " ")}
                        </Text>
                      </Box>
                    )}
                  </SimpleGrid>
                  {selectedComplaint.refund?.status === "processed" ? (
                    <Alert status="success" borderRadius="md" py={2}>
                      <AlertIcon />
                      <Text fontSize="xs">
                        Refund transferred to the customer. The complaint resolves automatically after the UTR is recorded.
                      </Text>
                    </Alert>
                  ) : canRecordManualRefund &&
                    ["open", "under_review"].includes(selectedComplaint.status) ? (
                    <Button
                      size="sm"
                      colorScheme="green"
                      borderRadius="md"
                      leftIcon={<FaMoneyBillWave size={12} />}
                      onClick={openManualRefundModal}
                    >
                      Record Manual Refund
                    </Button>
                  ) : (
                    <Text fontSize="2xs" color="gray.500" fontStyle="italic">
                      Owner or an admin with &quot;record manual refund&quot; permission can record the transfer.
                    </Text>
                  )}
                </Box>

                {/* Penalty Lifecycle & Reversal Section */}
                {selectedComplaint.penaltyStatus && selectedComplaint.penaltyStatus !== "none" ? (
                  <Box
                    p={4}
                    borderRadius="xl"
                    bg={isDark ? "gray.850" : "purple.50"}
                    border="1px solid"
                    borderColor="purple.200"
                  >
                    <Flex justify="space-between" align="center" mb={2}>
                      <HStack spacing={2}>
                        <Icon as={FaShieldAlt} color="purple.600" />
                        <Text fontSize="xs" fontWeight="800" color="purple.800" textTransform="uppercase">
                          Technician Penalty Discipline
                        </Text>
                      </HStack>
                      <Badge
                        colorScheme={
                          selectedComplaint.penaltyStatus === "applied"
                            ? "red"
                            : selectedComplaint.penaltyStatus === "reversed"
                            ? "green"
                            : selectedComplaint.penaltyStatus === "waived"
                            ? "teal"
                            : selectedComplaint.penaltyStatus === "rejected"
                            ? "gray"
                            : "purple"
                        }
                      >
                        {selectedComplaint.penaltyStatus?.replace(/_/g, " ").toUpperCase()}
                      </Badge>
                    </Flex>

                    <SimpleGrid columns={2} spacing={2} fontSize="xs" my={2}>
                      <Box>
                        <Text color="gray.500">Penalty Amount:</Text>
                        <Text fontWeight="800" color="red.600">
                          {formatINR(
                            (selectedComplaint.penaltyAppliedPaise ||
                              selectedComplaint.policyAmountPaise ||
                              selectedComplaint.recommendedPenaltyPaise ||
                              0) / 100
                          )}
                        </Text>
                      </Box>
                      {selectedComplaint.reversedPenaltyPaise > 0 && (
                        <Box>
                          <Text color="gray.500">Reversed Amount:</Text>
                          <Text fontWeight="800" color="green.600">
                            {formatINR(selectedComplaint.reversedPenaltyPaise / 100)}
                          </Text>
                        </Box>
                      )}
                    </SimpleGrid>

                    {/* Pending Penalty Decision (Owner applies/waives in one click) */}
                    {["pending_investigation", "pending_owner_approval"].includes(
                      selectedComplaint.penaltyStatus
                    ) && (
                      <VStack align="stretch" spacing={2.5} mt={3} pt={3} borderTop="1px dashed" borderColor="purple.300">
                        <Alert status="warning" borderRadius="md" py={2}>
                          <AlertIcon />
                          <Box>
                            <Text fontSize="xs" fontWeight="bold">
                              Penalty Pending Decision: {formatINR((selectedComplaint.policyAmountPaise || selectedComplaint.recommendedPenaltyPaise || 0) / 100)}
                            </Text>
                            <Text fontSize="2xs" color="gray.600">
                              {selectedComplaint.penaltyRecommendationNote ||
                                (isOwner
                                  ? "You can apply or waive this penalty now."
                                  : "Recommend this penalty to the Owner for a decision.")}
                            </Text>
                          </Box>
                        </Alert>
                        {!isOwner && (
                          <Input
                            size="sm"
                            type="number"
                            placeholder="Penalty amount in ₹"
                            value={penaltyAmount}
                            onChange={(e) => setPenaltyAmount(e.target.value)}
                            borderRadius="md"
                            bg={isDark ? "gray.900" : "white"}
                          />
                        )}
                        <Textarea
                          size="sm"
                          placeholder="Decision note (reason for applying / waiving)..."
                          value={penaltyNote}
                          onChange={(e) => setPenaltyNote(e.target.value)}
                          borderRadius="md"
                          bg={isDark ? "gray.900" : "white"}
                        />
                        {isOwner ? (
                          <HStack spacing={2}>
                            <Button
                              flex={1}
                              size="sm"
                              colorScheme="purple"
                              borderRadius="md"
                              isLoading={isSubmitting}
                              onClick={handleApprovePenalty}
                            >
                              Apply Penalty
                            </Button>
                            <Button
                              flex={1}
                              size="sm"
                              colorScheme="teal"
                              variant="outline"
                              borderRadius="md"
                              isLoading={isSubmitting}
                              onClick={handleWaivePenalty}
                            >
                              Waive
                            </Button>
                            <Button
                              size="sm"
                              colorScheme="red"
                              variant="ghost"
                              borderRadius="md"
                              isLoading={isSubmitting}
                              onClick={handleRejectPenalty}
                            >
                              Reject
                            </Button>
                          </HStack>
                        ) : canAdjudicatePenalties &&
                          selectedComplaint.penaltyStatus === "pending_investigation" ? (
                          <Button
                            size="sm"
                            colorScheme="purple"
                            borderRadius="md"
                            isLoading={isSubmitting}
                            onClick={handleRecommendPenaltyToOwner}
                          >
                            Recommend to Owner
                          </Button>
                        ) : (
                          <Text fontSize="2xs" color="gray.500" fontStyle="italic">
                            {selectedComplaint.penaltyStatus === "pending_owner_approval"
                              ? "Awaiting Owner decision. Only the Owner can apply or waive this penalty."
                              : "Owner authorization or penalty adjudication permission is required."}
                          </Text>
                        )}
                      </VStack>
                    )}

                    {/* Recommend Reversal (Owner or Admin with adjudicate_penalties) */}
                    {canAdjudicatePenalties &&
                      ["applied", "partially_reversed"].includes(
                        selectedComplaint.penaltyStatus
                      ) && (
                      <VStack align="stretch" spacing={2.5} mt={3} pt={3} borderTop="1px dashed" borderColor="purple.300">
                        <Text fontSize="xs" fontWeight="700" color="purple.900">
                          Recommend Penalty Reversal
                        </Text>
                        <Input
                          size="sm"
                          placeholder="Reversal Amount in ₹ (e.g. 200)"
                          value={reversalAmount}
                          onChange={(e) => setReversalAmount(e.target.value)}
                          borderRadius="md"
                          bg={isDark ? "gray.900" : "white"}
                        />
                        <Textarea
                          size="sm"
                          placeholder="Justification note for reversal..."
                          value={reversalNote}
                          onChange={(e) => setReversalNote(e.target.value)}
                          borderRadius="md"
                          bg={isDark ? "gray.900" : "white"}
                        />
                        <Button
                          size="sm"
                          colorScheme="purple"
                          borderRadius="md"
                          isLoading={isSubmitting}
                          onClick={handleRecommendReversal}
                        >
                          Recommend Reversal
                        </Button>
                      </VStack>
                    )}

                    {/* Owner Approval of Reversal */}
                    {selectedComplaint.penaltyStatus === "reversal_recommended" && (
                      <VStack align="stretch" spacing={2.5} mt={3} pt={3} borderTop="1px dashed" borderColor="purple.300">
                        <Alert status="info" borderRadius="md" py={2}>
                          <AlertIcon />
                          <Text fontSize="xs">
                            Recommended reversal: <strong>{formatINR((selectedComplaint.recommendedReversalPaise || 10000) / 100)}</strong>
                          </Text>
                        </Alert>
                        {canAdjudicatePenalties ? (
                          <HStack spacing={2}>
                            <Button
                              flex={1}
                              size="sm"
                              colorScheme="green"
                              borderRadius="md"
                              isLoading={isSubmitting}
                              onClick={handleApproveReversal}
                            >
                              Approve &amp; Credit Wallet
                            </Button>
                            <Button
                              flex={1}
                              size="sm"
                              colorScheme="red"
                              variant="outline"
                              borderRadius="md"
                              isLoading={isSubmitting}
                              onClick={handleRejectReversal}
                            >
                              Reject Reversal
                            </Button>
                          </HStack>
                        ) : (
                          <Text fontSize="2xs" color="gray.500" fontStyle="italic">
                            Penalty adjudication permission is required to finalize penalty reversal.
                          </Text>
                        )}
                      </VStack>
                    )}

                    {/* Settled Audit Feedback */}
                    {selectedComplaint.penaltyStatus === "reversed" && (
                      <Alert status="success" borderRadius="md" mt={3} py={2}>
                        <AlertIcon />
                        <Text fontSize="xs">
                          Penalty has been reversed and credited back to the technician&apos;s wallet.
                        </Text>
                      </Alert>
                    )}
                    {selectedComplaint.penaltyStatus === "waived" && (
                      <Alert status="info" borderRadius="md" mt={3} py={2}>
                        <AlertIcon />
                        <Text fontSize="xs">
                          Penalty was waived by Owner without deduction.
                        </Text>
                      </Alert>
                    )}
                    {selectedComplaint.penaltyStatus === "rejected" && (
                      <Alert status="info" borderRadius="md" mt={3} py={2}>
                        <AlertIcon />
                        <Text fontSize="xs">
                          Penalty proposal was rejected and dismissed.
                        </Text>
                      </Alert>
                    )}
                  </Box>
                ) : canAdjudicatePenalties || isOwner ? (
                  <Box
                    p={4}
                    borderRadius="xl"
                    bg={isDark ? "gray.850" : "purple.50"}
                    border="1px solid"
                    borderColor="purple.200"
                  >
                    <HStack spacing={2} mb={2}>
                      <Icon as={FaShieldAlt} color="purple.600" />
                      <Text fontSize="xs" fontWeight="800" color="purple.800" textTransform="uppercase">
                        {isOwner ? "Apply Technician Penalty" : "Recommend Technician Penalty"}
                      </Text>
                    </HStack>
                    <Text fontSize="2xs" color="gray.600" mb={3}>
                      {isOwner
                        ? "Apply an infraction fine directly, or ask an Admin to recommend one first."
                        : "Recommend an infraction fine against the technician for district adjudication."}
                    </Text>
                    <VStack align="stretch" spacing={2.5}>
                      <Input
                        size="sm"
                        type="number"
                        placeholder={
                          isOwner && selectedComplaint?.defaults?.penaltyAmountPaise
                            ? `Penalty amount in ₹ (default ${formatINR(
                                selectedComplaint.defaults.penaltyAmountPaise / 100
                              )})`
                            : "Penalty Amount in ₹ (e.g. 150)"
                        }
                        value={penaltyAmount}
                        onChange={(e) => setPenaltyAmount(e.target.value)}
                        borderRadius="md"
                        bg={isDark ? "gray.900" : "white"}
                      />
                      <Textarea
                        size="sm"
                        placeholder={
                          isOwner
                            ? "Reason for applying this penalty..."
                            : "Reason / violation description..."
                        }
                        value={isOwner ? penaltyNote : penaltyReason}
                        onChange={(e) =>
                          isOwner
                            ? setPenaltyNote(e.target.value)
                            : setPenaltyReason(e.target.value)
                        }
                        borderRadius="md"
                        bg={isDark ? "gray.900" : "white"}
                      />
                      <Button
                        size="sm"
                        colorScheme="purple"
                        borderRadius="md"
                        isLoading={isSubmitting}
                        onClick={isOwner ? handleApplyPenaltyDirect : handleRecommendPenalty}
                      >
                        {isOwner ? "Apply Penalty Now" : "Recommend Penalty"}
                      </Button>
                    </VStack>
                  </Box>
                ) : null}

                {/* Adjudication Decision Action Box */}
                {canManageComplaints && (selectedComplaint.status === "open" ||
                  selectedComplaint.status === "under_review") && (
                  <Box
                    p={4}
                    borderRadius="xl"
                    bg={isDark ? "gray.800" : "gray.50"}
                    border="1px solid"
                    borderColor={isDark ? "gray.700" : "gray.200"}
                  >
                    <Text fontSize="xs" fontWeight="800" color="gray.500" textTransform="uppercase" mb={2}>
                      Adjudication Decision &amp; Actions
                    </Text>

                    <VStack spacing={3} align="stretch">
                      <HStack spacing={2}>
                        <Box flex="1">
                          <Text fontSize="2xs" color="gray.500" mb={1} fontWeight="bold">
                            Fault Party Determination
                          </Text>
                          <Select
                            size="sm"
                            value={faultParty}
                            onChange={(e) => setFaultParty(e.target.value)}
                            borderRadius="md"
                          >
                            <option value="technician">Fault: Technician</option>
                            <option value="customer">Fault: Customer</option>
                            <option value="company">Fault: Platform / System</option>
                          </Select>
                        </Box>
                      </HStack>

                      <Box>
                        <Text fontSize="2xs" color="gray.500" mb={1} fontWeight="bold">
                          Investigation Notes / Rationale
                        </Text>
                        <Textarea
                          size="sm"
                          placeholder="Provide detailed resolution summary or closing remarks..."
                          value={resolutionNote}
                          onChange={(e) => setResolutionNote(e.target.value)}
                          borderRadius="md"
                          rows={3}
                        />
                      </Box>

                      {/* Action Buttons Row */}
                      <VStack spacing={2} pt={2}>
                        {selectedComplaint.status === "open" && (
                          <Button
                            size="sm"
                            w="full"
                            variant="outline"
                            colorScheme="blue"
                            borderRadius="md"
                            isLoading={isSubmitting}
                            onClick={() => handleExecuteStatusUpdate("under_review")}
                          >
                            Move to "Under Review"
                          </Button>
                        )}

                        <HStack spacing={2} w="full">
                          <Button
                            flex={1}
                            size="sm"
                            colorScheme="teal"
                            variant="outline"
                            borderRadius="md"
                            isLoading={isSubmitting}
                            onClick={() => handleExecuteStatusUpdate("resolved_no_refund")}
                          >
                            Resolve (No Refund)
                          </Button>

                          {canRecordManualRefund ? (
                            <Button
                              flex={1}
                              size="sm"
                              colorScheme="green"
                              borderRadius="md"
                              leftIcon={<FaMoneyBillWave size={12} />}
                              onClick={openManualRefundModal}
                            >
                              Record Manual Refund
                            </Button>
                          ) : (
                            <Tooltip
                              label="Owner or an admin with 'record manual refund' permission can record customer transfers"
                              hasArrow
                            >
                              <Button
                                flex={1}
                                size="sm"
                                colorScheme="green"
                                variant="outline"
                                borderRadius="md"
                                isDisabled
                              >
                                Refund (Restricted)
                              </Button>
                            </Tooltip>
                          )}
                        </HStack>

                        <Button
                          size="sm"
                          w="full"
                          colorScheme="red"
                          variant="ghost"
                          borderRadius="md"
                          isLoading={isSubmitting}
                          onClick={handleRejectComplaint}
                        >
                          Dismiss / Reject Complaint
                        </Button>
                      </VStack>
                    </VStack>
                  </Box>
                )}

                {/* Case Lifecycle Actions */}
                {canManageComplaints && (
                  <Box
                    p={4}
                    borderRadius="xl"
                    bg={isDark ? "gray.800" : "gray.50"}
                    border="1px solid"
                    borderColor={isDark ? "gray.700" : "gray.200"}
                  >
                    <Text fontSize="xs" fontWeight="800" color="gray.500" textTransform="uppercase" mb={2}>
                      Case Lifecycle &amp; Notes
                    </Text>
                    <VStack spacing={2.5} align="stretch">
                      <Textarea
                        size="sm"
                        placeholder="Internal note, information request, appeal or reopen reason..."
                        value={resolutionNote}
                        onChange={(e) => setResolutionNote(e.target.value)}
                        borderRadius="md"
                        rows={2}
                      />
                      <HStack spacing={2} flexWrap="wrap">
                        <Button
                          size="sm"
                          variant="outline"
                          colorScheme="blue"
                          borderRadius="md"
                          isLoading={isSubmitting}
                          onClick={handleAddInternalNote}
                        >
                          Add Internal Note
                        </Button>
                        {["open", "under_review"].includes(selectedComplaint.status) && (
                          <Button
                            size="sm"
                            variant="outline"
                            colorScheme="orange"
                            borderRadius="md"
                            isLoading={isSubmitting}
                            onClick={handleRequestInfo}
                          >
                            Request More Info
                          </Button>
                        )}
                      </HStack>

                      {adminTeam.length > 0 && (
                        <HStack spacing={2}>
                          <Select
                            size="sm"
                            placeholder="Assign to team member..."
                            value={assignedAdminId}
                            onChange={(e) => setAssignedAdminId(e.target.value)}
                            borderRadius="md"
                            flex="1"
                          >
                            {adminTeam.map((member) => {
                              const memberId = member._id || member.id;
                              const name =
                                `${member.fname || ""} ${member.lname || ""}`.trim() ||
                                member.email ||
                                member.mobileNumber ||
                                "Team member";
                              return (
                                <option key={memberId} value={memberId}>
                                  {name} ({member.role})
                                </option>
                              );
                            })}
                          </Select>
                          <Button
                            size="sm"
                            colorScheme="blue"
                            borderRadius="md"
                            isLoading={isSubmitting}
                            onClick={handleAssignComplaint}
                          >
                            Assign
                          </Button>
                        </HStack>
                      )}

                      {selectedComplaint.appeal?.status === "pending" && isOwner && (
                        <Box pt={2} borderTop="1px dashed" borderColor="gray.300">
                          <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={2}>
                            Pending appeal: {selectedComplaint.appeal.reason || "No reason provided"}
                          </Text>
                          <HStack spacing={2}>
                            <Button
                              flex={1}
                              size="sm"
                              colorScheme="green"
                              borderRadius="md"
                              isLoading={isSubmitting}
                              onClick={() => handleDecideAppeal("approved")}
                            >
                              Approve Appeal &amp; Reopen
                            </Button>
                            <Button
                              flex={1}
                              size="sm"
                              colorScheme="red"
                              variant="outline"
                              borderRadius="md"
                              isLoading={isSubmitting}
                              onClick={() => handleDecideAppeal("rejected")}
                            >
                              Reject Appeal
                            </Button>
                          </HStack>
                        </Box>
                      )}

                      {isOwner &&
                        ["resolved_refunded", "resolved_no_refund", "withdrawn", "expired"].includes(
                          selectedComplaint.status
                        ) && (
                          <Button
                            size="sm"
                            variant="outline"
                            colorScheme="purple"
                            borderRadius="md"
                            isLoading={isSubmitting}
                            onClick={handleReopenComplaint}
                          >
                            Reopen Complaint
                          </Button>
                        )}
                    </VStack>
                  </Box>
                )}
              </VStack>
            ) : null}
          </DrawerBody>

          <DrawerFooter borderTopWidth="1px" borderColor={isDark ? "gray.800" : "gray.100"}>
            <Button size="sm" variant="outline" onClick={() => setIsDrawerOpen(false)} borderRadius="8px">
              Close Dossier
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* ================= MANUAL REFUND MODAL ================= */}
      <Modal
        isOpen={isRefundModalOpen}
        onClose={() => setIsRefundModalOpen(false)}
        size="xl"
        isCentered
      >
        <ModalOverlay />
        <ModalContent bg={isDark ? "gray.900" : "white"} borderRadius="16px">
          <ModalHeader>
            <HStack spacing={2}>
              <Icon as={FaMoneyBillWave} color="green.500" />
              <Text>Record Manual Refund</Text>
            </HStack>
            <Text fontSize="xs" fontWeight="normal" color="gray.500" mt={1}>
              Transfer the refund to the customer, then record the UTR. The complaint resolves
              automatically only after the transfer is recorded.
            </Text>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={3} align="stretch">
              <Alert status="info" borderRadius="md" py={2}>
                <AlertIcon />
                <Text fontSize="xs">
                  This creates a manual bank/UPI payout, bypasses Razorpay, and records the
                  transfer in one step. Use the exact amount and UTR from your bank statement.
                </Text>
              </Alert>

              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                <Box>
                  <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={1}>
                    Refund Amount (₹) *
                  </Text>
                  <Input
                    size="sm"
                    type="number"
                    min="1"
                    value={refundForm.amount}
                    onChange={(e) => updateRefundForm("amount", e.target.value)}
                    borderRadius="md"
                  />
                </Box>
                <Box>
                  <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={1}>
                    Fault Party
                  </Text>
                  <Select
                    size="sm"
                    value={refundForm.faultParty}
                    onChange={(e) => updateRefundForm("faultParty", e.target.value)}
                    borderRadius="md"
                  >
                    <option value="technician">Technician</option>
                    <option value="customer">Customer</option>
                    <option value="company">Platform / Company</option>
                    <option value="shared">Shared</option>
                  </Select>
                </Box>
              </SimpleGrid>

              <Divider />

              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                <Box>
                  <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={1}>
                    Destination Type
                  </Text>
                  <Select
                    size="sm"
                    value={refundForm.destinationType}
                    onChange={(e) => updateRefundForm("destinationType", e.target.value)}
                    borderRadius="md"
                  >
                    <option value="bank">Bank Account</option>
                    <option value="upi">UPI ID</option>
                  </Select>
                </Box>
                <Box>
                  <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={1}>
                    Transfer Mode
                  </Text>
                  <Select
                    size="sm"
                    value={refundForm.payoutMode}
                    onChange={(e) => updateRefundForm("payoutMode", e.target.value)}
                    borderRadius="md"
                  >
                    <option value="NEFT">NEFT</option>
                    <option value="IMPS">IMPS</option>
                    <option value="RTGS">RTGS</option>
                    <option value="UPI">UPI</option>
                  </Select>
                </Box>
              </SimpleGrid>

              {refundForm.destinationType === "bank" ? (
                <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                  <Box>
                    <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={1}>
                      Account Holder Name *
                    </Text>
                    <Input
                      size="sm"
                      value={refundForm.accountName}
                      onChange={(e) => updateRefundForm("accountName", e.target.value)}
                      borderRadius="md"
                    />
                  </Box>
                  <Box>
                    <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={1}>
                      Account Number *
                    </Text>
                    <Input
                      size="sm"
                      value={refundForm.accountNumber}
                      onChange={(e) => updateRefundForm("accountNumber", e.target.value)}
                      borderRadius="md"
                    />
                  </Box>
                  <Box>
                    <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={1}>
                      IFSC Code *
                    </Text>
                    <Input
                      size="sm"
                      value={refundForm.ifscCode}
                      onChange={(e) => updateRefundForm("ifscCode", e.target.value.toUpperCase())}
                      borderRadius="md"
                    />
                  </Box>
                </SimpleGrid>
              ) : (
                <Box>
                  <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={1}>
                    Customer UPI ID *
                  </Text>
                  <Input
                    size="sm"
                    placeholder="name@bank"
                    value={refundForm.vpa}
                    onChange={(e) => updateRefundForm("vpa", e.target.value)}
                    borderRadius="md"
                  />
                </Box>
              )}

              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                <Box>
                  <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={1}>
                    UTR / Transaction Reference *
                  </Text>
                  <Input
                    size="sm"
                    value={refundForm.utr}
                    onChange={(e) =>
                      updateRefundForm("utr", e.target.value.toUpperCase())
                    }
                    borderRadius="md"
                    fontFamily="mono"
                  />
                </Box>
                <Box>
                  <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={1}>
                    Transfer Date
                  </Text>
                  <Input
                    size="sm"
                    type="date"
                    value={refundForm.transferDate}
                    onChange={(e) => updateRefundForm("transferDate", e.target.value)}
                    borderRadius="md"
                  />
                </Box>
              </SimpleGrid>

              <Box>
                <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={1}>
                  Transfer Proof URL *
                </Text>
                <Input
                  size="sm"
                  placeholder="https://... receipt or screenshot"
                  value={refundForm.proofUrl}
                  onChange={(e) => updateRefundForm("proofUrl", e.target.value)}
                  borderRadius="md"
                />
              </Box>

              <Box>
                <Text fontSize="2xs" fontWeight="700" color="gray.500" mb={1}>
                  Note
                </Text>
                <Textarea
                  size="sm"
                  value={refundForm.note}
                  onChange={(e) => updateRefundForm("note", e.target.value)}
                  borderRadius="md"
                  rows={2}
                />
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter gap={2}>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setIsRefundModalOpen(false)}
              borderRadius="8px"
            >
              Cancel
            </Button>
            <Button
              size="sm"
              colorScheme="green"
              borderRadius="8px"
              isLoading={isRefundSubmitting}
              onClick={handleRecordManualRefund}
            >
              Record Transfer &amp; Resolve
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ================= EVIDENCE IMAGE ZOOM MODAL ================= */}
      <Modal isOpen={!!previewImage} onClose={() => setPreviewImage(null)} size="2xl">
        <ModalOverlay />
        <ModalContent bg={isDark ? "gray.900" : "white"}>
          <ModalHeader>Dispute Evidence Attachment</ModalHeader>
          <ModalCloseButton />
          <ModalBody p={4}>
            {previewImage && (
              <Image
                src={previewImage}
                alt="Enlarged Evidence"
                borderRadius="md"
                w="100%"
                objectFit="contain"
              />
            )}
          </ModalBody>
        </ModalContent>
      </Modal>
    </Box>
  );
}
