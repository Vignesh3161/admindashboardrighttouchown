import React, { useCallback, useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  HStack,
  Icon,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  SimpleGrid,
  Spinner,
  Text,
  VStack,
  useColorMode,
} from "@chakra-ui/react";
import {
  FaExclamationTriangle,
  FaRupeeSign,
  FaSearch,
  FaShieldAlt,
  FaSyncAlt,
  FaUserShield,
} from "react-icons/fa";
import { useAppToast } from "components/feedback";
import {
  getPenaltyPolicy,
  listComplaints,
  updatePenaltyPolicy,
} from "api/refundsComplaints";
import { parseRupeesToPaise } from "utils/money";
import { formatInr } from "./FinancialBreakdown";
import TechnicianSearchCombobox from "./TechnicianSearchCombobox";

const STATUS_FILTERS = [
  { value: "all", label: "All penalty cases" },
  { value: "pending", label: "Pending approval" },
  { value: "applied", label: "Applied" },
  { value: "reversed", label: "Reversed" },
  { value: "rejected", label: "Rejected" },
  { value: "waived", label: "Waived" },
];

const STATUS_META = {
  pending_investigation: { label: "Pending investigation", color: "orange" },
  pending_owner_approval: { label: "Pending owner approval", color: "orange" },
  applying: { label: "Applying", color: "blue" },
  applied: { label: "Applied", color: "green" },
  reversal_recommended: { label: "Reversal recommended", color: "purple" },
  reversed: { label: "Reversed", color: "purple" },
  partially_reversed: { label: "Partially reversed", color: "purple" },
  rejected: { label: "Rejected", color: "red" },
  waived: { label: "Waived", color: "gray" },
};

const resolveTechnician = (report) => {
  const technician = report?.technicianId;
  if (!technician || typeof technician !== "object") {
    return { technicianId: technician || "", name: "Technician", mobile: "" };
  }
  const user = technician.userId || {};
  const name =
    technician.name ||
    (user.fname
      ? `${user.fname} ${user.lname || ""}`.trim()
      : "") ||
    "Technician";
  return {
    technicianId: technician._id || technician.id || "",
    name,
    mobile: user.mobileNumber || technician.mobileNumber || "",
  };
};

const matchesStatus = (penaltyStatus, filter) => {
  if (filter === "all") return true;
  if (filter === "pending") {
    return String(penaltyStatus || "").startsWith("pending");
  }
  if (filter === "reversed") {
    return String(penaltyStatus || "").includes("reversed");
  }
  return penaltyStatus === filter;
};

const formatCaseDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

function Metric({ label, value, tone }) {
  return (
    <Box bg="whiteAlpha.700" p={2.5} borderRadius="10px">
      <Text fontSize="3xs" color="gray.500" textTransform="uppercase" fontWeight="700">
        {label}
      </Text>
      <Text fontSize="sm" fontWeight="800" color={tone || "gray.800"}>
        {value}
      </Text>
    </Box>
  );
}

