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
  approvePenalty,
  rejectPenalty,
  waivePenalty,
  listRefunds,
  approveRefund,
  retryRefund,
} from "api/refundsComplaints";
import { useAppSelector } from "store/hooks";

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

export default function ComplaintManagement() {
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";
  const toast = useAppToast();

  const user = useAppSelector((s) => s.auth?.user);
  const isOwner = user?.role === "owner" || user?.role === "Owner";

  const [activeTab, setActiveTab] = useState(0);
  const [complaints, setComplaints] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [complaintsError, setComplaintsError] = useState(null);
  const [refundsError, setRefundsError] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(15);
  const [copiedKey, setCopiedKey] = useState("");

  // Drawer detail state
  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  // Action state in drawer
  const [resolutionNote, setResolutionNote] = useState("");
  const [faultParty, setFaultParty] = useState("technician");
  const [reversalAmount, setReversalAmount] = useState("");
  const [reversalNote, setReversalNote] = useState("");
  const [penaltyAmount, setPenaltyAmount] = useState("");
  const [penaltyReason, setPenaltyReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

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

  // Fetch Complaints
  const fetchComplaintsData = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setIsLoading(true);
      setComplaintsError(null);
      const res = await listComplaints({
        status: statusFilter === "all" ? "all" : statusFilter,
        search: searchTerm || undefined,
      });
      if (res?.data?.reports) {
        setComplaints(res.data.reports);
      } else if (Array.isArray(res?.data?.complaints)) {
        setComplaints(res.data.complaints);
      } else if (Array.isArray(res?.data)) {
        setComplaints(res.data);
      } else {
        setComplaints([]);
      }
    } catch (err) {
      console.error("Failed to fetch complaints:", err);
      setComplaintsError(err);
      toast.error(err, { title: "Failed to load complaints" });
    } finally {
      if (!quiet) setIsLoading(false);
    }
  }, [statusFilter, searchTerm, toast]);

  // Fetch Refunds
  const fetchRefundsData = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setIsLoading(true);
      setRefundsError(null);
      const res = await listRefunds({
        status: statusFilter === "all" ? "all" : statusFilter,
      });
      const list =
        res?.data?.refunds ||
        res?.data?.items ||
        (Array.isArray(res?.data) ? res.data : []);
      setRefunds(list);
    } catch (err) {
      console.error("Failed to fetch refunds:", err);
      setRefundsError(err);
      toast.error(err, { title: "Failed to load refunds" });
    } finally {
      if (!quiet) setIsLoading(false);
    }
  }, [statusFilter, toast]);

  const loadAllData = useCallback(async (quiet = false) => {
    await Promise.all([fetchComplaintsData(quiet), fetchRefundsData(quiet)]);
  }, [fetchComplaintsData, fetchRefundsData]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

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

  // Multi-Entity Categorization
  const allComplaintsList = complaints;

  const serviceComplaints = useMemo(() => {
    return complaints.filter((c) => {
      const cat = (c.category || c.reason || "").toLowerCase();
      const isProd = c.bookingType === "product" || c.productId || cat.includes("product");
      if (isProd) return false;
      return (
        cat.includes("service") ||
        cat.includes("quality") ||
        cat.includes("damage") ||
        cat.includes("incomplete") ||
        c.serviceId ||
        c.bookingType === "service" ||
        (!cat.includes("technician_misconduct") && !cat.includes("cancel"))
      );
    });
  }, [complaints]);

  const productComplaints = useMemo(() => {
    return complaints.filter((c) => {
      const cat = (c.category || c.reason || "").toLowerCase();
      return (
        c.bookingType === "product" ||
        c.productId ||
        cat.includes("product") ||
        cat.includes("defect") ||
        cat.includes("damaged_delivery")
      );
    });
  }, [complaints]);

  const technicianComplaints = useMemo(() => {
    return complaints.filter((c) => {
      const cat = (c.category || c.reason || "").toLowerCase();
      return (
        cat.includes("technician") ||
        cat.includes("misconduct") ||
        cat.includes("no_show") ||
        cat.includes("unprofessional") ||
        c.faultParty === "technician"
      );
    });
  }, [complaints]);

  const customerDisputes = useMemo(() => {
    return complaints.filter((c) => {
      const cat = (c.category || c.reason || "").toLowerCase();
      return (
        cat.includes("customer") ||
        cat.includes("cancel") ||
        cat.includes("post_completion") ||
        cat.includes("payment") ||
        c.faultParty === "customer"
      );
    });
  }, [complaints]);

  const penaltyAppeals = useMemo(() => {
    return complaints.filter(
      (c) => c.penaltyStatus && c.penaltyStatus !== "none"
    );
  }, [complaints]);

  // Overall Statistics
  const stats = useMemo(() => {
    const total = complaints.length;
    const underReview = complaints.filter(
      (c) => c.status === "open" || c.status === "under_review"
    ).length;
    const resolved = complaints.filter((c) =>
      (c.status || "").toLowerCase().includes("resolved")
    ).length;
    const pendingRefunds = refunds.filter(
      (r) => (r.status || "").toLowerCase() === "pending"
    ).length;

    return {
      total,
      underReview,
      resolved,
      pendingRefunds,
    };
  }, [complaints, refunds]);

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

      const res = await getComplaintDetail(item._id);
      if (res?.data?.report) {
        setSelectedComplaint({
          ...res.data.report,
          booking: res.data.booking,
          reserveHolds: res.data.reserveHolds,
        });
      } else if (res?.data?.complaint) {
        setSelectedComplaint({
          ...res.data.complaint,
          booking: res.data.booking,
          reserveHolds: res.data.reserveHolds,
        });
      } else {
        setSelectedComplaint(item);
      }
    } catch (err) {
      setSelectedComplaint(item);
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
      await recommendPenaltyReversal(selectedComplaint._id, {
        amountPaise,
        note: reversalNote,
      });
      toast.success("Penalty reversal recommended to Owner for approval");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to recommend penalty reversal");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Owner Approve Reversal
  const handleApproveReversal = async () => {
    if (!isOwner) {
      toast.error("Owner role required to execute financial reversal");
      return;
    }
    try {
      setIsSubmitting(true);
      const amountPaise =
        selectedComplaint.recommendedReversalPaise ||
        Math.round(Number(reversalAmount || 100) * 100);
      await approvePenaltyReversal(selectedComplaint._id, {
        amountPaise,
        note: reversalNote || "Owner approved penalty reversal",
      });
      toast.success("Penalty reversed and technician wallet credited successfully!");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to approve penalty reversal");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Owner Reject Reversal
  const handleRejectReversal = async () => {
    if (!isOwner) {
      toast.error("Owner role required to reject reversal appeal");
      return;
    }
    try {
      setIsSubmitting(true);
      await rejectPenaltyReversal(selectedComplaint._id, {
        reason: reversalNote || "Owner rejected penalty reversal appeal",
      });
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
      await recommendPenalty(selectedComplaint._id, {
        amountPaise,
        note: penaltyReason,
      });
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

  // Owner Approve Penalty
  const handleApprovePenalty = async () => {
    if (!isOwner) {
      toast.error("Owner role required to approve penalty deduction");
      return;
    }
    try {
      setIsSubmitting(true);
      await approvePenalty(selectedComplaint._id, {
        note: reversalNote || "Owner approved penalty",
      });
      toast.success("Penalty approved and applied to technician wallet");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to approve penalty");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Owner Waive Penalty (Cancel before deduction)
  const handleWaivePenalty = async () => {
    if (!isOwner) {
      toast.error("Owner role required to waive penalty");
      return;
    }
    try {
      setIsSubmitting(true);
      await waivePenalty(selectedComplaint._id, {
        note: reversalNote || "Owner waived penalty",
      });
      toast.success("Penalty has been waived (cancelled without deduction)");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to waive penalty");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Owner Reject Penalty
  const handleRejectPenalty = async () => {
    if (!isOwner) {
      toast.error("Owner role required to reject penalty");
      return;
    }
    try {
      setIsSubmitting(true);
      await rejectPenalty(selectedComplaint._id, {
        note: reversalNote || "Owner rejected penalty",
      });
      toast.success("Penalty proposal rejected and dismissed");
      setIsDrawerOpen(false);
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to reject penalty");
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
      await updateComplaintStatus(selectedComplaint._id, {
        status: newStatus,
        resolutionNote: resolutionNote || "Adjudicated by admin",
        faultParty,
      });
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
      await rejectComplaint(selectedComplaint._id, {
        reason: resolutionNote,
      });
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
  const handleApproveSingleRefund = async (refundId) => {
    if (!isOwner) {
      toast.error("Owner credentials required to approve customer refunds");
      return;
    }
    try {
      await approveRefund(refundId, user?.id || user?._id || "owner");
      toast.success("Refund approved and scheduled for bank transfer");
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to approve refund");
    }
  };

  const handleRetrySingleRefund = async (refundId) => {
    try {
      await retryRefund(refundId);
      toast.success("Refund payout requeued");
      loadAllData(true);
    } catch (err) {
      toast.error(err?.message || "Failed to retry refund");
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
    const pagedList = list.slice(startIndex, startIndex + itemsPerPage);
    const totalP = Math.max(1, Math.ceil(list.length / itemsPerPage));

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
              {pagedList.map((c) => {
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
                          c.penaltyStatus === "applied"
                            ? "red"
                            : c.penaltyStatus === "reversed"
                            ? "green"
                            : c.penaltyStatus?.includes("recommended")
                            ? "purple"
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

        {list.length > 0 && (
          <Box p={3}>
            <TablePagination
              page={currentPage}
              totalPages={totalP}
              totalRows={list.length}
              indexOfFirst={startIndex}
              indexOfLast={Math.min(startIndex + itemsPerPage, list.length)}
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
              const bookingId = r.bookingId?._id || r.bookingId || "—";
              const isPending = (r.status || "").toLowerCase() === "pending";
              const isFailed = (r.status || "").toLowerCase() === "failed";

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
                    </VStack>
                  </Td>

                  <Td py={3.5}>
                    <Text fontSize="xs" fontWeight="700">
                      {r.customerName || r.userId?.fname || "Customer"}
                    </Text>
                    <Text fontSize="3xs" color="gray.500">
                      {r.customerPhone || r.userId?.mobileNumber || ""}
                    </Text>
                  </Td>

                  <Td py={3.5}>
                    <Text fontSize="xs" fontWeight="800" color="green.600">
                      {formatINR(r.amount || (r.amountPaise ? r.amountPaise / 100 : 0))}
                    </Text>
                  </Td>

                  <Td py={3.5} maxW="200px">
                    <Text fontSize="xs" color="gray.600" noOfLines={1}>
                      {r.reason || "Customer dispute refund"}
                    </Text>
                  </Td>

                  <Td py={3.5}>
                    <StatusBadge
                      colorScheme={
                        r.status === "completed" || r.status === "approved"
                          ? "green"
                          : r.status === "failed"
                          ? "red"
                          : "orange"
                      }
                      label={r.status || "pending"}
                      variant="subtle"
                    />
                  </Td>

                  <Td py={3.5} fontSize="2xs" color="gray.500">
                    {formatDate(r.createdAt)}
                  </Td>

                  <Td py={3.5} textAlign="right">
                    <HStack spacing={1.5} justify="flex-end">
                      {isPending && isOwner && (
                        <Button
                          size="xs"
                          colorScheme="green"
                          borderRadius="8px"
                          leftIcon={<FaCheck size={10} />}
                          onClick={() => handleApproveSingleRefund(rId)}
                        >
                          Approve Refund
                        </Button>
                      )}
                      {isFailed && (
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
                  placeholder="Search complaint text, customer, technician, ID..."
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
                onChange={(e) => setStatusFilter(e.target.value)}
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
                {complaints.length} Total Complaints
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
                    {allComplaintsList.length}
                  </Badge>
                </HStack>
              </Tab>

              <Tab fontWeight="700" fontSize="sm" py={3.5} whiteSpace="nowrap">
                <HStack spacing={2}>
                  <Icon as={FaTools} boxSize={3.5} />
                  <Text>Services</Text>
                  <Badge colorScheme="blue" borderRadius="full" fontSize="2xs">
                    {serviceComplaints.length}
                  </Badge>
                </HStack>
              </Tab>

              <Tab fontWeight="700" fontSize="sm" py={3.5} whiteSpace="nowrap">
                <HStack spacing={2}>
                  <Icon as={FaBoxOpen} boxSize={3.5} />
                  <Text>Products</Text>
                  <Badge colorScheme="purple" borderRadius="full" fontSize="2xs">
                    {productComplaints.length}
                  </Badge>
                </HStack>
              </Tab>

              <Tab fontWeight="700" fontSize="sm" py={3.5} whiteSpace="nowrap">
                <HStack spacing={2}>
                  <Icon as={FaUserTie} boxSize={3.5} />
                  <Text>Technicians</Text>
                  <Badge colorScheme="orange" borderRadius="full" fontSize="2xs">
                    {technicianComplaints.length}
                  </Badge>
                </HStack>
              </Tab>

              <Tab fontWeight="700" fontSize="sm" py={3.5} whiteSpace="nowrap">
                <HStack spacing={2}>
                  <Icon as={FaUser} boxSize={3.5} />
                  <Text>Customers</Text>
                  <Badge colorScheme="cyan" borderRadius="full" fontSize="2xs">
                    {customerDisputes.length}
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
                    colorScheme={penaltyAppeals.length > 0 ? "purple" : "gray"}
                    borderRadius="full"
                    fontSize="2xs"
                  >
                    {penaltyAppeals.length}
                  </Badge>
                </HStack>
              </Tab>
            </TabList>

            <TabPanels p={4}>
              {/* Tab 0: All Complaints */}
              <TabPanel p={0}>
                {renderComplaintTable(allComplaintsList, "Disputes")}
              </TabPanel>

              {/* Tab 1: Service Complaints */}
              <TabPanel p={0}>
                {renderComplaintTable(serviceComplaints, "Service Complaints")}
              </TabPanel>

              {/* Tab 2: Product Complaints */}
              <TabPanel p={0}>
                {renderComplaintTable(productComplaints, "Product Complaints")}
              </TabPanel>

              {/* Tab 3: Technician Complaints */}
              <TabPanel p={0}>
                {renderComplaintTable(technicianComplaints, "Technician Complaints")}
              </TabPanel>

              {/* Tab 4: Customer Disputes */}
              <TabPanel p={0}>
                {renderComplaintTable(customerDisputes, "Customer Disputes")}
              </TabPanel>

              {/* Tab 5: Refunds & Appeals */}
              <TabPanel p={0}>
                {renderRefundsTable()}
              </TabPanel>

              {/* Tab 6: Penalties & Infractions */}
              <TabPanel p={0}>
                {renderComplaintTable(penaltyAppeals, "Penalties & Infractions")}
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

                    {/* Pending Penalty Decision (Owner / Admin) */}
                    {(selectedComplaint.penaltyStatus === "recommended" ||
                      selectedComplaint.penaltyStatus === "pending_approval") && (
                      <VStack align="stretch" spacing={2.5} mt={3} pt={3} borderTop="1px dashed" borderColor="purple.300">
                        <Alert status="warning" borderRadius="md" py={2}>
                          <AlertIcon />
                          <Box>
                            <Text fontSize="xs" fontWeight="bold">
                              Penalty Pending Approval: {formatINR((selectedComplaint.policyAmountPaise || selectedComplaint.recommendedPenaltyPaise || 0) / 100)}
                            </Text>
                            <Text fontSize="2xs" color="gray.600">
                              {selectedComplaint.penaltyRecommendationNote || "Automated policy infraction recommended for adjudication."}
                            </Text>
                          </Box>
                        </Alert>
                        <Textarea
                          size="sm"
                          placeholder="Adjudication note (optional reason for waiving / approving)..."
                          value={reversalNote}
                          onChange={(e) => setReversalNote(e.target.value)}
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
                              Approve &amp; Debit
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
                              Waive (Cancel Penalty)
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
                        ) : (
                          <Text fontSize="2xs" color="gray.500" fontStyle="italic">
                            Owner role is required to approve or waive this penalty.
                          </Text>
                        )}
                      </VStack>
                    )}

                    {/* Recommend Reversal (Admin / Owner) */}
                    {selectedComplaint.penaltyStatus === "applied" && (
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
                        {isOwner ? (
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
                            Owner approval required to finalize penalty reversal and wallet credit.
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
                ) : (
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
                        Recommend Technician Penalty
                      </Text>
                    </HStack>
                    <Text fontSize="2xs" color="gray.600" mb={3}>
                      Recommend an infraction fine against the technician. Requires Owner approval before debiting wallet.
                    </Text>
                    <VStack align="stretch" spacing={2.5}>
                      <Input
                        size="sm"
                        type="number"
                        placeholder="Penalty Amount in ₹ (e.g. 150)"
                        value={penaltyAmount}
                        onChange={(e) => setPenaltyAmount(e.target.value)}
                        borderRadius="md"
                        bg={isDark ? "gray.900" : "white"}
                      />
                      <Textarea
                        size="sm"
                        placeholder="Reason / violation description..."
                        value={penaltyReason}
                        onChange={(e) => setPenaltyReason(e.target.value)}
                        borderRadius="md"
                        bg={isDark ? "gray.900" : "white"}
                      />
                      <Button
                        size="sm"
                        colorScheme="purple"
                        borderRadius="md"
                        isLoading={isSubmitting}
                        onClick={handleRecommendPenalty}
                      >
                        Recommend Penalty
                      </Button>
                    </VStack>
                  </Box>
                )}

                {/* Adjudication Decision Action Box */}
                {(selectedComplaint.status === "open" ||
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
                            borderRadius="md"
                            isLoading={isSubmitting}
                            onClick={() => handleExecuteStatusUpdate("resolved_no_refund", false)}
                          >
                            Resolve (No Refund)
                          </Button>

                          {isOwner ? (
                            <Button
                              flex={1}
                              size="sm"
                              colorScheme="green"
                              borderRadius="md"
                              isLoading={isSubmitting}
                              onClick={() => handleExecuteStatusUpdate("resolved_refunded", true)}
                            >
                              Resolve &amp; Refund
                            </Button>
                          ) : (
                            <Tooltip label="Owner access required for customer refunds" hasArrow>
                              <Button
                                flex={1}
                                size="sm"
                                colorScheme="green"
                                variant="outline"
                                borderRadius="md"
                                isDisabled
                              >
                                Refund (Owner Only)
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
