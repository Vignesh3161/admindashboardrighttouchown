import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import AppModal from "components/common/AppModal";
import { useAppToast } from "components/feedback";
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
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
  Switch,
  Text,
  Textarea,
  VStack,
  useColorMode,
} from "@chakra-ui/react";
import { FaRupeeSign, FaWallet } from "react-icons/fa";
import { createTechnicianPenalty, technicianWalletTransaction } from "api/wallet";
import { parseRupeesToPaise } from "utils/money";
import { formatInr } from "./FinancialBreakdown";
import TechnicianSearchCombobox from "./TechnicianSearchCombobox";

const SOURCE_OPTIONS = [
  { value: "bonus", label: "Bonus (credit)", type: "credit" },
  { value: "penalty", label: "Penalty (debit)", type: "debit" },
  { value: "adjustment", label: "Manual adjustment (credit/debit)", type: null },
];

const SOURCE_LABELS = {
  bonus: "Bonus",
  penalty: "Penalty",
  adjustment: "Adjustment",
};

const PENALTY_CATEGORY_OPTIONS = [
  { value: "LATE_ARRIVAL", label: "Late Arrival" },
  { value: "NO_SHOW", label: "No Show" },
  { value: "DAMAGE_CLAIM", label: "Damage Claim" },
  { value: "UNIFORM_KIT", label: "Uniform / Kit Deduction" },
  { value: "ADVANCE_RECOVERY", label: "Advance Recovery" },
  { value: "OTHER", label: "Other" },
];

const resolveSourceType = (value) => {
  const option = SOURCE_OPTIONS.find((item) => item.value === value);
  return option?.type || "credit";
};

