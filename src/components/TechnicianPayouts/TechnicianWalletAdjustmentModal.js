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
  Text,
  VStack,
  useColorMode,
} from "@chakra-ui/react";
import { FaRupeeSign, FaWallet } from "react-icons/fa";
import { technicianWalletTransaction } from "api/wallet";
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
      setIsSubmitting(false);
      setErrorMsg("");
    }
  }, [isOpen, initialTechnicianId, initialSource]);

  const amountPaise = parseRupeesToPaise(amountRupees);
  const reasonRequired = source !== "bonus";
  const isDebit = type === "debit";
  const selectedTech = technicians.find(
    (tech) =>
      String(tech._id || tech.id || tech.technicianId) === String(selectedTechId)
  );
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
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (submittingRef.current) return;
    setErrorMsg("");

    if (!isOwner) {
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
    if (reasonRequired && !reason.trim()) {
      setErrorMsg(
        source === "penalty"
          ? "A reason is required for penalty debits."
          : "A reason is required for manual adjustments."
      );
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const payload = {
        technicianId: selectedTechId,
        amountPaise,
        type,
        source,
        reason: reason.trim() || undefined,
      };
      const { data, error } = await technicianWalletTransaction(payload);

      if (error) {
        setErrorMsg(error);
        return;
      }

      toast({
        title: `${SOURCE_LABELS[source]} ${isDebit ? "debited" : "credited"}`,
        description: `${formatInr(amountPaise)} ${isDebit ? "debited from" : "credited to"} ${selectedTechName}'s wallet.`,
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

        <FormControl isRequired>
          <FormLabel fontSize="xs" fontWeight="700">
            Amount (₹)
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
            {amountPaise
              ? `${isDebit ? "Debit" : "Credit"} of ${formatInr(amountPaise)}`
              : "Enter an amount with up to two decimal places."}
          </FormHelperText>
        </FormControl>

        <FormControl isRequired={reasonRequired}>
          <FormLabel fontSize="xs" fontWeight="700">
            Reason {reasonRequired ? "(required, audited)" : "(optional)"}
          </FormLabel>
          <Input
            borderRadius="10px"
            placeholder={
              source === "penalty"
                ? "e.g. Customer complaint penalty"
                : "e.g. Manual correction / bonus"
            }
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            isDisabled={isSubmitting}
            fontWeight="600"
          />
        </FormControl>

        {source === "penalty" && (
          <Alert status="warning" borderRadius="10px" alignItems="flex-start">
            <AlertIcon mt={0.5} />
            <AlertDescription fontSize="xs">
              Penalty debits deduct from available balance first. If the balance
              is insufficient, the remainder is added to outstanding dues and
              recovered from future earnings. Identical amount/source/type
              submissions are deduplicated by the server.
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
