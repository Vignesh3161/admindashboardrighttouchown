import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  Divider,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  Flex,
  FormControl,
  FormErrorMessage,
  FormHelperText,
  FormLabel,
  HStack,
  Icon,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightAddon,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  SimpleGrid,
  Skeleton,
  Table,
  Tbody,
  Td,
  Text,
  Textarea,
  Th,
  Thead,
  Tr,
  VStack,
} from "@chakra-ui/react";
import {
  FaBolt,
  FaCalendarAlt,
  FaCheckCircle,
  FaExclamationCircle,
  FaEye,
  FaInfoCircle,
  FaSearch,
  FaSyncAlt,
  FaUndoAlt,
  FaWallet,
} from "react-icons/fa";
import {
  ConfirmDialog,
  EmptyState,
  KpiCard,
  PageHeader,
  SectionCard,
  SegmentedTabs,
} from "components/common";
import { useAppToast } from "components/feedback";
import ManualRefundModal from "components/refunds/ManualRefundModal";
import { useAppSelector } from "store/hooks";
import { selectIsOwner } from "store/slices/authSlice";
import {
  collectCancellationFee,
  getCancellationDetail,
  getCancellationPolicies,
  getRecentCancellations,
  publishCancellationPolicy,
  recordCancellationManualRefund,
  saveCancellationPolicy,
  updateCancellationNote,
  waiveCancellationFee,
} from "api/cancellations";

const TABS = [
  { id: "instant", label: "Instant jobs", icon: FaBolt },
  { id: "scheduled", label: "Scheduled jobs", icon: FaCalendarAlt },
];

const TAB_STORAGE_KEY = "cancellation-management-tab";

const HOUR_FIELDS = new Set(["freeBeforeMinutes", "midWindowFromMinutes"]);

const GROUP_META = {
  window: {
    title: "Time before the appointment",
    description:
      "Set when cancellation becomes chargeable and how much the customer pays.",
  },
  visit: {
    title: "Technician on the move",
    description:
      "Once the technician starts travelling, these fees replace the time-window fee.",
  },
  protection: {
    title: "Technician delay protection",
    description:
      "Cancellation is free when the technician is significantly late.",
  },
};

const GROUP_ORDER = {
  instant: ["visit", "protection"],
  scheduled: ["window", "visit", "protection"],
};

const FIELDS = {
  instant: [
    {
      key: "travellingFeePaise",
      group: "visit",
      label: "Fee while travelling",
      type: "money",
      help: "Applies after the technician starts travelling to the customer.",
    },
    {
      key: "arrivedFeePaise",
      group: "visit",
      label: "Fee after arrival",
      type: "money",
      help: "Applies after the technician reaches the service address.",
    },
    {
      key: "technicianLateFreeMinutes",
      group: "protection",
      label: "Free if technician is late by",
      type: "minutes",
      help: "A delay beyond this makes cancellation free.",
    },
  ],
  scheduled: [
    {
      key: "freeBeforeMinutes",
      group: "window",
      label: "Free cancellation window",
      type: "hours",
      help: "Customers can cancel free up to this long before the appointment.",
    },
    {
      key: "midWindowFromMinutes",
      group: "window",
      label: "Reduced fee starts",
      type: "hours",
      help: "Must be shorter than the free cancellation window.",
    },
    {
      key: "midWindowFeePaise",
      group: "window",
      label: "Reduced window fee",
      type: "money",
      help: "Charged between the reduced-fee start and the free window.",
    },
    {
      key: "lateWindowFeePaise",
      group: "window",
      label: "Late cancellation fee",
      type: "money",
      help: "Charged inside the reduced-fee window.",
    },
    {
      key: "travellingFeePaise",
      group: "visit",
      label: "Fee while travelling",
      type: "money",
      help: "Applies after the technician starts travelling to the customer.",
    },
    {
      key: "arrivedFeePaise",
      group: "visit",
      label: "Fee after arrival",
      type: "money",
      help: "Applies after the technician reaches the service address.",
    },
    {
      key: "technicianLateFreeMinutes",
      group: "protection",
      label: "Free if technician is late by",
      type: "minutes",
      help: "A delay beyond this makes cancellation free.",
    },
  ],
};

const FEE_STATUS_META = {
  not_collected: { label: "Pending", colorScheme: "orange" },
  collected: { label: "Collected", colorScheme: "green" },
  waived: { label: "Waived", colorScheme: "gray" },
  disputed: { label: "Disputed", colorScheme: "red" },
};

const REFUND_STATUS_META = {
  not_required: { label: "No refund", colorScheme: "gray" },
  manual_refund_required: { label: "Manual refund", colorScheme: "orange" },
  auto_refund_failed: { label: "Refund failed", colorScheme: "red" },
  draft: { label: "Awaiting approval", colorScheme: "yellow" },
  verified: { label: "Verified", colorScheme: "blue" },
  approved: { label: "Approved", colorScheme: "blue" },
  executing: { label: "Refund queued", colorScheme: "teal" },
  processed: { label: "Refunded", colorScheme: "green" },
  retrying: { label: "Retrying", colorScheme: "orange" },
  manual_review: { label: "Review", colorScheme: "red" },
  failed: { label: "Failed", colorScheme: "red" },
  unrefundable_source: { label: "Manual refund", colorScheme: "orange" },
};

const FEE_ACTION_STATUSES = new Set(["not_collected", "disputed"]);
const REFUND_ATTENTION_STATUSES = new Set([
  "manual_refund_required",
  "manual_review",
  "failed",
  "unrefundable_source",
]);
const REFUND_PROGRESS_STATUSES = [
  "draft",
  "verified",
  "approved",
  "executing",
  "retrying",
];

const EMPTY_SUMMARY = {
  total: 0,
  pendingFeeCount: 0,
  pendingFeePaise: 0,
  collectedFeePaise: 0,
  waivedCount: 0,
  refundedPaise: 0,
  refundsInProgress: 0,
  manualRefundCount: 0,
};

const getInitialTab = () => {
  if (typeof window === "undefined") return "instant";
  try {
    const saved = window.sessionStorage.getItem(TAB_STORAGE_KEY);
    return TABS.some((tab) => tab.id === saved) ? saved : "instant";
  } catch (error) {
    return "instant";
  }
};