export default function TechnicianWalletAdjustmentModal({
  isOpen,
  onClose,
  technicians = [],
  initialTechnicianId = "",
  initialSource = "bonus",
  isOwner = false,
  onSuccess,
}) {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const safeInitialSource = SOURCE_OPTIONS.some(
    (option) => option.value === initialSource
  )
    ? initialSource
    : "bonus";

  const [selectedTechId, setSelectedTechId] = useState(initialTechnicianId || "");
  const [source, setSource] = useState(safeInitialSource);
  const [type, setType] = useState(resolveSourceType(safeInitialSource));
  const [amountRupees, setAmountRupees] = useState("");
  const [reason, setReason] = useState("");
  const [penaltyCategory, setPenaltyCategory] = useState("OTHER");
  const [gstApplicable, setGstApplicable] = useState(false);
  const [bookingId, setBookingId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const submittingRef = useRef(false);

  useEffect(() => {
    if (isOpen) {
      const nextSource = SOURCE_OPTIONS.some(
        (option) => option.value === initialSource
      )
        ? initialSource
        : "bonus";
      setSelectedTechId(initialTechnicianId || "");
      setSource(nextSource);
      setType(resolveSourceType(nextSource));
      setAmountRupees("");
      setReason("");
      setPenaltyCategory("OTHER");
      setGstApplicable(false);
      setBookingId("");
      setIsSubmitting(false);
      setErrorMsg("");
    }
  }, [isOpen, initialTechnicianId, initialSource]);

  const amountPaise = parseRupeesToPaise(amountRupees);
  const isPenalty = source === "penalty";
  const penaltyGstPaise =
    isPenalty && gstApplicable && amountPaise
      ? Math.round((amountPaise * 1800) / 10000)
      : 0;
  const totalDebitPaise = (amountPaise || 0) + penaltyGstPaise;
  const reasonRequired = source !== "bonus";
  const isDebit = type === "debit";
  const selectedTech = technicians.find(
    (tech) =>
      String(tech._id || tech.id || tech.technicianId) === String(selectedTechId)
  );
  const selectedTechAvailablePaise =
    selectedTech?.availableBalancePaise ??
    (selectedTech?.walletBalance != null
      ? Math.round(Number(selectedTech.walletBalance) * 100)
      : null);
  const projectedDeficitPaise =
    isPenalty &&
    selectedTechAvailablePaise != null &&
    totalDebitPaise > selectedTechAvailablePaise
      ? totalDebitPaise - selectedTechAvailablePaise
      : 0;
  const selectedTechName =
    selectedTech?.name ||
    (selectedTech?.userId?.fname
      ? `${selectedTech.userId.fname} ${selectedTech.userId.lname || ""}`.trim()
      : "Technician");

  const handleSourceChange = (nextSource) => {
    setSource(nextSource);
    const option = SOURCE_OPTIONS.find((item) => item.value === nextSource);
    if (option?.type) {
      setType(option.type);
    } else {
      setType("credit");
    }
    if (nextSource !== "penalty") {
      setGstApplicable(false);
    }
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (submittingRef.current) return;
    setErrorMsg("");

    if (!isOwner && !isPenalty) {
      setErrorMsg("Owner access is required for manual wallet adjustments.");
      return;
    }
    if (!selectedTechId) {
      setErrorMsg("Select a technician before recording an adjustment.");
      return;
    }
    if (!amountPaise) {
      setErrorMsg("Enter a valid amount greater than ₹0 (up to two decimals).");
      return;
    }
    if (isPenalty && reason.trim().length < 5) {
      setErrorMsg(
        "A passbook note of at least 5 characters is required for penalties/deductions."
      );
      return;
    }
    if (reasonRequired && !reason.trim()) {
      setErrorMsg("A reason is required for manual adjustments.");
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const { data, error } = isPenalty
        ? await createTechnicianPenalty(selectedTechId, {
            category: penaltyCategory,
            baseAmountPaise: amountPaise,
            gstApplicable,
            bookingId: bookingId.trim() || undefined,
            description: reason.trim(),
          })
        : await technicianWalletTransaction({
            technicianId: selectedTechId,
            amountPaise,
            type,
            source,
            reason: reason.trim() || undefined,
          });

      if (error) {
        setErrorMsg(error);
        return;
      }

      const appliedPaise = isPenalty ? totalDebitPaise : amountPaise;
      toast({
        title: isPenalty
          ? "Penalty / deduction applied"
          : `${SOURCE_LABELS[source]} ${isDebit ? "debited" : "credited"}`,
        description: `${formatInr(appliedPaise)} ${isDebit ? "debited from" : "credited to"} ${selectedTechName}'s wallet.`,
        status: "success",
        duration: 4000,
        isClosable: true,
      });

      onSuccess && onSuccess(data);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || "Failed to record wallet adjustment.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      maxW={{ base: "95vw", md: "720px" }}
      isCentered
      closeOnOverlayClick={!isSubmitting}
      headerBg="teal.800"
      headerColor="white"
      closeButtonColor="white"
      title={
        <HStack spacing={3}>
          <Icon as={FaWallet} boxSize={5} color="teal.200" />
          <Box>
            <Text fontSize="lg" fontWeight="800">
              Manual Wallet Adjustment
            </Text>
            <Text fontSize="xs" color="teal.100">
              Credit or debit a technician wallet (Owner only, audited)
            </Text>
          </Box>
        </HStack>
      }
      footer={
        <HStack justify="flex-end" spacing={3} w="full">
          <Button variant="ghost" onClick={onClose} isDisabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            colorScheme={isDebit ? "red" : "teal"}
            onClick={handleSubmit}
            isLoading={isSubmitting}
            loadingText="Recording..."
            isDisabled={
              !isOwner ||
              !selectedTechId ||
              !amountPaise ||
              (reasonRequired && !reason.trim()) ||
              isSubmitting
            }
          >
            {isDebit ? "Record Debit" : "Record Credit"} (
            {amountPaise ? formatInr(amountPaise) : "₹0.00"})
          </Button>
        </HStack>
      }
    >
      <VStack spacing={5} align="stretch" as="form" onSubmit={handleSubmit}>
        {!isOwner && (
          <Alert status="error" borderRadius="10px">
            <AlertIcon />
            <AlertDescription fontSize="sm">
              Owner access is required. This action is restricted server-side.
            </AlertDescription>
          </Alert>
        )}

        <Box>
          <FormLabel
            fontSize="xs"
            fontWeight="800"
            textTransform="uppercase"
            color="gray.500"
          >
            Technician
          </FormLabel>
          <TechnicianSearchCombobox
            technicians={technicians}
            selectedTechId={selectedTechId}
            onSelect={setSelectedTechId}
            placeholder="Select a technician (search name or phone)..."
            isDark={isDark}
            isDisabled={isSubmitting}
            size="md"
            width="full"
            showBalance
          />
        </Box>

        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
          <FormControl isRequired>
            <FormLabel fontSize="xs" fontWeight="700">
              Adjustment Type
            </FormLabel>
            <Select
              value={source}
              onChange={(e) => handleSourceChange(e.target.value)}
              isDisabled={isSubmitting}
              borderRadius="10px"
              fontWeight="600"
            >
              {SOURCE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </FormControl>

          <FormControl>
            <FormLabel fontSize="xs" fontWeight="700">
              Direction
            </FormLabel>
            {source === "adjustment" ? (
              <Select
                value={type}
                onChange={(e) => setType(e.target.value)}
                isDisabled={isSubmitting}
                borderRadius="10px"
                fontWeight="600"
              >
                <option value="credit">Credit (add to wallet)</option>
                <option value="debit">Debit (deduct from wallet)</option>
              </Select>
            ) : (
              <Box
                px={3}
                h="40px"
                display="flex"
                alignItems="center"
                borderRadius="10px"
                border="1px solid"
                borderColor={isDark ? "gray.700" : "gray.200"}
                bg={isDark ? "gray.900" : "gray.50"}
              >
                <Badge colorScheme={isDebit ? "red" : "green"}>
                  {isDebit ? "DEBIT" : "CREDIT"}
                </Badge>
                <Text fontSize="2xs" color="gray.500" ml={2}>
                  fixed by adjustment type
                </Text>
              </Box>
            )}
          </FormControl>
        </SimpleGrid>

        {isPenalty && (
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
            <FormControl isRequired>
              <FormLabel fontSize="xs" fontWeight="700">
                Penalty / Deduction Category
              </FormLabel>
              <Select
                borderRadius="10px"
                value={penaltyCategory}
                onChange={(e) => setPenaltyCategory(e.target.value)}
                isDisabled={isSubmitting}
                fontWeight="600"
              >
                {PENALTY_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </FormControl>

            <FormControl>
              <FormLabel fontSize="xs" fontWeight="700">
                Linked Booking ID (optional)
              </FormLabel>
              <Input
                borderRadius="10px"
                placeholder="MongoDB Booking ObjectId"
                value={bookingId}
                onChange={(e) => setBookingId(e.target.value)}
                isDisabled={isSubmitting}
                fontFamily="mono"
                fontSize="xs"
              />
            </FormControl>
          </SimpleGrid>
        )}

        <FormControl isRequired>
          <FormLabel fontSize="xs" fontWeight="700">
            {isPenalty ? "Base Amount (₹)" : "Amount (₹)"}
          </FormLabel>
          <InputGroup size="md">
            <InputLeftElement pointerEvents="none">
              <Icon as={FaRupeeSign} color={isDebit ? "red.500" : "teal.500"} />
            </InputLeftElement>
            <Input
              borderRadius="10px"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="0.00"
              value={amountRupees}
              onChange={(e) => setAmountRupees(e.target.value)}
              isDisabled={isSubmitting}
              fontWeight="700"
            />
          </InputGroup>
          <FormHelperText fontSize="2xs">
            {isPenalty && amountPaise
              ? `Base ${formatInr(amountPaise)}${
                  gstApplicable ? ` + 18% GST (${formatInr(penaltyGstPaise)}) = Total Debit ${formatInr(totalDebitPaise)}` : ` = Total Debit ${formatInr(totalDebitPaise)}`
                }`
              : amountPaise
                ? `${isDebit ? "Debit" : "Credit"} of ${formatInr(amountPaise)}`
                : "Enter an amount with up to two decimal places."}
          </FormHelperText>
        </FormControl>

        {isPenalty && (
          <HStack
            justify="space-between"
            p={3}
            borderRadius="10px"
            border="1px solid"
            borderColor={isDark ? "gray.700" : "gray.200"}
            bg={isDark ? "gray.900" : "gray.50"}
          >
            <VStack align="start" spacing={0}>
              <Text fontSize="xs" fontWeight="700">
                Apply 18% GST (kits / physical goods)
              </Text>
              <Text fontSize="2xs" color="gray.500">
                Adds 18% GST to base deduction amount for passbook invoice tracking
              </Text>
            </VStack>
            <Switch
              colorScheme="teal"
              isChecked={gstApplicable}
              onChange={(e) => setGstApplicable(e.target.checked)}
              isDisabled={isSubmitting}
            />
          </HStack>
        )}

        <FormControl isRequired={reasonRequired}>
          <FormLabel fontSize="xs" fontWeight="700">
            {isPenalty
              ? "Passbook Description / Note (required, min 5 chars)"
              : `Reason ${reasonRequired ? "(required, audited)" : "(optional)"}`}
          </FormLabel>
          {isPenalty ? (
            <Textarea
              borderRadius="10px"
              rows={2}
              placeholder="e.g. Late arrival by 45 mins on job #BK-1024 or Safety Kit issued"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              isDisabled={isSubmitting}
              fontWeight="600"
            />
          ) : (
            <Input
              borderRadius="10px"
              placeholder="e.g. Manual correction / bonus"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              isDisabled={isSubmitting}
              fontWeight="600"
            />
          )}
        </FormControl>

        {projectedDeficitPaise > 0 && (
          <Alert status="error" variant="subtle" borderRadius="10px" alignItems="flex-start">
            <AlertIcon mt={0.5} />
            <AlertDescription fontSize="xs">
              Selected technician only has {formatInr(selectedTechAvailablePaise)} available.
              Applying {formatInr(totalDebitPaise)} will create {formatInr(projectedDeficitPaise)} in
              negative dues (`outstandingDuesPaise`), automatically recovered from future jobs.
            </AlertDescription>
          </Alert>
        )}

        {isPenalty && (
          <Alert status="warning" borderRadius="10px" alignItems="flex-start">
            <AlertIcon mt={0.5} />
            <AlertDescription fontSize="xs">
              Structured penalties debit available balance first, move any excess to outstanding dues,
              append an immutable passbook row (`PEN-...`), and send an instant push notification.
            </AlertDescription>
          </Alert>
        )}

        {errorMsg && (
          <Alert status="error" borderRadius="10px">
            <AlertIcon />
            <AlertDescription fontSize="sm">{errorMsg}</AlertDescription>
          </Alert>
        )}
      </VStack>
    </AppModal>
  );
}

TechnicianWalletAdjustmentModal.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
  technicians: PropTypes.array,
  initialTechnicianId: PropTypes.string,
  initialSource: PropTypes.oneOf(["bonus", "penalty", "adjustment"]),
  isOwner: PropTypes.bool,
  onSuccess: PropTypes.func,
};
