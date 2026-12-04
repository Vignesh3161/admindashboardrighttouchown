import React, { useState, useEffect } from "react";
import {
  Drawer,
  DrawerOverlay,
  DrawerContent,
  DrawerHeader,
  DrawerCloseButton,
  DrawerBody,
  DrawerFooter,
  Button,
  VStack,
  HStack,
  Text,
  Box,
  Flex,
  Badge,
  Center,
  Icon,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
  useColorMode,
  Alert,
  AlertIcon,
  Tooltip,
  IconButton,
  Link,
  Image,
  Divider,
} from "@chakra-ui/react";
import {
  FaUser,
  FaFileInvoiceDollar,
  FaUniversity,
  FaCheckCircle,
  FaHistory,
  FaClock,
  FaShieldAlt,
  FaUserCog,
  FaUndoAlt,
  FaChevronRight,
  FaCopy,
  FaCheck,
  FaExternalLinkAlt,
  FaExclamationTriangle,
  FaBriefcase,
} from "react-icons/fa";
import { useAppToast } from "components/feedback";
import { getWithdrawalDetails } from "api/wallet";
import PayoutStatusBadge from "./PayoutStatusBadge";
import { DrawerSkeleton } from "components/common";
import FinancialBreakdown, { formatInr } from "./FinancialBreakdown";
import { normalizeWithdrawal } from "./withdrawalNormalize";

