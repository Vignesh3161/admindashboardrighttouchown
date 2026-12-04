import React, { useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import AppModal from "components/common/AppModal";
import { useAppToast } from "components/feedback";
import {
  Button,
  VStack,
  HStack,
  FormControl,
  FormLabel,
  FormHelperText,
  Input,
  Select,
  Textarea,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Text,
  Box,
  Badge,
  SimpleGrid,
  Flex,
  IconButton,
  Tooltip,
  Icon,
  Image,
  InputGroup,
  InputLeftElement,
  Link,
  useColorMode,
} from "@chakra-ui/react";
import {
  FaCopy,
  FaExternalLinkAlt,
  FaFileUpload,
  FaUniversity,
} from "react-icons/fa";
import { markWithdrawalPaid, uploadPayoutReceipt } from "api/wallet";
import { parseRupeesToPaise } from "utils/money";
import { formatInr } from "./FinancialBreakdown";
import { normalizeWithdrawal } from "./withdrawalNormalize";

const BANK_UTR_REGEX = /^[A-Z0-9]{8,30}$/;
const CASH_VOUCHER_REGEX = /^[A-Z0-9][A-Z0-9-]{5,29}$/;

export default function RecordBankTransferModal({
  isOpen,
  onClose,
  withdrawal,
  onSuccess,
}) {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const [utr, setUtr] = useState("");
  const [payoutMode, setPayoutMode] = useState("NEFT");
  const [transferDateTime, setTransferDateTime] = useState("");
  const [confirmedAmount, setConfirmedAmount] = useState("");
  const [tdsRupees, setTdsRupees] = useState("");
  const [tdsSection, setTdsSection] = useState("194O");
  const [proofUrl, setProofUrl] = useState("");
  const [isUploadingReceipt, setIsUploadingReceipt] = useState(false);
  const [adminNote, setAdminNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState("");

  const normalized = useMemo(() => normalizeWithdrawal(withdrawal || {}), [withdrawal]);
  const initialNetPaise = normalized.netPayoutAmountPaise || 0;
  const baseBeforeTdsPaise = Math.max(
    0,
    initialNetPaise + (normalized.tdsDeductedPaise || 0)
  );
  const effectiveTdsPaise = parseRupeesToPaise(tdsRupees) || 0;
  const effectiveNetPaise = Math.max(0, baseBeforeTdsPaise - effectiveTdsPaise);
  const netRupees = (effectiveNetPaise / 100).toFixed(2);
  const isApproved = String(normalized.status || "").toLowerCase() === "approved";

  // Initialize form when withdrawal opens
  useEffect(() => {
    if (isOpen) {
      setUtr("");
      setPayoutMode("NEFT");
      // Default to current local datetime string YYYY-MM-DDTHH:MM
      const now = new Date();
      now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
      setTransferDateTime(now.toISOString().slice(0, 16));
      setTdsRupees(
        normalized.tdsDeductedPaise > 0
          ? (normalized.tdsDeductedPaise / 100).toFixed(2)
          : ""
      );
      setTdsSection(normalized.tdsSection || "194O");
      setProofUrl(normalized.proofUrl || "");
      setIsUploadingReceipt(false);
      setConfirmedAmount((initialNetPaise / 100).toFixed(2));
      setAdminNote("");
      setErrorMsg("");
      setIsSubmitting(false);
    }
  }, [isOpen, initialNetPaise, normalized.tdsDeductedPaise, normalized.tdsSection, normalized.proofUrl]);

  const handleTdsChange = (val) => {
    setTdsRupees(val);
    const nextTds = parseRupeesToPaise(val) || 0;
    const nextNet = Math.max(0, baseBeforeTdsPaise - nextTds);
    setConfirmedAmount((nextNet / 100).toFixed(2));
  };

  const handleReceiptFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg("");
    setIsUploadingReceipt(true);
    try {
      const { data, error } = await uploadPayoutReceipt(file);
      if (error) {
        setErrorMsg(error);
        return;
      }
      const url = data?.result?.url || data?.url || "";
      if (!url) {
        setErrorMsg("Receipt upload succeeded but returned no URL.");
        return;
      }
      setProofUrl(url);
      toast({
        title: "Receipt uploaded",
        description: "Payment proof uploaded to CDN and attached to this payout.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (err) {
      setErrorMsg(err.message || "Failed to upload receipt.");
    } finally {
      setIsUploadingReceipt(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (submittingRef.current) return;
    setErrorMsg("");

    if (!isApproved) {
      setErrorMsg("Only approved withdrawals can be marked as paid. Approve the request first.");
      return;
    }

    // 1. Validate UTR / Cash Voucher
    const trimmedUtr = utr.trim().toUpperCase();
    if (!trimmedUtr) {
      setErrorMsg(
        payoutMode === "CASH"
          ? "Cash voucher / receipt reference is required."
          : "Bank UTR / Transaction Reference is required."
      );
      return;
    }
    const activeRegex = payoutMode === "CASH" ? CASH_VOUCHER_REGEX : BANK_UTR_REGEX;
    if (!activeRegex.test(trimmedUtr)) {
      setErrorMsg(
        payoutMode === "CASH"
          ? "Cash voucher reference must be 6-30 uppercase alphanumeric characters or hyphens (e.g. CASH-20261201-01)."
          : "UTR must be 8 to 30 uppercase alphanumeric characters (no spaces or special characters)."
      );
      return;
    }

    if (effectiveTdsPaise >= baseBeforeTdsPaise) {
      setErrorMsg("TDS deducted must be less than gross payout amount.");
      return;
    }

    // 2. Validate Transfer Date
    if (!transferDateTime) {
      setErrorMsg("Transfer date and time is required.");
      return;
    }
    const transferDate = new Date(transferDateTime);
    if (isNaN(transferDate.getTime())) {
      setErrorMsg("Invalid transfer date format.");
      return;
    }

    // 3. Validate Confirmed Amount
    const enteredAmt = parseFloat(confirmedAmount);
    if (isNaN(enteredAmt) || enteredAmt <= 0) {
      setErrorMsg("Confirmed amount must be a positive number.");
      return;
    }

    const expectedRupees = effectiveNetPaise / 100;
    if (Math.abs(enteredAmt - expectedRupees) > 0.01) {
      setErrorMsg(
        `Confirmed amount (₹${enteredAmt.toFixed(2)}) does not match net payable amount (₹${expectedRupees.toFixed(2)}).`
      );
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const payload = {
        utr: trimmedUtr,
        payoutMode,
        paymentMode: payoutMode,
        transferDate: transferDate.toISOString(),
        confirmedAmountPaise: effectiveNetPaise,
        tdsDeductedPaise: effectiveTdsPaise,
        tdsSection: effectiveTdsPaise > 0 ? tdsSection : undefined,
        proofUrl: proofUrl || undefined,
        adminNote: adminNote.trim() || undefined,
      };

      const { data, error } = await markWithdrawalPaid(withdrawal._id, payload);

      if (error) {
        setErrorMsg(error);
        setIsSubmitting(false);
        return;
      }

      toast({
        title: "Bank Transfer Recorded",
        description: `Disbursement #${withdrawal._id} recorded as paid with UTR ${trimmedUtr}. Reserve released & ledger debited.`,
        status: "success",
        duration: 5000,
        isClosable: true,
      });

      onSuccess && onSuccess(data);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Failed to record bank transfer.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const copyToClipboard = (text, label) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast({
      title: `${label} copied to clipboard`,
      status: "info",
      duration: 2000,
      isClosable: true,
    });
  };

  const techName =
    withdrawal?.technician?.name ||
    withdrawal?.technicianName ||
    (withdrawal?.technicianId?.userId?.fname
      ? `${withdrawal?.technicianId?.userId?.fname} ${withdrawal?.technicianId?.userId?.lname || ""}`.trim()
      : "Technician");

  const bank =
    withdrawal?.bankDetails ||
    withdrawal?.technician?.bankDetails ||
    withdrawal?.technicianId?.bankDetails ||
    {};
  const beneficiaryName = bank.accountHolderName || techName;
  const accountNumber = bank.accountNumber || withdrawal?.payoutDestination || "";
  const ifscCode = bank.ifscCode || "";
  const bankName = bank.bankName || "";
  const upiId = bank.upiId || "";

  const isUtrValid = (payoutMode === "CASH" ? CASH_VOUCHER_REGEX : BANK_UTR_REGEX).test(
    utr.trim().toUpperCase()
  );

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="5xl"
      maxW={{ base: "96vw", md: "960px", lg: "1100px", xl: "1180px" }}
      bodyMaxH="78vh"
      isCentered
      closeOnOverlayClick={!isSubmitting}
      headerBg="teal.800"
      headerColor="white"
      closeButtonColor="white"
      title={
        <HStack justify="space-between" align="center" w="full" pr={4}>
          <HStack spacing={3}>
            <Flex
              w="40px"
              h="40px"
              borderRadius="10px"
              bg="teal.700"
              color="white"
              align="center"
              justify="center"
            >
              <Icon as={FaUniversity} boxSize={5} />
            </Flex>
            <Box>
              <Text fontSize="lg" fontWeight="800">
                Record Manual Bank Transfer
              </Text>
              <Text fontSize="xs" color="teal.200" fontFamily="mono">
                Withdrawal #{withdrawal?._id} • {techName}
              </Text>
            </Box>
          </HStack>
          <Badge
            colorScheme="orange"
            px={3}
            py={1}
            borderRadius="full"
            fontSize="2xs"
            fontWeight="800"
          >
            OFFLINE DISBURSEMENT
          </Badge>
        </HStack>
      }
      footer={
        <HStack spacing={3} justify="space-between" w="full">
          <HStack spacing={3}>
            <Button size="md" variant="ghost" onClick={onClose} isDisabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              size="md"
              colorScheme="teal"
              bg="teal.600"
              _hover={{ bg: "teal.700" }}
              fontWeight="800"
              px={6}
              onClick={handleSubmit}
              isLoading={isSubmitting}
              loadingText="Recording Payment..."
              isDisabled={!isUtrValid || !isApproved || isSubmitting || isUploadingReceipt}
            >
              Confirm & Mark as Paid ({formatInr(effectiveNetPaise)})
            </Button>
          </HStack>
        </HStack>
      }
    >
      <VStack spacing={5} align="stretch" as="form" onSubmit={handleSubmit} py={1}>
        {/* Safety Header Alert */}
        <Alert status="warning" borderRadius="12px" variant="left-accent">
          <AlertIcon />
          <Box>
            <AlertTitle fontWeight="800" fontSize="sm">
              Bank Portal Execution Required
            </AlertTitle>
            <AlertDescription fontSize="xs">
              Execute the bank or UPI transfer in your banking portal using the beneficiary credentials below. Once completed, enter the authentic Bank Reference / UTR to settle the record.
            </AlertDescription>
          </Box>
        </Alert>

        {errorMsg && (
          <Alert status="error" borderRadius="12px" fontSize="xs">
            <AlertIcon />
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        )}

        {/* 2-Column Responsive Layout */}
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
          {/* ================= LEFT COLUMN: BENEFICIARY DETAILS ================= */}
          <VStack spacing={4} align="stretch">
            {/* Step 1 Pill */}
            <HStack spacing={2}>
              <Badge colorScheme="blue" borderRadius="full" px={2.5} py={0.5} fontSize="3xs">
                STEP 1
              </Badge>
              <Text fontSize="xs" fontWeight="800" color="gray.600" textTransform="uppercase" letterSpacing="0.5px">
                Beneficiary Transfer Details
              </Text>
            </HStack>

            {/* Quick-Copy Beneficiary Card */}
            <Box
              p={4}
              borderRadius="16px"
              bg={isDark ? "gray.800" : "blue.50"}
              border="1.5px solid"
              borderColor={isDark ? "gray.700" : "blue.200"}
            >
              <HStack justify="space-between" mb={3}>
                <HStack spacing={2}>
                  <Icon as={FaUniversity} color="blue.600" boxSize={4} />
                  <Text fontSize="xs" fontWeight="800" color={isDark ? "blue.200" : "blue.900"} textTransform="uppercase">
                    Destination Bank / VPA
                  </Text>
                </HStack>
                {bank.bankVerified ? (
                  <Badge colorScheme="green" fontSize="2xs" px={2} py={0.5} borderRadius="full">
                    KYC Verified
                  </Badge>
                ) : (
                  <Badge colorScheme="yellow" fontSize="2xs" px={2} py={0.5} borderRadius="full">
                    Unverified
                  </Badge>
                )}
              </HStack>

              <VStack spacing={2.5} align="stretch" fontSize="xs">
                {/* Beneficiary Name */}
                <Box bg={isDark ? "gray.900" : "white"} p={2.5} borderRadius="8px" border="1px solid" borderColor={isDark ? "gray.700" : "blue.100"}>
                  <Text fontSize="3xs" color="gray.500" fontWeight="600" textTransform="uppercase">Beneficiary Name</Text>
                  <HStack justify="space-between" mt={0.5}>
                    <Text fontWeight="800" color={isDark ? "white" : "gray.800"}>{beneficiaryName}</Text>
                    <Tooltip label="Copy Name">
                      <IconButton
                        size="xs"
                        icon={<FaCopy />}
                        variant="ghost"
                        colorScheme="blue"
                        onClick={() => copyToClipboard(beneficiaryName, "Beneficiary Name")}
                        aria-label="Copy Name"
                      />
                    </Tooltip>
                  </HStack>
                </Box>

                {/* Account Number */}
                <Box bg={isDark ? "gray.900" : "white"} p={2.5} borderRadius="8px" border="1px solid" borderColor={isDark ? "gray.700" : "blue.100"}>
                  <Text fontSize="3xs" color="gray.500" fontWeight="600" textTransform="uppercase">Account Number</Text>
                  <HStack justify="space-between" mt={0.5}>
                    <Text fontWeight="800" fontFamily="mono" fontSize="sm" color={isDark ? "white" : "gray.800"}>
                      {accountNumber || "Not Linked"}
                    </Text>
                    {accountNumber && (
                      <Tooltip label="Copy Account Number">
                        <IconButton
                          size="xs"
                          icon={<FaCopy />}
                          variant="ghost"
                          colorScheme="blue"
                          onClick={() => copyToClipboard(accountNumber, "Account Number")}
                          aria-label="Copy Account Number"
                        />
                      </Tooltip>
                    )}
                  </HStack>
                </Box>

                {/* IFSC & Bank Name */}
                <SimpleGrid columns={2} spacing={2}>
                  <Box bg={isDark ? "gray.900" : "white"} p={2.5} borderRadius="8px" border="1px solid" borderColor={isDark ? "gray.700" : "blue.100"}>
                    <Text fontSize="3xs" color="gray.500" fontWeight="600" textTransform="uppercase">IFSC Code</Text>
                    <HStack justify="space-between" mt={0.5}>
                      <Text fontWeight="800" fontFamily="mono" color={isDark ? "white" : "gray.800"}>
                        {ifscCode || "—"}
                      </Text>
                      {ifscCode && (
                        <Tooltip label="Copy IFSC">
                          <IconButton
                            size="xs"
                            icon={<FaCopy />}
                            variant="ghost"
                            colorScheme="blue"
                            onClick={() => copyToClipboard(ifscCode, "IFSC Code")}
                            aria-label="Copy IFSC"
                          />
                        </Tooltip>
                      )}
                    </HStack>
                  </Box>
                  <Box bg={isDark ? "gray.900" : "white"} p={2.5} borderRadius="8px" border="1px solid" borderColor={isDark ? "gray.700" : "blue.100"}>
                    <Text fontSize="3xs" color="gray.500" fontWeight="600" textTransform="uppercase">Bank Name</Text>
                    <Text fontWeight="800" mt={0.5} noOfLines={1} color={isDark ? "white" : "gray.800"}>
                      {bankName || "NEFT Transfer"}
                    </Text>
                  </Box>
                </SimpleGrid>

                {/* UPI VPA (if present) */}
                {upiId && (
                  <Box bg={isDark ? "gray.900" : "white"} p={2.5} borderRadius="8px" border="1px solid" borderColor={isDark ? "gray.700" : "blue.100"}>
                    <Text fontSize="3xs" color="gray.500" fontWeight="600" textTransform="uppercase">UPI ID (VPA)</Text>
                    <HStack justify="space-between" mt={0.5}>
                      <Text fontWeight="800" fontFamily="mono" color={isDark ? "white" : "gray.800"}>{upiId}</Text>
                      <Tooltip label="Copy UPI ID">
                        <IconButton
                          size="xs"
                          icon={<FaCopy />}
                          variant="ghost"
                          colorScheme="blue"
                          onClick={() => copyToClipboard(upiId, "UPI ID")}
                          aria-label="Copy UPI ID"
                        />
                      </Tooltip>
                    </HStack>
                  </Box>
                )}
              </VStack>
            </Box>

            {/* Net Amount Callout Card */}
            <Box
              p={4}
              borderRadius="14px"
              bg="teal.50"
              border="2px solid"
              borderColor="teal.300"
              textAlign="center"
            >
              <Text fontSize="2xs" fontWeight="800" color="teal.800" textTransform="uppercase" letterSpacing="0.5px">
                Exact Transfer Amount
              </Text>
              <Text fontSize="3xl" fontWeight="900" color="teal.700" my={1}>
                {formatInr(effectiveNetPaise)}
              </Text>
              <HStack justify="center" spacing={2}>
                <Button
                  size="xs"
                  variant="outline"
                  colorScheme="teal"
                  leftIcon={<FaCopy />}
                  onClick={() => copyToClipboard(netRupees, "Disbursement Amount")}
                >
                  Copy ₹{netRupees}
                </Button>
              </HStack>
            </Box>
          </VStack>

          {/* ================= RIGHT COLUMN: RECORDING FORM ================= */}
          <VStack spacing={4} align="stretch">
            {/* Step 2 Pill */}
            <HStack spacing={2}>
              <Badge colorScheme="teal" borderRadius="full" px={2.5} py={0.5} fontSize="3xs">
                STEP 2
              </Badge>
              <Text fontSize="xs" fontWeight="800" color="gray.600" textTransform="uppercase" letterSpacing="0.5px">
                Enter Transfer Reference
              </Text>
            </HStack>

            <Box
              p={4}
              borderRadius="16px"
              bg={isDark ? "gray.800" : "gray.50"}
              border="1px solid"
              borderColor={isDark ? "gray.700" : "gray.200"}
            >
              {/* UTR / Cash Voucher Input */}
              <FormControl isRequired isInvalid={utr.length > 0 && !isUtrValid} mb={4}>
                <FormLabel fontSize="xs" fontWeight="800" textTransform="uppercase" letterSpacing="0.5px">
                  {payoutMode === "CASH"
                    ? "Cash Voucher / Receipt Number"
                    : "Bank Reference Number / UTR"}
                </FormLabel>
                <Input
                  size="md"
                  borderRadius="10px"
                  fontFamily="mono"
                  fontSize="md"
                  fontWeight="700"
                  placeholder={
                    payoutMode === "CASH"
                      ? "e.g. CASH-20261202-01"
                      : "e.g. CMS1234567890 or 202611061234"
                  }
                  value={utr}
                  onChange={(e) => setUtr(e.target.value.toUpperCase())}
                  isDisabled={isSubmitting}
                  autoFocus
                />
                <FormHelperText fontSize="3xs">
                  {payoutMode === "CASH"
                    ? "6–30 uppercase alphanumerics or hyphens (voucher/receipt code)."
                    : "Must be 8–30 uppercase alphanumeric characters provided by your bank receipt."}
                </FormHelperText>
              </FormControl>

              {/* Payout Mode & Date Grid */}
              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3} mb={4}>
                <FormControl isRequired>
                  <FormLabel fontSize="xs" fontWeight="700">
                    Payment Mode
                  </FormLabel>
                  <Select
                    size="md"
                    borderRadius="10px"
                    value={payoutMode}
                    onChange={(e) => setPayoutMode(e.target.value)}
                    isDisabled={isSubmitting}
                    fontWeight="600"
                  >
                    <option value="NEFT">NEFT (National Electronic Fund)</option>
                    <option value="IMPS">IMPS (Immediate Payment)</option>
                    <option value="RTGS">RTGS (Real Time Gross)</option>
                    <option value="UPI">UPI Transfer</option>
                    <option value="CASH">Cash Voucher / Office Payout</option>
                  </Select>
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontSize="xs" fontWeight="700">
                    Transfer Date & Time
                  </FormLabel>
                  <Input
                    size="md"
                    borderRadius="10px"
                    type="datetime-local"
                    value={transferDateTime}
                    onChange={(e) => setTransferDateTime(e.target.value)}
                    isDisabled={isSubmitting}
                    fontSize="xs"
                  />
                </FormControl>
              </SimpleGrid>

              {/* Optional TDS Override */}
              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3} mb={4}>
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="700">
                    TDS Deducted (₹, optional)
                  </FormLabel>
                  <InputGroup size="md">
                    <InputLeftElement pointerEvents="none" fontSize="xs" color="gray.500">
                      ₹
                    </InputLeftElement>
                    <Input
                      borderRadius="10px"
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      value={tdsRupees}
                      onChange={(e) => handleTdsChange(e.target.value)}
                      isDisabled={isSubmitting}
                    />
                  </InputGroup>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="700">
                    TDS Section
                  </FormLabel>
                  <Select
                    size="md"
                    borderRadius="10px"
                    value={tdsSection}
                    onChange={(e) => setTdsSection(e.target.value)}
                    isDisabled={isSubmitting}
                  >
                    <option value="194O">Sec 194-O (E-Commerce)</option>
                    <option value="194C">Sec 194-C (Contractor)</option>
                    <option value="194J">Sec 194-J (Technical)</option>
                    <option value="MANUAL">Manual TDS</option>
                  </Select>
                </FormControl>
              </SimpleGrid>

              {/* Confirmed Amount Verification */}
              <FormControl isRequired mb={4}>
                <FormLabel fontSize="xs" fontWeight="700">
                  Confirmed Disbursed Amount (₹)
                </FormLabel>
                <Input
                  size="md"
                  borderRadius="10px"
                  type="number"
                  step="0.01"
                  value={confirmedAmount}
                  onChange={(e) => setConfirmedAmount(e.target.value)}
                  isDisabled={isSubmitting}
                  fontWeight="700"
                  fontSize="md"
                />
                <FormHelperText fontSize="3xs">
                  Must match expected net amount of ₹{netRupees} exactly.
                </FormHelperText>
              </FormControl>

              {/* Receipt Screenshot Upload */}
              <FormControl mb={4}>
                <FormLabel fontSize="xs" fontWeight="700">
                  Bank / Payment Receipt Screenshot (optional)
                </FormLabel>
                <HStack spacing={2} align="center">
                  <Button
                    as="label"
                    size="sm"
                    variant="outline"
                    colorScheme="teal"
                    leftIcon={<FaFileUpload />}
                    cursor="pointer"
                    isLoading={isUploadingReceipt}
                    loadingText="Uploading..."
                  >
                    {proofUrl ? "Replace Receipt" : "Upload Receipt Image"}
                    <Input
                      type="file"
                      accept="image/*,application/pdf"
                      hidden
                      onChange={handleReceiptFileChange}
                      isDisabled={isSubmitting || isUploadingReceipt}
                    />
                  </Button>
                  {proofUrl && (
                    <>
                      <Link
                        href={proofUrl}
                        isExternal
                        fontSize="xs"
                        color="teal.500"
                        fontWeight="700"
                        display="inline-flex"
                        alignItems="center"
                        gap={1}
                      >
                        View Uploaded <FaExternalLinkAlt size={10} />
                      </Link>
                      <Button
                        size="xs"
                        variant="ghost"
                        colorScheme="red"
                        onClick={() => setProofUrl("")}
                        isDisabled={isSubmitting}
                      >
                        Remove
                      </Button>
                    </>
                  )}
                </HStack>
                {proofUrl && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(proofUrl) && (
                  <Box mt={2} borderRadius="8px" overflow="hidden" border="1px solid" borderColor={isDark ? "gray.700" : "gray.200"} maxW="180px">
                    <Image src={proofUrl} alt="Payout receipt proof" maxH="90px" objectFit="cover" />
                  </Box>
                )}
              </FormControl>

              {/* Administrative Accounting Note */}
              <FormControl>
                <FormLabel fontSize="xs" fontWeight="700">
                  Accounting Note / Reference
                </FormLabel>
                <Textarea
                  size="md"
                  borderRadius="10px"
                  rows={2}
                  placeholder="Optional internal remarks (e.g. Processed via HDFC Corporate Banking)..."
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  isDisabled={isSubmitting}
                  fontSize="xs"
                />
              </FormControl>
            </Box>
          </VStack>
        </SimpleGrid>
      </VStack>
    </AppModal>
  );
}

RecordBankTransferModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  withdrawal: PropTypes.object,
  onSuccess: PropTypes.func,
};
