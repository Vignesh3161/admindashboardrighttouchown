import React, { useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import AppModal from "components/common/AppModal";
import { useAppToast } from "components/feedback";
import {
  Button,
  VStack,
  HStack,
  Flex,
  FormControl,
  FormHelperText,
  FormLabel,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Textarea,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Text,
  Box,
  Badge,
  Divider,
  SimpleGrid,
  Avatar,
  Icon,
  useColorMode,
} from "@chakra-ui/react";
import { FaCheckCircle, FaShieldAlt, FaInfoCircle } from "react-icons/fa";
import { approveWithdrawal, approveManualPayout, getWithdrawalDetails } from "api/wallet";
import { parseRupeesToPaise } from "utils/money";
import FinancialBreakdown, { formatInr } from "./FinancialBreakdown";
import { normalizeWithdrawal } from "./withdrawalNormalize";

const DUAL_APPROVAL_THRESHOLD_PAISE = 1000000;

export default function ApproveWithdrawalModal({
  isOpen,
  onClose,
  withdrawal,
  currentUser,
  onSuccess,
}) {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const [adminNote, setAdminNote] = useState("");
  const [tdsRupees, setTdsRupees] = useState("");
  const [tdsSection, setTdsSection] = useState("194O");
  const [prePayoutContext, setPrePayoutContext] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState("");

  const normalized = useMemo(() => normalizeWithdrawal(withdrawal || {}), [withdrawal]);
  const requestedPaise = normalized.requestedAmountPaise || 0;
  const tdsPaise = parseRupeesToPaise(tdsRupees) || 0;
  const netPaise = Math.max(0, requestedPaise - tdsPaise);

  const isHighValue = requestedPaise >= DUAL_APPROVAL_THRESHOLD_PAISE;
  const isDualApproval = Boolean(
    normalized.requiresApproval ||
      normalized.requiresDualApproval ||
      (normalized.origin === "admin_direct" && isHighValue)
  );
  const isManualPayoutApproval =
    normalized.origin === "admin_direct" && isDualApproval;

  const currentUserId = currentUser?._id || currentUser?.id || currentUser?.userId;
  const initiatorId =
    normalized.initiatedBy?.actorId ||
    normalized.initiatedBy?._id ||
    normalized.initiatedBy?.id ||
    normalized.initiatedBy ||
    normalized.createdBy;
  const isInitiator = Boolean(
    initiatorId && currentUserId && String(initiatorId) === String(currentUserId)
  );

  useEffect(() => {
    let active = true;
    if (isOpen) {
      setAdminNote("");
      setTdsRupees(
        normalized.tdsDeductedPaise > 0
          ? (normalized.tdsDeductedPaise / 100).toFixed(2)
          : ""
      );
      setTdsSection(normalized.tdsSection || "194O");
      setPrePayoutContext(normalized.prePayoutContext || null);
      setErrorMsg("");
      setIsSubmitting(false);

      if (normalized._id && !normalized.prePayoutContext) {
        getWithdrawalDetails(normalized._id).then(({ data }) => {
          if (!active) return;
          const ctx = data?.result?.prePayoutContext || data?.prePayoutContext;
          if (ctx) setPrePayoutContext(ctx);
        });
      }
    }
    return () => {
      active = false;
    };
  }, [isOpen, normalized._id, normalized.tdsDeductedPaise, normalized.tdsSection, normalized.prePayoutContext]);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (submittingRef.current) return;
    setErrorMsg("");

    if (isInitiator) {
      setErrorMsg(
        "Dual control violation: You initiated this admin-direct payout and cannot approve it yourself. A second administrator must approve it."
      );
      return;
    }

    if (requestedPaise <= 0) {
      setErrorMsg("This withdrawal has no payable amount. Cancel it instead.");
      return;
    }

    if (tdsPaise < 0 || tdsPaise >= requestedPaise) {
      setErrorMsg("TDS deducted must be less than the gross requested payout amount.");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const result = isManualPayoutApproval
        ? await approveManualPayout(normalized._id)
        : await approveWithdrawal(normalized._id, {
            adminNote: adminNote.trim() || undefined,
            ...(tdsPaise > 0 ? { tdsDeductedPaise: tdsPaise, tdsSection } : {}),
          });
      const { data, error } = result;

      if (error) {
        setErrorMsg(error);
        return;
      }

      toast({
        title: isDualApproval ? "Dual Approval Granted" : "Withdrawal Approved",
        description: `${formatInr(netPaise)} approved for offline bank transfer${tdsPaise > 0 ? ` (after ${formatInr(tdsPaise)} TDS)` : ""}.`,
        status: "success",
        duration: 4000,
        isClosable: true,
      });

      onSuccess && onSuccess(data);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Failed to approve withdrawal.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const techName =
    normalized?.technician?.name ||
    normalized?.technicianName ||
    (normalized?.technicianId?.userId?.fname
      ? `${normalized.technicianId.userId.fname} ${normalized.technicianId.userId.lname || ""}`.trim()
      : "Technician");

  const techPhone =
    normalized?.technician?.phone ||
    normalized?.technicianId?.userId?.mobileNumber ||
    normalized?.technicianId?.mobileNumber ||
    "";

  const bank =
    normalized?.bankDetails ||
    normalized?.technician?.bankDetails ||
    normalized?.technicianId?.bankDetails ||
    {};
  const rawAcc = String(bank?.accountNumber || normalized?.payoutDestination || "").replace(/\s/g, "");
  const maskedAcc = rawAcc.length >= 4 ? `••••${rawAcc.slice(-4)}` : rawAcc || "Not linked";

  const legacyDeductions = [
    { label: "Commission", paise: normalized.commissionDeductionPaise || 0 },
    { label: "Penalty", paise: normalized.penaltyDeductionPaise || 0 },
    { label: "Other", paise: normalized.otherDeductionsPaise || 0 },
  ].filter((row) => row.paise > 0);

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="5xl"
      maxW={{ base: "96vw", md: "960px", lg: "1100px", xl: "1180px" }}
      bodyMaxH="78vh"
      isCentered
      closeOnOverlayClick={!isSubmitting}
      headerBg="blue.800"
      headerColor="white"
      closeButtonColor="white"
      title={
        <HStack justify="space-between" align="center" w="full" pr={4}>
          <HStack spacing={3}>
            <Flex w="40px" h="40px" borderRadius="10px" bg="blue.700" color="white" align="center" justify="center">
              <Icon as={isDualApproval ? FaShieldAlt : FaCheckCircle} boxSize={5} />
            </Flex>
            <Box>
              <Text fontSize="lg" fontWeight="800">
                {isDualApproval ? "Dual-Control Payout Approval" : "Approve Withdrawal Request"}
              </Text>
              <Text fontSize="xs" color="blue.200" fontFamily="mono">
                Withdrawal #{normalized?._id} • {techName}
              </Text>
            </Box>
          </HStack>
          <Badge colorScheme={isDualApproval ? "purple" : "blue"} px={3} py={1} borderRadius="full" fontSize="2xs" fontWeight="800">
            {isDualApproval ? "DUAL APPROVAL (MAKER-CHECKER)" : "ADMIN APPROVAL"}
          </Badge>
        </HStack>
      }
      footer={
        <HStack spacing={3} justify="space-between" w="full">
          <Text fontSize="xs" color="gray.500">
            {isDualApproval
              ? "Second admin confirmation authorizes the full payout."
              : "Approval locks the full requested amount and moves the payout to Ready to Pay."}
          </Text>
          <HStack spacing={3}>
            <Button size="md" variant="ghost" onClick={onClose} isDisabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              size="md"
              colorScheme="blue"
              bg="blue.600"
              _hover={{ bg: "blue.700" }}
              fontWeight="800"
              px={6}
              onClick={handleSubmit}
              isLoading={isSubmitting}
              loadingText="Approving..."
              isDisabled={isInitiator || requestedPaise <= 0 || isSubmitting}
            >
              Confirm Approval ({formatInr(netPaise)})
            </Button>
          </HStack>
        </HStack>
      }
    >
      <VStack spacing={5} align="stretch" as="form" onSubmit={handleSubmit} py={1}>
        {isInitiator && (
          <Alert status="error" borderRadius="12px" variant="left-accent">
            <AlertIcon />
            <Box>
              <AlertTitle fontWeight="800" fontSize="sm">
                Maker-Checker Segregation Violation
              </AlertTitle>
              <AlertDescription fontSize="xs">
                You initiated this direct payout. A different administrator must approve it.
              </AlertDescription>
            </Box>
          </Alert>
        )}

        {isDualApproval && !isInitiator && (
          <Alert status="info" borderRadius="12px" variant="left-accent" bg="purple.50" borderColor="purple.500">
            <AlertIcon as={FaShieldAlt} color="purple.600" />
            <Box>
              <AlertTitle fontWeight="800" fontSize="sm" color="purple.900">
                Maker-Checker Verification Mode
              </AlertTitle>
              <AlertDescription fontSize="xs" color="purple.800">
                This transaction exceeds the dual-approval threshold of ₹10,000. Your approval acts as the second-admin authorization.
              </AlertDescription>
            </Box>
          </Alert>
        )}

        {errorMsg && (
          <Alert status="error" borderRadius="12px" fontSize="xs">
            <AlertIcon />
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        )}

        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
          <VStack spacing={4} align="stretch">
            <Box
              p={4}
              borderRadius="14px"
              bg={isDark ? "gray.800" : "blue.50"}
              border="1px solid"
              borderColor={isDark ? "gray.700" : "blue.200"}
            >
              <HStack spacing={3} mb={3}>
                <Avatar size="sm" name={techName} bg="blue.600" color="white" fontWeight="700" />
                <Box flex={1}>
                  <Text fontSize="sm" fontWeight="800">
                    {techName}
                  </Text>
                  <Text fontSize="2xs" color="gray.500">
                    {techPhone ? `Phone: ${techPhone}` : `Origin: ${normalized?.origin || "technician_request"}`}
                  </Text>
                </Box>
                <Badge colorScheme="blue" fontSize="2xs" px={2} py={0.5} borderRadius="full">
                  Verified
                </Badge>
              </HStack>

              <Divider borderColor={isDark ? "gray.700" : "blue.200"} mb={3} />

              <SimpleGrid columns={2} spacing={2.5} fontSize="2xs">
                <Box>
                  <Text color="gray.500">Bank / Mode</Text>
                  <Text fontWeight="700">{bank.bankName || "Bank Transfer"}</Text>
                </Box>
                <Box>
                  <Text color="gray.500">Account / VPA</Text>
                  <Text fontWeight="700" fontFamily="mono">{maskedAcc}</Text>
                </Box>
                <Box>
                  <Text color="gray.500">IFSC Code</Text>
                  <Text fontWeight="700" fontFamily="mono">{bank.ifscCode || "—"}</Text>
                </Box>
                <Box>
                  <Text color="gray.500">Gross Requested</Text>
                  <Text fontWeight="800" color="blue.600">{formatInr(requestedPaise)}</Text>
                </Box>
              </SimpleGrid>
            </Box>

            <Box>
              <Text fontSize="xs" fontWeight="800" textTransform="uppercase" letterSpacing="0.5px" color="gray.500" mb={2}>
                Approved Payout
              </Text>
              <FinancialBreakdown
                financials={{
                  requestedAmountPaise: requestedPaise,
                  commissionDeductionPaise: 0,
                  penaltyDeductionPaise: 0,
                  tdsDeductedPaise: tdsPaise,
                  tdsSection: tdsPaise > 0 ? tdsSection : null,
                  otherDeductionsPaise: 0,
                  netPayoutAmountPaise: netPaise,
                }}
                isDark={isDark}
              />
            </Box>

            <Box
              p={3.5}
              borderRadius="12px"
              bg="green.50"
              border="1.5px solid"
              borderColor="green.300"
              textAlign="center"
            >
              <Text fontSize="2xs" fontWeight="700" textTransform="uppercase" color="green.700">
                Net Amount To Be Disbursed
              </Text>
              <Text fontSize="2xl" fontWeight="900" color="green.700">
                {formatInr(netPaise)}
              </Text>
            </Box>
          </VStack>

          <VStack spacing={4} align="stretch">
            {prePayoutContext?.fyTdsThresholdCrossed && (
              <Alert status="warning" borderRadius="12px" variant="left-accent">
                <AlertIcon />
                <Box>
                  <AlertTitle fontWeight="800" fontSize="sm">
                    FY TDS Threshold Crossed ({prePayoutContext.fyLabel})
                  </AlertTitle>
                  <AlertDescription fontSize="xs">
                    Cumulative FY earnings:{" "}
                    <strong>{formatInr(prePayoutContext.fyCumulativeEarningsPaise)}</strong> (exceeds{" "}
                    {formatInr(prePayoutContext.fyTdsThresholdPaise)}). Verify whether 1% Sec 194-O TDS applies.
                  </AlertDescription>
                </Box>
              </Alert>
            )}

            <Alert status="info" borderRadius="12px" variant="left-accent">
              <AlertIcon as={FaInfoCircle} />
              <Box>
                <AlertTitle fontWeight="800" fontSize="sm">
                  Deductions Are Automated
                </AlertTitle>
                <AlertDescription fontSize="xs">
                  Commission and penalties are settled in the ledger. You may optionally withhold statutory TDS below before disbursement.
                </AlertDescription>
              </Box>
            </Alert>

            {!isManualPayoutApproval && (
              <Box
                p={3.5}
                borderRadius="12px"
                border="1px solid"
                borderColor={isDark ? "gray.700" : "gray.200"}
                bg={isDark ? "gray.900" : "gray.50"}
              >
                <Text fontSize="xs" fontWeight="800" textTransform="uppercase" letterSpacing="0.5px" mb={2.5}>
                  Optional Statutory TDS Withholding
                </Text>
                <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="700">
                      TDS Amount (₹)
                    </FormLabel>
                    <InputGroup size="sm">
                      <InputLeftElement pointerEvents="none" fontSize="xs" color="gray.500">
                        ₹
                      </InputLeftElement>
                      <Input
                        borderRadius="8px"
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={tdsRupees}
                        onChange={(e) => setTdsRupees(e.target.value)}
                        isDisabled={isSubmitting || isInitiator}
                      />
                    </InputGroup>
                    <FormHelperText fontSize="2xs">
                      Leave blank / 0 for no TDS
                    </FormHelperText>
                  </FormControl>
                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="700">
                      TDS Section
                    </FormLabel>
                    <Select
                      size="sm"
                      borderRadius="8px"
                      value={tdsSection}
                      onChange={(e) => setTdsSection(e.target.value)}
                      isDisabled={isSubmitting || isInitiator}
                    >
                      <option value="194O">Sec 194-O (E-Commerce)</option>
                      <option value="194C">Sec 194-C (Contractor)</option>
                      <option value="194J">Sec 194-J (Technical)</option>
                      <option value="MANUAL">Manual TDS</option>
                    </Select>
                  </FormControl>
                </SimpleGrid>
              </Box>
            )}

            {legacyDeductions.length > 0 && (
              <Box
                p={4}
                borderRadius="14px"
                bg={isDark ? "gray.800" : "orange.50"}
                border="1px solid"
                borderColor={isDark ? "gray.700" : "orange.200"}
              >
                <Text fontSize="xs" fontWeight="800" color="orange.700" mb={2}>
                  Legacy Deductions Recorded Earlier (Read-only)
                </Text>
                <VStack spacing={1.5} align="stretch" fontSize="xs">
                  {legacyDeductions.map((row) => (
                    <HStack key={row.label} justify="space-between">
                      <Text color="gray.600">{row.label}</Text>
                      <Text fontWeight="700">{formatInr(row.paise)}</Text>
                    </HStack>
                  ))}
                </VStack>
                <Text fontSize="2xs" color="gray.500" mt={2}>
                  These historical values are not applied again. This approval pays the full requested amount.
                </Text>
              </Box>
            )}

            <FormControl>
              <FormLabel fontSize="xs" fontWeight="800" textTransform="uppercase" letterSpacing="0.5px">
                Approval Note (Internal Audit Log)
              </FormLabel>
              <Textarea
                size="md"
                borderRadius="10px"
                rows={4}
                placeholder="Optional approval commentary for internal tracking..."
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                isDisabled={isSubmitting || isInitiator}
                fontSize="xs"
              />
            </FormControl>
          </VStack>
        </SimpleGrid>
      </VStack>
    </AppModal>
  );
}

ApproveWithdrawalModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  withdrawal: PropTypes.object,
  currentUser: PropTypes.object,
  onSuccess: PropTypes.func,
};