const toFormValues = (rules = {}) => {
  const values = {};
  Object.entries(rules || {}).forEach(([key, raw]) => {
    const num = Number(raw) || 0;
    if (key.endsWith("FeePaise")) values[key] = String(num / 100);
    else if (HOUR_FIELDS.has(key)) values[key] = String(num / 60);
    else values[key] = String(num);
  });
  return values;
};

const toRulePayload = (form = {}) => {
  const rules = {};
  Object.entries(form).forEach(([key, raw]) => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return;
    if (key.endsWith("FeePaise")) rules[key] = Math.round(num * 100);
    else if (HOUR_FIELDS.has(key)) rules[key] = Math.round(num * 60);
    else rules[key] = Math.round(num);
  });
  return rules;
};

const formatMoney = (paise) => {
  const value = Number(paise) || 0;
  return `₹${(value / 100).toLocaleString("en-IN")}`;
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatHours = (minutes) => {
  const hours = Math.max(0, Number(minutes) || 0) / 60;
  if (!hours) return "0 hours";
  const label = hours === 1 ? "hour" : "hours";
  return `${Number.isInteger(hours) ? hours : hours.toFixed(1)} ${label}`;
};

const titleCase = (value) =>
  String(value || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const moneyOrFree = (paise) => (Number(paise) > 0 ? formatMoney(paise) : "Free");

const isFeeActionable = (item) =>
  Number(item?.feePaise) > 0 && FEE_ACTION_STATUSES.has(item?.feeStatus);

const isRefundAttention = (item) =>
  REFUND_ATTENTION_STATUSES.has(item?.refundStatus);

const DetailRow = ({ label, value }) => (
  <Flex justify="space-between" align="flex-start" gap={4} py={1.5}>
    <Text fontSize="xs" color="gray.500" flexShrink={0}>
      {label}
    </Text>
    <Text
      fontSize="xs"
      fontWeight="700"
      color="gray.800"
      textAlign="right"
      wordBreak="break-word"
    >
      {value || "—"}
    </Text>
  </Flex>
);

const MoneyTile = ({ label, value, status }) => (
  <Box p={3} borderRadius="10px" bg="gray.50" border="1px solid" borderColor="gray.100">
    <Text fontSize="2xs" color="gray.500" fontWeight="700">
      {label}
    </Text>
    <Text fontSize="md" fontWeight="900" color="gray.900" mt={1}>
      {value}
    </Text>
    {status ? (
      <Badge
        mt={1.5}
        colorScheme={status.colorScheme}
        variant="subtle"
        borderRadius="full"
        px={2}
        py={0.5}
        fontSize="2xs"
      >
        {status.label}
      </Badge>
    ) : null}
  </Box>
);

const buildPreviewItems = (bookingType, form) => {
  const rules = toRulePayload(form);

  if (bookingType === "instant") {
    return [
      {
        label: "While travelling",
        value: moneyOrFree(rules.travellingFeePaise),
        colorScheme: rules.travellingFeePaise > 0 ? "orange" : "green",
      },
      {
        label: "After arrival",
        value: moneyOrFree(rules.arrivedFeePaise),
        colorScheme: rules.arrivedFeePaise > 0 ? "orange" : "green",
      },
      {
        label: "Technician delay",
        value:
          rules.technicianLateFreeMinutes > 0
            ? `Free after ${rules.technicianLateFreeMinutes} min`
            : "No delay allowance",
        colorScheme:
          rules.technicianLateFreeMinutes > 0 ? "teal" : "gray",
      },
    ];
  }

  const freeWindow = formatHours(rules.freeBeforeMinutes);
  const midWindow = formatHours(rules.midWindowFromMinutes);

  return [
    {
      label: "Free cancellation",
      value: `Up to ${freeWindow} before`,
      colorScheme: "green",
    },
    {
      label: "Reduced fee",
      value: `${moneyOrFree(rules.midWindowFeePaise)} · ${midWindow}–${freeWindow} before`,
      colorScheme: rules.midWindowFeePaise > 0 ? "orange" : "green",
    },
    {
      label: "Late fee",
      value: `${moneyOrFree(rules.lateWindowFeePaise)} · within ${midWindow}`,
      colorScheme: rules.lateWindowFeePaise > 0 ? "red" : "green",
    },
    {
      label: "Travelling fee",
      value: moneyOrFree(rules.travellingFeePaise),
      colorScheme: rules.travellingFeePaise > 0 ? "orange" : "green",
    },
    {
      label: "After arrival",
      value: moneyOrFree(rules.arrivedFeePaise),
      colorScheme: rules.arrivedFeePaise > 0 ? "orange" : "green",
    },
    {
      label: "Technician delay",
      value:
        rules.technicianLateFreeMinutes > 0
          ? `Free after ${rules.technicianLateFreeMinutes} min`
          : "No delay allowance",
      colorScheme: rules.technicianLateFreeMinutes > 0 ? "teal" : "gray",
    },
  ];
};

function CancellationManagementContent() {
  const toast = useAppToast();
  const navigate = useNavigate();
  const isOwner = useAppSelector(selectIsOwner);
  const currentUser = useAppSelector((state) => state.auth?.user);
  const rawRole = String(currentUser?.role || "").toLowerCase();
  const canRecordManualRefund =
    isOwner ||
    (rawRole === "admin" &&
      Boolean(
        currentUser?.adminPermissions?.complaints?.enabled &&
          currentUser?.adminPermissions?.complaints?.actions?.includes(
            "record_manual_refund"
          )
      ));
  const [activeTab, setActiveTab] = useState(getInitialTab);
  const [policies, setPolicies] = useState(null);
  const [forms, setForms] = useState({ instant: {}, scheduled: {} });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(null);

  const [cancellations, setCancellations] = useState([]);
  const [listSummary, setListSummary] = useState(null);
  const [listLoading, setListLoading] = useState(true);
  const [listLoadingMore, setListLoadingMore] = useState(false);
  const [listError, setListError] = useState("");
  const [listPage, setListPage] = useState(1);
  const [listTotalPages, setListTotalPages] = useState(1);
  const [listTotal, setListTotal] = useState(0);
  const [listFilter, setListFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [confirm, setConfirm] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [noteModal, setNoteModal] = useState(null);
  const [noteBusy, setNoteBusy] = useState(false);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundBusy, setRefundBusy] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const fetchDetail = useCallback(async (bookingId) => {
    setDetailLoading(true);
    setDetailError("");
    const { data, error } = await getCancellationDetail(bookingId);
    setDetailLoading(false);
    if (error) {
      setDetailError(String(error));
      return;
    }
    setDetail(data?.result || null);
  }, []);

  const openDetail = useCallback(
    (item) => {
      setDetail(item);
      setDetailOpen(true);
      fetchDetail(item.bookingId);
    },
    [fetchDetail]
  );

  const closeDetail = () => {
    setDetailOpen(false);
    setDetailError("");
  };

  const applyOverview = useCallback((overview, onlyType = null) => {
    if (!overview) return;
    setPolicies(overview);
    setForms((prev) => {
      if (onlyType) {
        return {
          ...prev,
          [onlyType]: toFormValues(overview[onlyType]?.rules),
        };
      }
      return {
        instant: toFormValues(overview.instant?.rules),
        scheduled: toFormValues(overview.scheduled?.rules),
      };
    });
  }, []);

  const loadPolicies = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    const { data, error } = await getCancellationPolicies();
    if (error) {
      setErrorMsg(error);
    } else {
      applyOverview(data?.result);
    }
    setLoading(false);
  }, [applyOverview]);

  const fetchCancellations = useCallback(
    async ({ page = 1, append = false } = {}) => {
      if (append) setListLoadingMore(true);
      else setListLoading(true);
      const { data, error } = await getRecentCancellations({
        page,
        limit: 25,
      });
      if (error) {
        setListError(error);
        toast.error(error, { title: "Could not load cancellations" });
      } else {
        const result = data?.result || {};
        const incoming = result.items || [];
        setListError("");
        setCancellations((prev) => {
          if (!append) return incoming;
          const seen = new Set(prev.map((item) => String(item.bookingId)));
          return [
            ...prev,
            ...incoming.filter((item) => !seen.has(String(item.bookingId))),
          ];
        });
        setListSummary(result.summary || null);
        setListPage(result.page || page);
        setListTotalPages(result.totalPages || 1);
        setListTotal(result.total || incoming.length);
      }
      if (append) setListLoadingMore(false);
      else setListLoading(false);
    },
    [toast]
  );

  const loadCancellations = useCallback(
    () => fetchCancellations({ page: 1 }),
    [fetchCancellations]
  );

  const loadMoreCancellations = useCallback(
    () => fetchCancellations({ page: listPage + 1, append: true }),
    [fetchCancellations, listPage]
  );

  useEffect(() => {
    if (isOwner) loadPolicies();
    loadCancellations();
  }, [isOwner, loadPolicies, loadCancellations]);

  const state = policies?.[activeTab] || null;
  const published = state?.published || null;
  const hasDraft = Boolean(state?.draft);
  const activeTabConfig = TABS.find((tab) => tab.id === activeTab) || TABS[0];
  const activeFields = useMemo(() => FIELDS[activeTab] || [], [activeTab]);
  const activeForm = useMemo(
    () => forms[activeTab] || {},
    [forms, activeTab]
  );

  const savedFormValues = useMemo(
    () => toFormValues(state?.rules),
    [state?.rules]
  );

  const isDirty = useMemo(
    () =>
      activeFields.some(
        (field) =>
          String(activeForm[field.key] ?? "") !==
          String(savedFormValues[field.key] ?? "")
      ),
    [activeFields, activeForm, savedFormValues]
  );

  const policyError = useMemo(() => {
    const rules = toRulePayload(activeForm);
    if (Object.values(rules).some((value) => value < 0)) {
      return "Enter a valid non-negative value for every field.";
    }
    if (
      activeTab === "scheduled" &&
      rules.midWindowFromMinutes >= rules.freeBeforeMinutes
    ) {
      return "Reduced fee must start earlier than the free cancellation window.";
    }
    return "";
  }, [activeForm, activeTab]);

  const midWindowInvalid =
    activeTab === "scheduled" &&
    Number(activeForm.midWindowFromMinutes) >=
      Number(activeForm.freeBeforeMinutes);

  const previewItems = useMemo(
    () => buildPreviewItems(activeTab, activeForm),
    [activeTab, activeForm]
  );

  const fallbackSummary = useMemo(
    () =>
      cancellations.reduce(
        (acc, item) => {
          const feePaise = Number(item.feePaise) || 0;
          const refundAmountPaise = Number(item.refundAmountPaise) || 0;
          acc.total += 1;
          if (isFeeActionable(item)) {
            acc.pendingFeeCount += 1;
            acc.pendingFeePaise += feePaise;
          }
          if (item.feeStatus === "collected") {
            acc.collectedFeePaise +=
              Number(item.feeCollectedPaise) || feePaise;
          }
          if (item.feeStatus === "waived") acc.waivedCount += 1;
          if (item.refundStatus === "processed") {
            acc.refundedPaise += refundAmountPaise;
          }
          if (REFUND_PROGRESS_STATUSES.includes(item.refundStatus)) {
            acc.refundsInProgress += 1;
          }
          if (isRefundAttention(item)) acc.manualRefundCount += 1;
          return acc;
        },
        { ...EMPTY_SUMMARY }
      ),
    [cancellations]
  );

  const summary = listSummary || fallbackSummary;
  const detailFeeMeta =
    FEE_STATUS_META[detail?.feeStatus] || FEE_STATUS_META.not_collected;
  const detailRefundMeta = REFUND_STATUS_META[detail?.refundStatus] || null;
  const detailRefundUtr =
    detail?.customerPayout?.utr || detail?.refund?.manualReference || "";

  const saveNote = useCallback(async () => {
    if (!noteModal) return;
    setNoteBusy(true);
    const { data, error } = await updateCancellationNote(
      noteModal.bookingId,
      noteModal.note
    );
    setNoteBusy(false);
    if (error) {
      toast.error(error, { title: "Could not save note" });
      return;
    }
    const savedNote = data?.result?.adminNote ?? noteModal.note;
    setCancellations((prev) =>
      prev.map((item) =>
        String(item.bookingId) === String(noteModal.bookingId)
          ? { ...item, adminNote: savedNote }
          : item
      )
    );
    setDetail((prev) =>
      prev && String(prev.bookingId) === String(noteModal.bookingId)
        ? {
            ...prev,
            adminNote: savedNote,
            adminNoteUpdatedAt: data?.result?.adminNoteUpdatedAt || prev.adminNoteUpdatedAt,
          }
        : prev
    );
    toast.success("Cancellation note saved.");
    setNoteModal(null);
  }, [noteModal, toast]);

  const recordRefund = useCallback(
    async (payload) => {
      if (!refundTarget?.bookingId) return false;
      setRefundBusy(true);
      const { data, error } = await recordCancellationManualRefund(
        refundTarget.bookingId,
        payload
      );
      setRefundBusy(false);
      if (error) {
        throw new Error(String(error));
      }
      const result = data?.result;
      if (result?.requiresApproval) {
        toast.info(
          "Refund created and sent for Owner/Finance approval. Open Admin Payments to approve it.",
          { title: "Approval required" }
        );
      } else if (result?.idempotent) {
        toast.success("This transfer was already recorded.");
      } else {
        toast.success("Cancellation refund recorded.");
      }
      setCancellations((prev) =>
        prev.map((item) =>
          String(item.bookingId) === String(refundTarget.bookingId)
            ? {
                ...item,
                refundStatus: result?.refund?.status || item.refundStatus,
                refundId: result?.refund?._id || item.refundId,
              }
            : item
        )
      );
      fetchCancellations({ page: 1 });
      if (detailOpen) fetchDetail(refundTarget.bookingId);
      return true;
    },
    [detailOpen, fetchCancellations, fetchDetail, refundTarget, toast]
  );

  const filteredCancellations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return cancellations.filter((item) => {
      if (
        listFilter === "needs_action" &&
        !isFeeActionable(item) &&
        !isRefundAttention(item)
      ) {
        return false;
      }
      if (
        listFilter === "refunds" &&
        (!item.refundStatus || item.refundStatus === "not_required")
      ) {
        return false;
      }
      if (!query) return true;
      return [
        item.bookingCode,
        item.customerName,
        item.serviceName,
        item.cancelledBy,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [cancellations, listFilter, searchQuery]);

  const listFilterTabs = useMemo(
    () => [
      {
        id: "all",
        label: "All",
        icon: FaUndoAlt,
        count: cancellations.length,
      },
      {
        id: "needs_action",
        label: "Needs action",
        icon: FaExclamationCircle,
        count: cancellations.filter(
          (item) => isFeeActionable(item) || isRefundAttention(item)
        ).length,
      },
      {
        id: "refunds",
        label: "Refunds",
        icon: FaWallet,
        count: cancellations.filter(
          (item) =>
            item.refundStatus && item.refundStatus !== "not_required"
        ).length,
      },
    ],
    [cancellations]
  );

  const hasListFilters = listFilter !== "all" || searchQuery.trim().length > 0;

  const setField = (key, value) => {
    setForms((prev) => ({
      ...prev,
      [activeTab]: {
        ...prev[activeTab],
        [key]: value,
      },
    }));
  };

  const handleReset = () => {
    setForms((prev) => ({
      ...prev,
      [activeTab]: { ...savedFormValues },
    }));
  };

  const handleSave = async (mode) => {
    if (policyError) return;
    setBusy(mode);
    const rules = toRulePayload(activeForm);
    const { data, error } =
      mode === "publish"
        ? await publishCancellationPolicy(activeTab, rules)
        : await saveCancellationPolicy(activeTab, rules);

    if (error) {
      toast.error(error, {
        title: mode === "publish" ? "Publish failed" : "Draft save failed",
      });
    } else {
      applyOverview(data?.result, activeTab);
      toast({
        title: mode === "publish" ? "Policy published" : "Draft saved",
        description:
          mode === "publish"
            ? "New bookings will use this policy immediately."
            : "Publish when you are ready to apply it to new bookings.",
        status: "success",
      });
    }
    setBusy(null);
  };

  const runFeeAction = async () => {
    if (!confirm) return;
    setActionBusy(true);
    const { error } =
      confirm.action === "waive"
        ? await waiveCancellationFee(
            confirm.bookingId,
            "Waived from cancellation management"
          )
        : await collectCancellationFee(confirm.bookingId);

    if (error) {
      toast.error(error, { title: "Could not update the fee" });
    } else {
      toast({
        title:
          confirm.action === "waive" ? "Fee waived" : "Fee marked collected",
        status: "success",
      });
      await loadCancellations();
      if (detailOpen) fetchDetail(confirm.bookingId);
    }
    setActionBusy(false);
    setConfirm(null);
  };

  const clearListFilters = () => {
    setListFilter("all");
    setSearchQuery("");
  };

  return (
    <VStack align="stretch" spacing={5}>
      <PageHeader
        title="Cancellation management"
        subtitle="Set clear cancellation fees and settle prepaid refunds from one place. Published changes apply to new bookings."
        badge={
          <Badge
            colorScheme={isOwner ? "teal" : "blue"}
            borderRadius="full"
            px={2.5}
            py={0.5}
          >
            {isOwner ? "Owner" : "Admin"}
          </Badge>
        }
      />

      {isOwner ? (
        <>
      <SegmentedTabs
        tabs={TABS}
        activeTab={activeTab}
        onChange={setActiveTab}
        storageKey={TAB_STORAGE_KEY}
      />

      {errorMsg && policies ? (
        <Alert status="error" borderRadius="12px">
          <AlertIcon />
          <AlertDescription fontSize="sm">{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      <SimpleGrid columns={{ base: 1, xl: 3 }} spacing={5} alignItems="start">
        <SectionCard gridColumn={{ base: "auto", xl: "span 2" }}>
          {loading ? (
            <Box py={10} textAlign="center">
              <Skeleton height="20px" width="40%" mx="auto" mb={4} />
              <Skeleton height="12px" width="70%" mx="auto" mb={8} />
              <Skeleton height="200px" width="100%" borderRadius="12px" />
            </Box>
          ) : errorMsg && !policies ? (
            <EmptyState
              height="300px"
              icon={FaExclamationCircle}
              title="Policy could not be loaded"
              description={errorMsg}
              actionLabel="Try again"
              onAction={loadPolicies}
            />
          ) : (
            <>
              <HStack
                justify="space-between"
                align="flex-start"
                flexWrap="wrap"
                gap={3}
              >
                <Box>
                  <Text fontSize="md" fontWeight="800">
                    {activeTabConfig.label} policy
                  </Text>
                  <Text fontSize="sm" color="gray.500" mt={1}>
                    One fee applies at a time. Technician fault and verified
                    delays are always free.
                  </Text>
                </Box>
                <HStack spacing={2} flexWrap="wrap" justify="flex-end">
                  {published ? (
                    <Badge colorScheme="teal" variant="subtle">
                      Live v{published.version}
                    </Badge>
                  ) : (
                    <Badge colorScheme="gray" variant="subtle">
                      Using defaults
                    </Badge>
                  )}
                  {hasDraft ? (
                    <Badge colorScheme="orange" variant="subtle">
                      Draft saved
                    </Badge>
                  ) : null}
                  {isDirty ? (
                    <Badge colorScheme="blue" variant="subtle">
                      Unsaved changes
                    </Badge>
                  ) : null}
                </HStack>
              </HStack>

              {published?.publishedAt ? (
                <Text fontSize="2xs" color="gray.400" mt={2}>
                  Live since {formatDate(published.publishedAt)}
                </Text>
              ) : null}

              <Divider my={5} />

              <VStack align="stretch" spacing={6}>
                {GROUP_ORDER[activeTab].map((groupKey) => {
                  const group = GROUP_META[groupKey];
                  const groupFields = activeFields.filter(
                    (field) => field.group === groupKey
                  );
                  if (!groupFields.length) return null;

                  return (
                    <Box key={groupKey}>
                      <Text fontSize="sm" fontWeight="700">
                        {group.title}
                      </Text>
                      <Text fontSize="xs" color="gray.500" mt={0.5} mb={3}>
                        {group.description}
                      </Text>
                      <SimpleGrid
                        columns={{ base: 1, md: 2 }}
                        spacing={4}
                      >
                        {groupFields.map((field) => {
                          const invalid =
                            field.key === "midWindowFromMinutes" &&
                            midWindowInvalid;

                          return (
                            <FormControl key={field.key} isInvalid={invalid}>
                              <FormLabel fontSize="sm" fontWeight="600">
                                {field.label}
                              </FormLabel>
                              <InputGroup size="sm">
                                {field.type === "money" ? (
                                  <InputLeftElement
                                    pointerEvents="none"
                                    color="gray.400"
                                    fontSize="sm"
                                  >
                                    ₹
                                  </InputLeftElement>
                                ) : null}
                                <Input
                                  type="number"
                                  min={0}
                                  step={field.type === "hours" ? 0.5 : 1}
                                  inputMode="decimal"
                                  value={activeForm[field.key] ?? ""}
                                  onChange={(event) =>
                                    setField(field.key, event.target.value)
                                  }
                                  pl={field.type === "money" ? 8 : 3}
                                  borderRadius="10px"
                                  bg="white"
                                />
                                {field.type !== "money" ? (
                                  <InputRightAddon
                                    bg="gray.50"
                                    fontSize="xs"
                                    color="gray.500"
                                    borderLeft="none"
                                    borderRightRadius="10px"
                                  >
                                    {field.type === "hours" ? "hours" : "min"}
                                  </InputRightAddon>
                                ) : null}
                              </InputGroup>
                              {invalid ? (
                                <FormErrorMessage fontSize="xs">
                                  Reduced fee must start earlier than the free
                                  cancellation window.
                                </FormErrorMessage>
                              ) : field.help ? (
                                <FormHelperText fontSize="xs">
                                  {field.help}
                                </FormHelperText>
                              ) : null}
                            </FormControl>
                          );
                        })}
                      </SimpleGrid>
                    </Box>
                  );
                })}
              </VStack>

              <Flex
                mt={7}
                justify="space-between"
                align="center"
                flexWrap="wrap"
                gap={3}
              >
                <Box>
                  {policyError ? (
                    <Text fontSize="xs" color="red.500" fontWeight="600">
                      {policyError}
                    </Text>
                  ) : (
                    <Text fontSize="xs" color="gray.400">
                      Draft changes do not affect live bookings until published.
                    </Text>
                  )}
                </Box>
                <HStack spacing={2} flexWrap="wrap">
                  <Button
                    variant="ghost"
                    borderRadius="10px"
                    onClick={handleReset}
                    isDisabled={!isDirty || Boolean(busy)}
                  >
                    Discard
                  </Button>
                  <Button
                    variant="outline"
                    borderRadius="10px"
                    onClick={() => handleSave("draft")}
                    isLoading={busy === "draft"}
                    isDisabled={Boolean(busy) || !isDirty || Boolean(policyError)}
                  >
                    Save draft
                  </Button>
                  <Button
                    colorScheme="teal"
                    borderRadius="10px"
                    onClick={() => handleSave("publish")}
                    isLoading={busy === "publish"}
                    isDisabled={Boolean(busy) || Boolean(policyError)}
                  >
                    Publish policy
                  </Button>
                </HStack>
              </Flex>
            </>
          )}
        </SectionCard>

        <SectionCard>
          <HStack justify="space-between" align="flex-start" gap={3}>
            <Box>
              <Text fontSize="md" fontWeight="800">
                Customer view
              </Text>
              <Text fontSize="sm" color="gray.500" mt={1}>
                How these rules read in plain language.
              </Text>
            </Box>
            <Badge colorScheme="teal" variant="subtle">
              Preview
            </Badge>
          </HStack>

          <Divider my={4} />

          <VStack align="stretch" spacing={0}>
            {previewItems.map((item, index) => (
              <Flex
                key={item.label}
                justify="space-between"
                align="center"
                gap={3}
                py={2.5}
                borderBottomWidth={
                  index === previewItems.length - 1 ? 0 : "1px"
                }
                borderColor="gray.100"
              >
                <Text fontSize="xs" color="gray.600">
                  {item.label}
                </Text>
                <Badge
                  colorScheme={item.colorScheme}
                  variant="subtle"
                  borderRadius="full"
                  px={2.5}
                  py={0.5}
                  whiteSpace="normal"
                  textAlign="right"
                >
                  {item.value}
                </Badge>
              </Flex>
            ))}
          </VStack>

          <Box
            mt={4}
            p={3}
            borderRadius="10px"
            bg="teal.50"
            border="1px solid"
            borderColor="teal.100"
          >
            <HStack align="flex-start" spacing={2}>
              <Icon
                as={FaInfoCircle}
                color="teal.600"
                boxSize={3.5}
                mt="1px"
              />
              <Text fontSize="xs" color="teal.800" lineHeight="tall">
                Only one fee applies. Technician fault or a verified delay
                makes cancellation free.
              </Text>
            </HStack>
          </Box>
        </SectionCard>
      </SimpleGrid>
        </>
      ) : null}

      <SectionCard>
        <HStack
          justify="space-between"
          align="flex-start"
          flexWrap="wrap"
          gap={3}
        >
          <Box>
            <Text fontSize="md" fontWeight="800">
              Recent cancellations
            </Text>
            <Text fontSize="sm" color="gray.500" mt={1}>
              Prepaid cancellations retain the fee and refund the balance
              automatically. The latest 100 are shown below.
            </Text>
          </Box>
          <Button
            size="sm"
            variant="ghost"
            leftIcon={<Icon as={FaSyncAlt} />}
            onClick={loadCancellations}
            isLoading={listLoading}
          >
            Refresh
          </Button>
        </HStack>

        <Divider my={4} />

        <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} spacing={3}>
          <KpiCard
            title="All cancellations"
            value={(summary.total || 0).toLocaleString("en-IN")}
            footnote="All recorded cancellations"
            icon={FaUndoAlt}
            iconBg="blue.50"
            iconColor="blue.600"
            isLoading={listLoading && !listSummary}
          />
          <KpiCard
            title="Fees to collect"
            value={formatMoney(summary.pendingFeePaise)}
            footnote={`${summary.pendingFeeCount || 0} pending`}
            icon={FaExclamationCircle}
            iconBg="orange.50"
            iconColor="orange.600"
            isLoading={listLoading && !listSummary}
          />
          <KpiCard
            title="Fees collected"
            value={formatMoney(summary.collectedFeePaise)}
            footnote={`${summary.waivedCount || 0} waived`}
            icon={FaCheckCircle}
            iconBg="green.50"
            iconColor="green.600"
            isLoading={listLoading && !listSummary}
          />
          <KpiCard
            title="Refunds completed"
            value={formatMoney(summary.refundedPaise)}
            footnote={`${summary.refundsInProgress || 0} in progress${
              summary.manualRefundCount
                ? ` · ${summary.manualRefundCount} manual`
                : ""
            }`}
            icon={FaWallet}
            iconBg="teal.50"
            iconColor="teal.600"
            isLoading={listLoading && !listSummary}
          />
        </SimpleGrid>

        <Flex
          mt={5}
          mb={4}
          justify="space-between"
          align="center"
          flexWrap="wrap"
          gap={3}
        >
          <SegmentedTabs
            tabs={listFilterTabs}
            activeTab={listFilter}
            onChange={setListFilter}
            size="sm"
          />
          <InputGroup size="sm" maxW={{ base: "100%", md: "280px" }}>
            <InputLeftElement pointerEvents="none">
              <Icon as={FaSearch} color="gray.400" />
            </InputLeftElement>
            <Input
              placeholder="Search booking, customer, service"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              borderRadius="10px"
              bg="white"
            />
          </InputGroup>
        </Flex>

        {listError ? (
          <Alert status="error" borderRadius="12px" mb={4}>
            <AlertIcon />
            <AlertDescription fontSize="sm">{listError}</AlertDescription>
          </Alert>
        ) : null}

        <Box
          overflowX="auto"
          border="1px solid"
          borderColor="gray.100"
          borderRadius="12px"
          bg="white"
        >
          <Table size="sm" variant="simple">
            <Thead bg="gray.50">
              <Tr>
                <Th>Booking</Th>
                <Th>Service</Th>
                <Th>Fee</Th>
                <Th>Refund</Th>
                <Th textAlign="right">Action</Th>
              </Tr>
            </Thead>
            <Tbody>
              {listLoading && cancellations.length === 0 ? (
                <Tr>
                  <Td colSpan={5} py={4}>
                    <VStack align="stretch" spacing={3}>
                      <Skeleton height="16px" width="30%" />
                      <Skeleton height="16px" width="50%" />
                      <Skeleton height="16px" width="40%" />
                    </VStack>
                  </Td>
                </Tr>
              ) : null}

              {!listLoading &&
              filteredCancellations.length === 0 &&
              listPage >= listTotalPages ? (
                <Tr>
                  <Td colSpan={5} p={0} border="none">
                    <EmptyState
                      height="220px"
                      icon={FaUndoAlt}
                      title="No cancellations found"
                      description={
                        hasListFilters
                          ? "Try clearing the filters to see the latest cancellations."
                          : "Cancellations will appear here as soon as they happen."
                      }
                      actionLabel={hasListFilters ? "Clear filters" : undefined}
                      onAction={hasListFilters ? clearListFilters : undefined}
                    />
                  </Td>
                </Tr>
              ) : null}

              {!listLoading &&
              filteredCancellations.length === 0 &&
              listPage < listTotalPages ? (
                <Tr>
                  <Td colSpan={5} py={6} textAlign="center" color="gray.500">
                    <Text fontSize="sm">
                      No matches in the loaded cancellations. Load more to
                      search older records.
                    </Text>
                  </Td>
                </Tr>
              ) : null}

              {filteredCancellations.map((item) => {
                const feeMeta =
                  FEE_STATUS_META[item.feeStatus] || FEE_STATUS_META.not_collected;
                const refundMeta = REFUND_STATUS_META[item.refundStatus] || null;
                const typeLabel =
                  item.bookingType === "instant" ? "Instant" : "Scheduled";

                return (
                  <Tr
                    key={String(item.bookingId)}
                    cursor="pointer"
                    _hover={{ bg: "gray.50" }}
                    onClick={() => openDetail(item)}
                  >
                    <Td py={3.5}>
                      <Text fontWeight="800" fontSize="sm" color="teal.700">
                        #{item.bookingCode}
                      </Text>
                      <Text fontSize="xs" color="gray.500" noOfLines={1} maxW="220px">
                        {item.customerName}
                      </Text>
                    </Td>

                    <Td py={3.5}>
                      <Text fontSize="sm" fontWeight="600" noOfLines={1} maxW="260px">
                        {item.serviceName}
                      </Text>
                      <Text fontSize="2xs" color="gray.500" mt={0.5}>
                        {typeLabel} · {formatDate(item.cancelledAt)}
                      </Text>
                    </Td>

                    <Td py={3.5}>
                      <Text
                        fontSize="sm"
                        fontWeight="700"
                        color={item.feePaise > 0 ? "gray.800" : "gray.500"}
                        whiteSpace="nowrap"
                      >
                        {item.feePaise > 0 ? formatMoney(item.feePaise) : "No fee"}
                      </Text>
                      <Badge
                        colorScheme={feeMeta.colorScheme}
                        variant="subtle"
                        borderRadius="full"
                        px={2}
                        py={0.5}
                        mt={1.5}
                      >
                        {feeMeta.label}
                      </Badge>
                    </Td>

                    <Td py={3.5}>
                      {item.refundAmountPaise > 0 ? (
                        <Text fontSize="sm" fontWeight="700" whiteSpace="nowrap">
                          {formatMoney(item.refundAmountPaise)}
                        </Text>
                      ) : (
                        <Text fontSize="xs" color="gray.400">
                          —
                        </Text>
                      )}
                      {refundMeta && item.refundStatus !== "not_required" ? (
                        <Badge
                          colorScheme={refundMeta.colorScheme}
                          variant="subtle"
                          borderRadius="full"
                          px={2}
                          py={0.5}
                          mt={1.5}
                        >
                          {refundMeta.label}
                        </Badge>
                      ) : null}
                    </Td>

                    <Td textAlign="right" py={3.5}>
                      <Button
                        size="xs"
                        variant="ghost"
                        colorScheme="teal"
                        leftIcon={<Icon as={FaEye} />}
                        onClick={(event) => {
                          event.stopPropagation();
                          openDetail(item);
                        }}
                      >
                        View
                      </Button>
                    </Td>
                  </Tr>
                );
              })}
            </Tbody>
          </Table>
        </Box>

        <Flex justify="space-between" align="center" mt={4} gap={3}>
          <Text fontSize="xs" color="gray.500">
            Showing {cancellations.length.toLocaleString("en-IN")} of{" "}
            {listTotal.toLocaleString("en-IN")} cancellations
          </Text>
          {listPage < listTotalPages ? (
            <Button
              size="sm"
              variant="outline"
              onClick={loadMoreCancellations}
              isLoading={listLoadingMore}
            >
              Load more
            </Button>
          ) : null}
        </Flex>
      </SectionCard>

      <Drawer
        isOpen={detailOpen}
        onClose={closeDetail}
        placement="right"
        size="md"
      >
        <DrawerOverlay />
        <DrawerContent>
          <DrawerCloseButton />
          <DrawerHeader borderBottomWidth="1px" borderColor="gray.100">
            <HStack spacing={2.5} pr={8} flexWrap="wrap">
              <Box>
                <Text fontSize="2xs" color="gray.500" fontWeight="700">
                  Cancellation
                </Text>
                <Text fontSize="lg" fontWeight="900" color="gray.900">
                  #{detail?.bookingCode || "—"}
                </Text>
              </Box>
              {detailRefundMeta ? (
                <Badge
                  colorScheme={detailRefundMeta.colorScheme}
                  variant="subtle"
                  borderRadius="full"
                  px={2.5}
                  py={0.5}
                >
                  {detailRefundMeta.label}
                </Badge>
              ) : null}
            </HStack>
          </DrawerHeader>

          <DrawerBody py={5}>
            {detailLoading ? (
              <VStack align="stretch" spacing={4}>
                <Skeleton height="18px" width="45%" />
                <Skeleton height="14px" width="80%" />
                <Skeleton height="14px" width="65%" />
                <Skeleton height="90px" width="100%" />
              </VStack>
            ) : detailError ? (
              <Alert status="error" borderRadius="12px">
                <AlertIcon />
                <AlertDescription fontSize="sm">{detailError}</AlertDescription>
              </Alert>
            ) : detail ? (
              <VStack align="stretch" spacing={5}>
                <HStack spacing={2} flexWrap="wrap">
                  <Badge
                    colorScheme={
                      detail.bookingType === "instant" ? "blue" : "purple"
                    }
                    variant="subtle"
                    borderRadius="full"
                    px={2.5}
                    py={0.5}
                  >
                    {titleCase(detail.bookingType)}
                  </Badge>
                  <Badge
                    colorScheme={detailFeeMeta.colorScheme}
                    variant="subtle"
                    borderRadius="full"
                    px={2.5}
                    py={0.5}
                  >
                    Fee: {detailFeeMeta.label}
                  </Badge>
                </HStack>

                <Box>
                  <Text fontSize="xs" fontWeight="800" color="gray.500" textTransform="uppercase" mb={2}>
                    Customer & service
                  </Text>
                  <DetailRow label="Customer" value={detail.customerName} />
                  <DetailRow label="Mobile" value={detail.customerMobile} />
                  <DetailRow label="Service" value={detail.serviceName} />
                  <DetailRow label="Scheduled" value={formatDate(detail.scheduledAt)} />
                </Box>

                <Divider />

                <Box>
                  <Text fontSize="xs" fontWeight="800" color="gray.500" textTransform="uppercase" mb={2}>
                    Cancellation
                  </Text>
                  <DetailRow
                    label="Cancelled by"
                    value={detail.cancelledBy ? titleCase(detail.cancelledBy) : "System"}
                  />
                  <DetailRow label="Cancelled on" value={formatDate(detail.cancelledAt)} />
                  <DetailRow label="Reason" value={detail.reason} />
                </Box>

                <Divider />

                <SimpleGrid columns={3} spacing={2}>
                  <MoneyTile
                    label="Paid"
                    value={
                      detail.payment?.capturedPaise != null
                        ? formatMoney(detail.payment.capturedPaise)
                        : "—"
                    }
                  />
                  <MoneyTile
                    label="Fee"
                    value={
                      detail.feePaise > 0
                        ? formatMoney(detail.feePaise)
                        : "No fee"
                    }
                    status={detailFeeMeta}
                  />
                  <MoneyTile
                    label="Refund"
                    value={
                      detail.refundAmountPaise > 0
                        ? formatMoney(detail.refundAmountPaise)
                        : "No refund"
                    }
                    status={detailRefundMeta}
                  />
                </SimpleGrid>

                <Box>
                  <Text fontSize="xs" fontWeight="800" color="gray.500" textTransform="uppercase" mb={2}>
                    Refund details
                  </Text>
                  <DetailRow
                    label="Status"
                    value={detailRefundMeta?.label || "No refund required"}
                  />
                  {detailRefundUtr ? (
                    <DetailRow label="UTR / reference" value={detailRefundUtr} />
                  ) : null}
                  {detail.payment?.refundedPaise > 0 ? (
                    <DetailRow
                      label="Refunded so far"
                      value={formatMoney(detail.payment.refundedPaise)}
                    />
                  ) : null}
                </Box>

                <Box>
                  <Text fontSize="xs" fontWeight="800" color="gray.500" textTransform="uppercase" mb={2}>
                    Internal note
                  </Text>
                  <Text fontSize="sm" color="gray.700" lineHeight="tall">
                    {detail.adminNote || "No internal note yet."}
                  </Text>
                </Box>
              </VStack>
            ) : null}
          </DrawerBody>

          <DrawerFooter borderTopWidth="1px" borderColor="gray.100" bg="gray.50">
            <Flex w="100%" justify="space-between" align="center" gap={3} flexWrap="wrap">
              <Button size="sm" variant="ghost" onClick={closeDetail}>
                Close
              </Button>
              <HStack spacing={2} flexWrap="wrap" justify="flex-end">
                {canRecordManualRefund &&
                detail?.refundStatus === "manual_refund_required" ? (
                  <Button
                    size="sm"
                    colorScheme="teal"
                    leftIcon={<Icon as={FaUndoAlt} boxSize={3} />}
                    onClick={() => setRefundTarget(detail)}
                  >
                    Record refund
                  </Button>
                ) : null}
                {detail?.refundId &&
                !["not_required", "processed"].includes(detail?.refundStatus) ? (
                  <Button
                    size="sm"
                    variant="outline"
                    colorScheme="teal"
                    leftIcon={<Icon as={FaWallet} boxSize={3} />}
                    onClick={() => navigate("/owner/admin-payments")}
                  >
                    Open refund
                  </Button>
                ) : null}
                {isOwner && isFeeActionable(detail) ? (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      colorScheme="green"
                      onClick={() =>
                        setConfirm({
                          bookingId: detail.bookingId,
                          bookingCode: detail.bookingCode,
                          feePaise: detail.feePaise,
                          action: "collect",
                        })
                      }
                    >
                      Mark collected
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      colorScheme="orange"
                      onClick={() =>
                        setConfirm({
                          bookingId: detail.bookingId,
                          bookingCode: detail.bookingCode,
                          feePaise: detail.feePaise,
                          action: "waive",
                        })
                      }
                    >
                      Waive
                    </Button>
                  </>
                ) : null}
                <Button
                  size="sm"
                  variant="outline"
                  colorScheme="blue"
                  leftIcon={<Icon as={FaInfoCircle} boxSize={3} />}
                  onClick={() =>
                    setNoteModal({
                      bookingId: detail.bookingId,
                      bookingCode: detail.bookingCode,
                      note: detail.adminNote || "",
                    })
                  }
                >
                  Note
                </Button>
              </HStack>
            </Flex>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      <ConfirmDialog
        isOpen={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={runFeeAction}
        isLoading={actionBusy}
        title={
          confirm?.action === "waive"
            ? `Waive ${formatMoney(confirm?.feePaise)} fee?`
            : `Mark ${formatMoney(confirm?.feePaise)} as collected?`
        }
        description={
          confirm?.action === "waive"
            ? `Booking #${confirm?.bookingCode} stays cancelled. The fee is recorded as waived for audit.`
            : `Confirm you received this fee outside the app for booking #${confirm?.bookingCode}. This records the payment; it does not charge the customer.`
        }
        confirmLabel={
          confirm?.action === "waive" ? "Waive fee" : "Mark collected"
        }
        confirmColorScheme={confirm?.action === "waive" ? "orange" : "green"}
      />

      <Modal
        isOpen={Boolean(noteModal)}
        onClose={() => (noteBusy ? null : setNoteModal(null))}
        isCentered
        size="md"
      >
        <ModalOverlay />
        <ModalContent borderRadius="16px">
          <ModalHeader fontSize="md">
            Cancellation note · #{noteModal?.bookingCode}
          </ModalHeader>
          <ModalCloseButton isDisabled={noteBusy} />
          <ModalBody>
            <Text fontSize="sm" color="gray.500" mb={3}>
              Internal operations note for this cancellation. Visible to
              Admins and the Owner.
            </Text>
            <Textarea
              value={noteModal?.note || ""}
              onChange={(event) =>
                setNoteModal((prev) =>
                  prev ? { ...prev, note: event.target.value } : prev
                )
              }
              placeholder="Add context for the cancellation, fee decision, or follow-up."
              rows={5}
              maxLength={2000}
            />
          </ModalBody>
          <ModalFooter>
            <Button
              variant="ghost"
              mr={3}
              onClick={() => setNoteModal(null)}
              isDisabled={noteBusy}
            >
              Cancel
            </Button>
            <Button
              colorScheme="blue"
              onClick={saveNote}
              isLoading={noteBusy}
            >
              Save note
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <ManualRefundModal
        isOpen={Boolean(refundTarget)}
        onClose={() => (refundBusy ? null : setRefundTarget(null))}
        onConfirm={recordRefund}
        amountPaise={Number(refundTarget?.refundAmountPaise || 0)}
        title={`Record cancellation refund · #${refundTarget?.bookingCode || ""}`}
        subtitle="Only record this after the customer has actually received the transfer."
        isSubmitting={refundBusy}
      />
    </VStack>
  );
}

export default function CancellationManagement() {
  return <CancellationManagementContent />;
}