export default function WithdrawalDetailsDrawer({
  isOpen,
  onClose,
  withdrawalId,
  currentUser,
  isOwner = false,
  onOpenRecordTransfer,
  onOpenApprove,
  onOpenReject,
  onOpenCancel,
  onViewReceipt,
  onOpenTechnicianProfile,
  onRevertPaid,
}) {
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";
  const toast = useAppToast();

  const [loading, setLoading] = useState(false);
  const [details, setDetails] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedField, setCopiedField] = useState("");

  useEffect(() => {
    if (isOpen && withdrawalId) {
      fetchDetails(withdrawalId);
    } else {
      setDetails(null);
      setErrorMsg("");
    }
  }, [isOpen, withdrawalId]);

  const fetchDetails = async (id) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const { data, error } = await getWithdrawalDetails(id);
      if (error) {
        setErrorMsg(error);
      } else {
        setDetails(normalizeWithdrawal(data?.result || data));
      }
    } catch (err) {
      setErrorMsg(err.message || "Failed to load withdrawal details.");
    } finally {
      setLoading(false);
    }
  };

  const status = details?.status || "pending";
  const isCancelled = status === "cancelled" || status === "rejected";
  const tech = details?.technician || {};
  const fin = details?.financials || {};
  const bank = details?.bankDetails || {};
  const timestamps = details?.timestamps || {};
  const auditLogs = details?.auditHistory || [];

  const isDualApproval = Boolean(
    details?.requiresApproval ||
    details?.requiresDualApproval ||
    (details?.origin === "admin_direct" &&
      ((fin.netPayoutAmountPaise ?? 0) >= 1000000 || (fin.requestedAmountPaise ?? 0) >= 1000000))
  );

  // Mask bank account number safely (never expose raw in UI)
  const rawAcc = String(bank?.accountNumber || "").replace(/\s/g, "");
  const maskedAcc = rawAcc ? `****${rawAcc.slice(-4)}` : "Not provided";

  const copyToClipboard = (text, fieldId, label) => {
    if (!text) return;
    const clean = String(text).trim();
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(clean);
    }
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(""), 2000);
    toast({
      title: "Copied!",
      description: `${label || "Value"} copied to clipboard`,
      status: "info",
      duration: 2000,
      isClosable: true,
    });
  };

  const handleCopyAllBankDetails = () => {
    const lines = [];
    if (bank.accountHolderName || tech.name) lines.push(`Beneficiary Name: ${bank.accountHolderName || tech.name}`);
    if (bank.bankName) lines.push(`Bank Name: ${bank.bankName}`);
    if (rawAcc) lines.push(`Account Number: ${rawAcc}`);
    if (bank.ifscCode) lines.push(`IFSC Code: ${bank.ifscCode}`);
    if (bank.branchName) lines.push(`Branch: ${bank.branchName}`);
    if (bank.upiId) lines.push(`UPI ID: ${bank.upiId}`);

    if (lines.length === 0) return;
    const text = lines.join("\n");
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
    }
    setCopiedField("all");
    setTimeout(() => setCopiedField(""), 2000);
    toast({
      title: "All Bank Details Copied!",
      description: "Beneficiary details copied to clipboard in transfer format.",
      status: "success",
      duration: 2500,
      isClosable: true,
    });
  };

  return (
    <Drawer isOpen={isOpen} placement="right" size="xl" onClose={onClose}>
      <DrawerOverlay backdropFilter="blur(4px)" />
      <DrawerContent
        minW={{ base: "100%", md: "680px", lg: "780px" }}
        maxW={{ base: "100%", md: "820px" }}
        bg={isDark ? "gray.900" : "white"}
        color={isDark ? "gray.100" : "gray.800"}
      >
        <DrawerHeader
          borderBottomWidth="1px"
          borderColor={isDark ? "gray.700" : "gray.200"}
          bg={isDark ? "gray.800" : "gray.50"}
          py={4}
          px={6}
        >
          <HStack justify="space-between" align="center" pr={8}>
            <Box>
              <Text fontSize="md" fontWeight="bold">
                Withdrawal Details
              </Text>
              <Text fontSize="2xs" color="gray.500" fontFamily="mono">
                ID: #{withdrawalId}
              </Text>
            </Box>
            <PayoutStatusBadge status={status} size="sm" />
          </HStack>
        </DrawerHeader>
        <DrawerCloseButton top={4} right={4} />

        <DrawerBody p={6}>
          {loading ? (
            <DrawerSkeleton />
          ) : errorMsg ? (
            <Center py={16}>
              <VStack spacing={3}>
                <Text fontSize="sm" color="red.500" fontWeight="600">{errorMsg}</Text>
                <Button size="xs" onClick={() => fetchDetails(withdrawalId)}>Retry</Button>
              </VStack>
            </Center>
          ) : details ? (
            <VStack spacing={5} align="stretch">
              {/* Payment Flow Progress Tracker */}
              <Box
                p={3.5}
                borderRadius="14px"
                bg={isDark ? "gray.800" : "teal.50"}
                border="1px solid"
                borderColor={isDark ? "gray.700" : "teal.200"}
              >
                <Text fontSize="3xs" fontWeight="800" textTransform="uppercase" letterSpacing="0.5px" color="teal.700" mb={2}>
                  Payment Lifecycle Progression
                </Text>
                <HStack spacing={1} justify="space-between" fontSize="3xs" fontWeight="700">
                  <Badge
                    colorScheme={isCancelled ? "red" : "green"}
                    px={2}
                    py={0.5}
                    borderRadius="full"
                  >
                    1. Requested
                  </Badge>
                  <Icon as={FaChevronRight} color="gray.400" boxSize={2.5} />
                  <Badge
                    colorScheme={
                      isCancelled
                        ? "gray"
                        : status === "approved" || status === "paid"
                        ? "green"
                        : "orange"
                    }
                    px={2}
                    py={0.5}
                    borderRadius="full"
                  >
                    2. Approved
                  </Badge>
                  <Icon as={FaChevronRight} color="gray.400" boxSize={2.5} />
                  <Badge
                    colorScheme={
                      status === "paid" ? "green" : status === "approved" ? "blue" : "gray"
                    }
                    px={2}
                    py={0.5}
                    borderRadius="full"
                  >
                    3. Bank Transfer
                  </Badge>
                  <Icon as={FaChevronRight} color="gray.400" boxSize={2.5} />
                  <Badge
                    colorScheme={
                      status === "paid"
                        ? "green"
                        : status === "failed"
                        ? "red"
                        : "gray"
                    }
                    px={2}
                    py={0.5}
                    borderRadius="full"
                  >
                    4. Settled / Paid
                  </Badge>
                </HStack>
              </Box>

              {/* Dual-Approval Alert if applicable */}
              {isDualApproval && (status === "pending" || status === "requested") && (
                  <Alert status="warning" borderRadius="12px" fontSize="xs" py={2.5}>
                    <AlertIcon as={FaShieldAlt} color="purple.500" />
                    <Box>
                      <Text fontWeight="800" color="purple.800">
                        Dual-Approval Required (Maker-Checker Policy)
                      </Text>
                      <Text color="gray.600" fontSize="2xs">
                        This high-value admin-direct payout requires sign-off from a second administrator before bank disbursement.
                      </Text>
                    </Box>
                  </Alert>
                )}

              {/* Financial Breakdown Card */}
              <Box>
                <Text fontSize="xs" fontWeight="700" textTransform="uppercase" color="gray.500" mb={2}>
                  Financial Breakdown
                </Text>
                <FinancialBreakdown financials={fin} isDark={isDark} />
              </Box>

              {/* Technician Info Card */}
              <Box
                p={4}
                borderRadius="14px"
                bg={isDark ? "gray.800" : "gray.50"}
                border="1px solid"
                borderColor={isDark ? "gray.700" : "gray.200"}
              >
                <HStack justify="space-between" mb={2}>
                  <HStack spacing={2}>
                    <Icon as={FaUser} color="teal.500" />
                    <Text fontSize="xs" fontWeight="700">Technician Information</Text>
                  </HStack>
                  {tech.payoutBlocked && (
                    <Badge colorScheme="red" fontSize="2xs">
                      PAYOUTS FROZEN
                    </Badge>
                  )}
                </HStack>
                <VStack spacing={1.5} align="stretch" fontSize="xs">
                  <HStack justify="space-between">
                    <Text color="gray.500">Name:</Text>
                    <Text fontWeight="600">{tech.name || "N/A"}</Text>
                  </HStack>
                  <HStack justify="space-between">
                    <Text color="gray.500">Phone:</Text>
                    <Text fontWeight="600">{tech.mobileNumber || "N/A"}</Text>
                  </HStack>
                  <HStack justify="space-between">
                    <Text color="gray.500">Email:</Text>
                    <Text fontWeight="600">{tech.email || "N/A"}</Text>
                  </HStack>
                  <HStack justify="space-between">
                    <Text color="gray.500">Origin:</Text>
                    <Badge colorScheme={details.origin === "admin_direct" ? "purple" : "teal"} fontSize="2xs">
                      {details.origin === "admin_direct" ? "Admin Direct" : "Technician Requested"}
                    </Badge>
                  </HStack>
                </VStack>

                {/* Inspect Technician Button */}
                <Button
                  mt={3}
                  size="xs"
                  w="full"
                  variant="outline"
                  colorScheme="teal"
                  leftIcon={<FaUserCog />}
                  onClick={() => {
                    onClose();
                    onOpenTechnicianProfile &&
                      onOpenTechnicianProfile(tech._id || tech.technicianId || tech.id);
                  }}
                >
                  Inspect Full Wallet & Liquidity Profile
                </Button>
              </Box>

              {/* Bank & Destination Details (Masked) */}
              <Box
                p={4}
                borderRadius="14px"
                bg={isDark ? "gray.800" : "blue.50"}
                border="1px solid"
                borderColor={isDark ? "gray.700" : "blue.200"}
              >
                <Flex justify="space-between" align="center" mb={2.5}>
                  <HStack spacing={2}>
                    <Icon as={FaUniversity} color="blue.500" />
                    <Text fontSize="xs" fontWeight="700">Bank Settlement Destination</Text>
                    <Badge colorScheme={bank.bankVerified ? "green" : "orange"} fontSize="2xs">
                      {bank.bankVerified ? "KYC VERIFIED" : "VERIFICATION PENDING"}
                    </Badge>
                  </HStack>
                  {(rawAcc || bank.upiId) && (
                    <Button
                      size="2xs"
                      colorScheme={copiedField === "all" ? "green" : "blue"}
                      variant="solid"
                      leftIcon={<Icon as={copiedField === "all" ? FaCheck : FaCopy} boxSize={2.5} />}
                      onClick={handleCopyAllBankDetails}
                    >
                      {copiedField === "all" ? "Copied All" : "Copy All"}
                    </Button>
                  )}
                </Flex>
                <VStack spacing={2} align="stretch" fontSize="xs">
                  <HStack justify="space-between">
                    <Text color="gray.500">Account Holder:</Text>
                    <HStack spacing={1}>
                      <Text fontWeight="600">{bank.accountHolderName || tech.name || "N/A"}</Text>
                      {(bank.accountHolderName || tech.name) && (
                        <Tooltip label="Copy Name">
                          <IconButton
                            size="2xs"
                            icon={<Icon as={copiedField === "name" ? FaCheck : FaCopy} boxSize={2.5} />}
                            variant="ghost"
                            colorScheme={copiedField === "name" ? "green" : "blue"}
                            onClick={() => copyToClipboard(bank.accountHolderName || tech.name, "name", "Account Holder")}
                            aria-label="Copy Account Holder"
                          />
                        </Tooltip>
                      )}
                    </HStack>
                  </HStack>
                  <HStack justify="space-between">
                    <Text color="gray.500">Bank Name:</Text>
                    <HStack spacing={1}>
                      <Text fontWeight="600">{bank.bankName || "N/A"}</Text>
                      {bank.bankName && (
                        <Tooltip label="Copy Bank Name">
                          <IconButton
                            size="2xs"
                            icon={<Icon as={copiedField === "bank" ? FaCheck : FaCopy} boxSize={2.5} />}
                            variant="ghost"
                            colorScheme={copiedField === "bank" ? "green" : "blue"}
                            onClick={() => copyToClipboard(bank.bankName, "bank", "Bank Name")}
                            aria-label="Copy Bank Name"
                          />
                        </Tooltip>
                      )}
                    </HStack>
                  </HStack>
                  <HStack justify="space-between">
                    <Text color="gray.500">Account Number:</Text>
                    <HStack spacing={1}>
                      <Text fontWeight="700" fontFamily="mono">{maskedAcc}</Text>
                      {rawAcc && (
                        <Tooltip label="Copy Full Account Number">
                          <IconButton
                            size="2xs"
                            icon={<Icon as={copiedField === "account" ? FaCheck : FaCopy} boxSize={2.5} />}
                            variant="ghost"
                            colorScheme={copiedField === "account" ? "green" : "blue"}
                            onClick={() => copyToClipboard(rawAcc, "account", "Account Number")}
                            aria-label="Copy Account Number"
                          />
                        </Tooltip>
                      )}
                    </HStack>
                  </HStack>
                  <HStack justify="space-between">
                    <Text color="gray.500">IFSC Code:</Text>
                    <HStack spacing={1}>
                      <Text fontWeight="700" fontFamily="mono">{bank.ifscCode || "N/A"}</Text>
                      {bank.ifscCode && (
                        <Tooltip label="Copy IFSC Code">
                          <IconButton
                            size="2xs"
                            icon={<Icon as={copiedField === "ifsc" ? FaCheck : FaCopy} boxSize={2.5} />}
                            variant="ghost"
                            colorScheme={copiedField === "ifsc" ? "green" : "blue"}
                            onClick={() => copyToClipboard(bank.ifscCode, "ifsc", "IFSC Code")}
                            aria-label="Copy IFSC Code"
                          />
                        </Tooltip>
                      )}
                    </HStack>
                  </HStack>
                  {bank.upiId && (
                    <HStack justify="space-between">
                      <Text color="gray.500">UPI ID:</Text>
                      <HStack spacing={1}>
                        <Text fontWeight="600" fontFamily="mono" color="purple.500">{bank.upiId}</Text>
                        <Tooltip label="Copy UPI ID">
                          <IconButton
                            size="2xs"
                            icon={<Icon as={copiedField === "upi" ? FaCheck : FaCopy} boxSize={2.5} />}
                            variant="ghost"
                            colorScheme={copiedField === "upi" ? "green" : "purple"}
                            onClick={() => copyToClipboard(bank.upiId, "upi", "UPI ID")}
                            aria-label="Copy UPI ID"
                          />
                        </Tooltip>
                      </HStack>
                    </HStack>
                  )}
                </VStack>
              </Box>

              {/* Pre-Payout Context (FY ₹5L check, Last 5 Penalties, Last 5 Jobs) */}
              {details.prePayoutContext && (
                <Box
                  p={4}
                  borderRadius="14px"
                  bg={isDark ? "gray.800" : "orange.50"}
                  border="1px solid"
                  borderColor={
                    details.prePayoutContext.fyTdsThresholdCrossed
                      ? "orange.400"
                      : isDark
                        ? "gray.700"
                        : "orange.200"
                  }
                >
                  <Flex justify="space-between" align="center" mb={2.5} flexWrap="wrap" gap={2}>
                    <HStack spacing={2}>
                      <Icon as={FaExclamationTriangle} color="orange.500" />
                      <Text fontSize="xs" fontWeight="700">
                        Pre-Payout Verification ({details.prePayoutContext.fyLabel})
                      </Text>
                    </HStack>
                    <Badge
                      colorScheme={
                        details.prePayoutContext.fyTdsThresholdCrossed ? "red" : "green"
                      }
                      fontSize="2xs"
                    >
                      {details.prePayoutContext.fyTdsThresholdCrossed
                        ? "FY ₹5L+ TDS CHECK"
                        : "BELOW ₹5L FY LIMIT"}
                    </Badge>
                  </Flex>

                  <HStack justify="space-between" fontSize="xs" mb={3}>
                    <Text color="gray.500">FY Cumulative Gross Earnings:</Text>
                    <Text fontWeight="800">
                      {formatInr(details.prePayoutContext.fyCumulativeEarningsPaise || 0)}
                    </Text>
                  </HStack>

                  <Divider mb={2.5} borderColor={isDark ? "gray.700" : "orange.200"} />

                  <Text fontSize="2xs" fontWeight="800" color="gray.500" textTransform="uppercase" mb={1.5}>
                    Last {details.prePayoutContext.recentPenalties?.length || 0} Penalties
                  </Text>
                  {details.prePayoutContext.recentPenalties?.length > 0 ? (
                    <VStack spacing={1.5} align="stretch" mb={3}>
                      {details.prePayoutContext.recentPenalties.map((pen, idx) => (
                        <HStack
                          key={pen._id || idx}
                          justify="space-between"
                          fontSize="2xs"
                          p={2}
                          borderRadius="8px"
                          bg={isDark ? "gray.900" : "white"}
                        >
                          <Box maxW="68%">
                            <HStack spacing={1.5}>
                              <Badge colorScheme="red" fontSize="3xs">
                                {pen.category || "PENALTY"}
                              </Badge>
                              {pen.referenceCode && (
                                <Text fontFamily="mono" color="gray.500">
                                  {pen.referenceCode}
                                </Text>
                              )}
                            </HStack>
                            <Text noOfLines={1} color="gray.600" mt={0.5}>
                              {pen.description}
                            </Text>
                          </Box>
                          <Text fontWeight="800" color="red.500">
                            -{formatInr(pen.amountPaise || 0)}
                          </Text>
                        </HStack>
                      ))}
                    </VStack>
                  ) : (
                    <Text fontSize="2xs" color="gray.500" mb={3}>
                      No recent penalties on record.
                    </Text>
                  )}

                  <HStack spacing={1.5} mb={1.5}>
                    <Icon as={FaBriefcase} color="teal.500" boxSize={3} />
                    <Text fontSize="2xs" fontWeight="800" color="gray.500" textTransform="uppercase">
                      Last {details.prePayoutContext.recentJobs?.length || 0} Completed Jobs
                    </Text>
                  </HStack>
                  {details.prePayoutContext.recentJobs?.length > 0 ? (
                    <VStack spacing={1.5} align="stretch">
                      {details.prePayoutContext.recentJobs.map((job, idx) => (
                        <HStack
                          key={job.bookingId || idx}
                          justify="space-between"
                          fontSize="2xs"
                          p={2}
                          borderRadius="8px"
                          bg={isDark ? "gray.900" : "white"}
                        >
                          <Box maxW="68%">
                            <Text fontWeight="700" noOfLines={1}>
                              {job.serviceName || "Service"}
                            </Text>
                            <Text color="gray.500">
                              {job.completedAt
                                ? new Date(job.completedAt).toLocaleDateString("en-IN")
                                : ""}
                              {job.paymentStatus ? ` · ${job.paymentStatus}` : ""}
                            </Text>
                          </Box>
                          <Text fontWeight="800" color="teal.600">
                            +{formatInr(job.technicianAmountPaise || 0)}
                          </Text>
                        </HStack>
                      ))}
                    </VStack>
                  ) : (
                    <Text fontSize="2xs" color="gray.500">
                      No recently completed jobs.
                    </Text>
                  )}
                </Box>
              )}

              {/* Transfer Details (If processed/paid) */}
              {(details.utr || details.payoutCode || status === "paid") && (
                <Box
                  p={4}
                  borderRadius="14px"
                  bg={isDark ? "gray.800" : "green.50"}
                  border="1px solid"
                  borderColor={isDark ? "gray.700" : "green.200"}
                >
                  <HStack spacing={2} mb={2}>
                    <Icon as={FaCheckCircle} color="green.500" />
                    <Text fontSize="xs" fontWeight="700" color="green.700">
                      Bank Transfer Execution Record
                    </Text>
                  </HStack>
                  <VStack spacing={1.5} align="stretch" fontSize="xs">
                    {details.payoutCode && (
                      <HStack justify="space-between">
                        <Text color="gray.500">Payout Code:</Text>
                        <Text fontWeight="700" fontFamily="mono">
                          {details.payoutCode}
                        </Text>
                      </HStack>
                    )}
                    <HStack justify="space-between">
                      <Text color="gray.500">UTR / Reference:</Text>
                      <Text fontWeight="800" fontFamily="mono" color="green.700">
                        {details.utr || "N/A"}
                      </Text>
                    </HStack>
                    <HStack justify="space-between">
                      <Text color="gray.500">Payout Mode:</Text>
                      <Badge colorScheme="green" fontSize="2xs">
                        {details.payoutMode || "NEFT"}
                      </Badge>
                    </HStack>
                    <HStack justify="space-between">
                      <Text color="gray.500">Transfer Date:</Text>
                      <Text fontWeight="600">
                        {timestamps.paidAt ? new Date(timestamps.paidAt).toLocaleString("en-IN") : "N/A"}
                      </Text>
                    </HStack>
                    {details.proofUrl && (
                      <Box pt={1}>
                        <HStack justify="space-between">
                          <Text color="gray.500">Receipt Proof:</Text>
                          <Link
                            href={details.proofUrl}
                            isExternal
                            color="teal.600"
                            fontWeight="700"
                            display="inline-flex"
                            alignItems="center"
                            gap={1}
                          >
                            View Receipt <FaExternalLinkAlt size={10} />
                          </Link>
                        </HStack>
                        {/\.(png|jpe?g|webp|gif)(\?|$)/i.test(details.proofUrl) && (
                          <Image
                            mt={2}
                            src={details.proofUrl}
                            alt="Payout receipt proof"
                            maxH="120px"
                            borderRadius="8px"
                            border="1px solid"
                            borderColor="green.200"
                          />
                        )}
                      </Box>
                    )}
                  </VStack>
                </Box>
              )}

              {/* Lifecycle Timestamps */}
              <Box
                p={4}
                borderRadius="14px"
                bg={isDark ? "gray.800" : "gray.50"}
                border="1px solid"
                borderColor={isDark ? "gray.700" : "gray.200"}
              >
                <HStack spacing={2} mb={2}>
                  <Icon as={FaClock} color="gray.500" />
                  <Text fontSize="xs" fontWeight="700">Timeline & Timestamps</Text>
                </HStack>
                <VStack spacing={1.5} align="stretch" fontSize="xs">
                  <HStack justify="space-between">
                    <Text color="gray.500">Requested:</Text>
                    <Text>{timestamps.createdAt ? new Date(timestamps.createdAt).toLocaleString("en-IN") : "N/A"}</Text>
                  </HStack>
                  {timestamps.decidedAt && (
                    <HStack justify="space-between">
                      <Text color="gray.500">Decided / Approved:</Text>
                      <Text>{new Date(timestamps.decidedAt).toLocaleString("en-IN")}</Text>
                    </HStack>
                  )}
                  {timestamps.paidAt && (
                    <HStack justify="space-between">
                      <Text color="gray.500">Paid:</Text>
                      <Text>{new Date(timestamps.paidAt).toLocaleString("en-IN")}</Text>
                    </HStack>
                  )}
                  {timestamps.failedAt && (
                    <HStack justify="space-between">
                      <Text color="gray.500">Failed / Reverted:</Text>
                      <Text color="red.500">{new Date(timestamps.failedAt).toLocaleString("en-IN")}</Text>
                    </HStack>
                  )}
                </VStack>
              </Box>

              {/* Audit History Accordion */}
              {auditLogs.length > 0 && (
                <Accordion allowToggle>
                  <AccordionItem border="none">
                    <AccordionButton px={0} _hover={{ bg: "transparent" }}>
                      <Box flex="1" textAlign="left" fontSize="xs" fontWeight="700" color="gray.500">
                        <HStack spacing={2}>
                          <Icon as={FaHistory} />
                          <Text>Audit History ({auditLogs.length} events)</Text>
                        </HStack>
                      </Box>
                      <AccordionIcon />
                    </AccordionButton>
                    <AccordionPanel px={0} pb={2}>
                      <VStack spacing={2} align="stretch" fontSize="2xs">
                        {auditLogs.map((log, idx) => (
                          <Box
                            key={idx}
                            p={2.5}
                            borderRadius="8px"
                            bg={isDark ? "gray.800" : "gray.100"}
                            borderLeft="3px solid"
                            borderColor="teal.400"
                          >
                            <HStack justify="space-between" mb={1}>
                              <Badge fontSize="3xs" colorScheme="teal">
                                {log.action}
                              </Badge>
                              <Text color="gray.400">
                                {log.createdAt ? new Date(log.createdAt).toLocaleString("en-IN") : ""}
                              </Text>
                            </HStack>
                            {log.reason && <Text color="gray.600">Note: {log.reason}</Text>}
                            <Text color="gray.400" fontFamily="mono">Actor: {log.actorRole} ({log.actor})</Text>
                          </Box>
                        ))}
                      </VStack>
                    </AccordionPanel>
                  </AccordionItem>
                </Accordion>
              )}
            </VStack>
          ) : null}
        </DrawerBody>

        <DrawerFooter
          borderTopWidth="1px"
          borderColor={isDark ? "gray.700" : "gray.200"}
          bg={isDark ? "gray.800" : "gray.50"}
          p={4}
        >
          <HStack spacing={2} justify="flex-end" w="full" flexWrap="wrap">
            {details && !loading && (
              <>
                {/* Official Receipt View for Paid Withdrawals */}
                {status === "paid" && (
                  <Button
                    size="sm"
                    variant="outline"
                    colorScheme="teal"
                    leftIcon={<FaFileInvoiceDollar />}
                    onClick={() => {
                      onClose();
                      onViewReceipt && onViewReceipt(details);
                    }}
                  >
                    View Official Receipt
                  </Button>
                )}

                {/* Approval Summary View for Approved Withdrawals */}
                {status === "approved" && (
                  <Button
                    size="sm"
                    variant="outline"
                    colorScheme="blue"
                    leftIcon={<FaFileInvoiceDollar />}
                    onClick={() => {
                      onClose();
                      onViewReceipt && onViewReceipt(details);
                    }}
                  >
                    View Approval Summary
                  </Button>
                )}

                {/* Quick Action: Record Transfer (if approved) */}
                {status === "approved" && (
                  <Button
                    size="sm"
                    colorScheme="teal"
                    fontWeight="700"
                    onClick={() => {
                      onClose();
                      onOpenRecordTransfer && onOpenRecordTransfer(details);
                    }}
                  >
                    Record Bank Transfer
                  </Button>
                )}

                {/* Revert Paid (Owner Only) */}
                {status === "paid" && isOwner && (
                  <Button
                    size="sm"
                    colorScheme="red"
                    variant="outline"
                    leftIcon={<FaUndoAlt />}
                    onClick={() => {
                      onClose();
                      onRevertPaid && onRevertPaid(details);
                    }}
                  >
                    Revert Paid (Owner Only)
                  </Button>
                )}

                {/* Quick Action: Approve or Dual Approve */}
                {(status === "pending" || status === "requested") && (
                  isDualApproval ? (
                    <Button
                      size="sm"
                      colorScheme="purple"
                      leftIcon={<FaShieldAlt />}
                      fontWeight="700"
                      onClick={() => {
                        onClose();
                        onOpenApprove && onOpenApprove(details);
                      }}
                    >
                      Dual Approve (2nd Admin)
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      colorScheme="blue"
                      fontWeight="700"
                      onClick={() => {
                        onClose();
                        onOpenApprove && onOpenApprove(details);
                      }}
                    >
                      Approve
                    </Button>
                  )
                )}

                {(status === "pending" || status === "requested" || status === "approved") && (
                  <Button
                    size="sm"
                    colorScheme="red"
                    variant="outline"
                    fontWeight="700"
                    onClick={() => {
                      onClose();
                      const handler = onOpenCancel || onOpenReject;
                      handler && handler(details);
                    }}
                  >
                    {status === "approved" ? "Cancel Payout" : "Cancel Request"}
                  </Button>
                )}
              </>
            )}

            <Button size="sm" variant="ghost" onClick={onClose}>
              Close
            </Button>
          </HStack>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