export default function PenaltyPolicyTab({
  technicians = [],
  isOwner = false,
  onRecordManualPenalty,
  onChanged,
}) {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [policyPaise, setPolicyPaise] = useState(0);
  const [policyDraft, setPolicyDraft] = useState("");
  const [policySource, setPolicySource] = useState("");
  const [policyLoading, setPolicyLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedTechId, setSelectedTechId] = useState("");

  const loadCases = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const { data, error } = await listComplaints({ status: "all" });
      if (error) {
        setErrorMsg(error);
        setCases([]);
        return;
      }
      const reports = data?.result?.reports || data?.reports || [];
      setCases(
        reports.filter(
          (report) => report.penaltyStatus && report.penaltyStatus !== "none"
        )
      );
    } catch (err) {
      setErrorMsg(err?.message || "Failed to load penalty cases.");
      setCases([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPolicy = useCallback(async () => {
    setPolicyLoading(true);
    try {
      const { data, error } = await getPenaltyPolicy();
      if (error) {
        toast.error(error, { title: "Penalty policy", duration: 4000 });
        return;
      }
      const policy = data?.result?.policy || data?.policy || null;
      const amount = Number(policy?.amountPaise || 0);
      setPolicyPaise(Number.isFinite(amount) ? amount : 0);
      setPolicyDraft(String(Number.isFinite(amount) ? amount / 100 : 0));
      setPolicySource(policy?.source || "");
    } catch (err) {
      toast.error(err?.message || "Failed to load penalty policy.", {
        title: "Penalty policy",
        duration: 4000,
      });
    } finally {
      setPolicyLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCases();
    loadPolicy();
  }, [loadCases, loadPolicy]);

  const handleRefresh = () => {
    loadCases();
    loadPolicy();
  };

  const draftPaise = parseRupeesToPaise(policyDraft);
  const policyDirty = draftPaise !== null && draftPaise !== policyPaise;

  const handleSavePolicy = async () => {
    if (!isOwner) {
      toast.error("Owner access is required to change the penalty policy.", {
        title: "Access denied",
        duration: 4000,
      });
      return;
    }
    if (!draftPaise) {
      toast.error("Enter a valid penalty amount greater than ₹0 (up to two decimals).", {
        title: "Invalid policy amount",
        duration: 4000,
      });
      return;
    }

    setSavingPolicy(true);
    try {
      const { data, error } = await updatePenaltyPolicy({ amountPaise: draftPaise });
      if (error) {
        toast.error(error, { title: "Penalty policy", duration: 4000 });
        return;
      }
      const saved = Number(data?.result?.policy?.amountPaise ?? draftPaise);
      setPolicyPaise(Number.isFinite(saved) ? saved : draftPaise);
      setPolicyDraft(String((Number.isFinite(saved) ? saved : draftPaise) / 100));
      setPolicySource("global_setting");
      toast({
        title: "Penalty policy updated",
        description: "New penalty recommendations will use this amount.",
        status: "success",
        duration: 3000,
      });
      onChanged && onChanged();
    } catch (err) {
      toast.error(err?.message || "Failed to update penalty policy.", {
        title: "Penalty policy",
        duration: 4000,
      });
    } finally {
      setSavingPolicy(false);
    }
  };

  const stats = useMemo(() => {
    return cases.reduce(
      (acc, report) => {
        acc.total += 1;
        acc.duesPaise += Number(report.penaltyDuesPaise || 0);
        acc.recoveredPaise += Number(report.payoutRecoveredPaise || 0);
        acc.appliedPaise += Number(report.penaltyAppliedPaise || 0);
        if (String(report.penaltyStatus || "").startsWith("pending")) {
          acc.pending += 1;
        }
        return acc;
      },
      { total: 0, pending: 0, duesPaise: 0, recoveredPaise: 0, appliedPaise: 0 }
    );
  }, [cases]);

  const filteredCases = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return cases.filter((report) => {
      if (!matchesStatus(report.penaltyStatus, statusFilter)) return false;
      const tech = resolveTechnician(report);
      if (
        selectedTechId &&
        String(tech.technicianId) !== String(selectedTechId)
      ) {
        return false;
      }
      if (!query) return true;
      return [
        tech.name,
        tech.mobile,
        report.complaint,
        report.category,
        report._id,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [cases, searchTerm, selectedTechId, statusFilter]);

  const cardBg = isDark ? "gray.800" : "white";
  const borderedBg = isDark ? "gray.850" : "gray.50";
  const borderColor = isDark ? "gray.700" : "gray.200";

  return (
    <VStack spacing={5} align="stretch">
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={5}>
        <Box
          p={5}
          borderRadius="18px"
          bg={cardBg}
          border="1px solid"
          borderColor={borderColor}
          boxShadow="sm"
        >
          <HStack spacing={2.5} mb={3}>
            <Icon as={FaShieldAlt} color="teal.500" />
            <Text fontSize="sm" fontWeight="800">
              Global penalty policy
            </Text>
            {policySource && (
              <Badge colorScheme="teal" variant="subtle" fontSize="3xs">
                {policySource === "global_setting" ? "CUSTOM" : "DEFAULT"}
              </Badge>
            )}
          </HStack>

          <Text fontSize="xs" color="gray.500" mb={4}>
            Default amount for post-completion cancellation penalties. Owner
            approval is still required before any case is applied.
          </Text>

          {policyLoading ? (
            <HStack py={4} justify="center">
              <Spinner size="sm" />
            </HStack>
          ) : (
            <VStack align="stretch" spacing={3}>
              <FormControl isRequired>
                <FormLabel fontSize="xs" fontWeight="700">
                  Post-completion cancellation penalty (₹)
                </FormLabel>
                <InputGroup size="md" maxW="260px">
                  <InputLeftElement pointerEvents="none">
                    <Icon as={FaRupeeSign} color="gray.400" />
                  </InputLeftElement>
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    borderRadius="10px"
                    value={policyDraft}
                    onChange={(event) => setPolicyDraft(event.target.value)}
                    fontWeight="700"
                    isDisabled={savingPolicy}
                  />
                </InputGroup>
                <FormHelperText fontSize="2xs">
                  Current saved amount: {formatInr(policyPaise)}
                </FormHelperText>
              </FormControl>

              <HStack spacing={3}>
                <Button
                  size="sm"
                  colorScheme="teal"
                  borderRadius="10px"
                  fontWeight="700"
                  onClick={handleSavePolicy}
                  isLoading={savingPolicy}
                  isDisabled={!isOwner || !policyDirty || !draftPaise}
                >
                  Save policy
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  borderRadius="10px"
                  leftIcon={<FaSyncAlt />}
                  onClick={loadPolicy}
                  isDisabled={savingPolicy}
                >
                  Reload
                </Button>
              </HStack>

              {!isOwner && (
                <Alert status="warning" borderRadius="10px">
                  <AlertIcon />
                  <AlertDescription fontSize="xs">
                    Owner access is required to change the penalty policy.
                  </AlertDescription>
                </Alert>
              )}
            </VStack>
          )}
        </Box>

        <Box
          p={5}
          borderRadius="18px"
          bg={cardBg}
          border="1px solid"
          borderColor={borderColor}
          boxShadow="sm"
        >
          <HStack spacing={2.5} mb={3}>
            <Icon as={FaUserShield} color="teal.500" />
            <Text fontSize="sm" fontWeight="800">
              Penalty recovery overview
            </Text>
          </HStack>

          <SimpleGrid columns={{ base: 2, md: 3 }} spacing={3}>
            <Metric label="Open cases" value={String(stats.pending)} />
            <Metric
              label="Wallet applied"
              value={formatInr(stats.appliedPaise)}
              tone="green.600"
            />
            <Metric
              label="Recovered from payouts"
              value={formatInr(stats.recoveredPaise)}
              tone="purple.600"
            />
            <Metric
              label="Outstanding dues"
              value={formatInr(stats.duesPaise)}
              tone="red.500"
            />
            <Metric label="Total cases" value={String(stats.total)} />
          </SimpleGrid>

          <Alert status="info" borderRadius="10px" mt={4}>
            <AlertIcon />
            <AlertDescription fontSize="xs">
              Penalties debit the wallet first; any remainder becomes
              outstanding dues and is recovered from future payouts or manual
              collections.
            </AlertDescription>
          </Alert>
        </Box>
      </SimpleGrid>

      <Box
        p={{ base: 4, md: 5 }}
        borderRadius="18px"
        bg={cardBg}
        border="1px solid"
        borderColor={borderColor}
        boxShadow="sm"
      >
        <Flex
          justify="space-between"
          align={{ base: "flex-start", md: "center" }}
          direction={{ base: "column", md: "row" }}
          gap={3}
          mb={4}
        >
          <HStack spacing={2.5}>
            <Icon as={FaExclamationTriangle} color="orange.400" />
            <Box>
              <Text fontSize="sm" fontWeight="800">
                Penalty cases & dues
              </Text>
              <Text fontSize="2xs" color="gray.500">
                {filteredCases.length} of {cases.length} case(s)
              </Text>
            </Box>
          </HStack>

          <Button
            size="xs"
            variant="outline"
            borderRadius="8px"
            leftIcon={<FaSyncAlt />}
            onClick={handleRefresh}
            isLoading={loading}
          >
            Refresh
          </Button>
        </Flex>

        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={3} mb={4}>
          <InputGroup size="sm">
            <InputLeftElement pointerEvents="none">
              <Icon as={FaSearch} color="gray.400" />
            </InputLeftElement>
            <Input
              borderRadius="10px"
              placeholder="Search technician, case or complaint..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              bg={isDark ? "gray.900" : "white"}
              fontWeight="600"
              fontSize="xs"
            />
          </InputGroup>

          <TechnicianSearchCombobox
            technicians={technicians}
            selectedTechId={selectedTechId}
            onSelect={setSelectedTechId}
            allowAll
            allLabel="All technicians"
            placeholder="All technicians"
            isDark={isDark}
            width="full"
          />

          <Select
            size="sm"
            borderRadius="10px"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            bg={isDark ? "gray.900" : "white"}
            fontWeight="600"
            fontSize="xs"
          >
            {STATUS_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </SimpleGrid>

        {loading ? (
          <HStack py={10} justify="center">
            <Spinner />
          </HStack>
        ) : errorMsg ? (
          <Alert status="error" borderRadius="12px">
            <AlertIcon />
            <AlertDescription fontSize="sm">{errorMsg}</AlertDescription>
          </Alert>
        ) : filteredCases.length === 0 ? (
          <Box py={8} textAlign="center">
            <Text fontSize="sm" fontWeight="700" color="gray.500">
              No penalty cases match these filters.
            </Text>
          </Box>
        ) : (
          <VStack spacing={3} align="stretch">
            {filteredCases.map((report) => {
              const tech = resolveTechnician(report);
              const meta =
                STATUS_META[report.penaltyStatus] || {
                  label: report.penaltyStatus,
                  color: "gray",
                };
              const approvedPaise = Number(
                report.approvedPenaltyPaise ||
                  report.penaltyAmountPaise ||
                  report.policyAmountPaise ||
                  0
              );
              const appliedPaise = Number(report.penaltyAppliedPaise || 0);
              const duesPaise = Number(report.penaltyDuesPaise || 0);
              const recoveredPaise = Number(report.payoutRecoveredPaise || 0);

              return (
                <Box
                  key={report._id}
                  p={4}
                  borderRadius="14px"
                  bg={borderedBg}
                  border="1px solid"
                  borderColor={borderColor}
                >
                  <Flex
                    justify="space-between"
                    align="flex-start"
                    gap={3}
                    flexWrap="wrap"
                  >
                    <VStack align="flex-start" spacing={1} flex="1">
                      <HStack spacing={2} flexWrap="wrap">
                        <Text fontSize="sm" fontWeight="800">
                          {tech.name}
                        </Text>
                        <Badge colorScheme={meta.color} fontSize="3xs">
                          {meta.label}
                        </Badge>
                        {tech.mobile && (
                          <Text fontSize="2xs" color="gray.500">
                            {tech.mobile}
                          </Text>
                        )}
                      </HStack>
                      <Text fontSize="2xs" color="gray.500">
                        Case #{String(report._id).slice(-8).toUpperCase()} •{" "}
                        {report.category || "Complaint"} •{" "}
                        {formatCaseDate(report.createdAt)}
                      </Text>
                      <Text fontSize="xs" color="gray.600" noOfLines={2}>
                        {report.complaint || "No complaint summary provided."}
                      </Text>
                    </VStack>

                    <VStack align="flex-end" spacing={0}>
                      <Text fontSize="3xs" color="gray.500" textTransform="uppercase" fontWeight="700">
                        Dues remaining
                      </Text>
                      <Text
                        fontSize="md"
                        fontWeight="800"
                        color={duesPaise > 0 ? "red.500" : "green.600"}
                      >
                        {formatInr(duesPaise)}
                      </Text>
                    </VStack>
                  </Flex>

                  <SimpleGrid
                    columns={{ base: 2, md: 4 }}
                    spacing={2.5}
                    mt={3}
                  >
                    <Metric
                      label="Approved penalty"
                      value={formatInr(approvedPaise)}
                    />
                    <Metric
                      label="Wallet applied"
                      value={formatInr(appliedPaise)}
                      tone="green.600"
                    />
                    <Metric
                      label="Payout recovered"
                      value={formatInr(recoveredPaise)}
                      tone="purple.600"
                    />
                    <Metric
                      label="Dues remaining"
                      value={formatInr(duesPaise)}
                      tone={duesPaise > 0 ? "red.500" : "green.600"}
                    />
                  </SimpleGrid>

                  {duesPaise > 0 && onRecordManualPenalty && (
                    <HStack justify="flex-end" mt={3}>
                      <Button
                        size="xs"
                        variant="outline"
                        colorScheme="red"
                        borderRadius="8px"
                        leftIcon={<FaRupeeSign />}
                        onClick={() =>
                          onRecordManualPenalty(tech.technicianId)
                        }
                      >
                        Record manual penalty
                      </Button>
                    </HStack>
                  )}
                </Box>
              );
            })}
          </VStack>
        )}
      </Box>
    </VStack>
  );
}

PenaltyPolicyTab.propTypes = {
  technicians: PropTypes.array,
  isOwner: PropTypes.bool,
  onRecordManualPenalty: PropTypes.func,
  onChanged: PropTypes.func,
};
