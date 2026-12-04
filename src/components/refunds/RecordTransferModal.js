import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import {
  FormControl,
  FormHelperText,
  FormLabel,
  Input,
  Select,
  SimpleGrid,
  Text,
  Textarea,
  VStack,
} from "@chakra-ui/react";
import AppModal from "components/common/AppModal";

const today = () => new Date().toISOString().slice(0, 10);

const initialForm = () => ({
  utr: "",
  payoutMode: "NEFT",
  proofUrl: "",
  transferDate: today(),
  note: "",
});

export default function RecordTransferModal({
  isOpen,
  onClose,
  onConfirm,
  amountPaise,
  isSubmitting = false,
}) {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setForm(initialForm());
      setError("");
    }
  }, [isOpen]);

  const update = (key) => (event) =>
    setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const handleConfirm = async () => {
    const cleanUtr = form.utr.trim().toUpperCase();
    if (!/^[A-Z0-9]{8,30}$/.test(cleanUtr)) {
      setError("UTR must be 8-30 letters/numbers.");
      return false;
    }
    if (!/^https?:\/\/\S+$/i.test(form.proofUrl.trim())) {
      setError("Proof must be a valid http(s) link.");
      return false;
    }
    setError("");
    try {
      const result = await onConfirm({
        utr: cleanUtr,
        payoutMode: form.payoutMode,
        proofUrl: form.proofUrl.trim(),
        transferDate: form.transferDate || null,
        note: form.note.trim() || null,
      });
      if (result !== false) onClose();
      return result;
    } catch (err) {
      setError(err?.message || "Could not record the transfer.");
      return false;
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      title="Record customer transfer"
      subtitle="Only record this after the customer has received the money."
      size="md"
      isBusy={isSubmitting}
      error={error || undefined}
      primaryAction={{
        label: "Record transfer",
        onClick: handleConfirm,
        isLoading: isSubmitting,
        loadingText: "Recording",
        colorScheme: "teal",
      }}
      secondaryAction={{
        label: "Cancel",
        onClick: onClose,
        variant: "ghost",
        isDisabled: isSubmitting,
      }}
    >
      <VStack align="stretch" spacing={4}>
        {amountPaise ? (
          <Text fontSize="sm" fontWeight="800" color="gray.700">
            Payout amount: ₹
            {(Number(amountPaise) / 100).toLocaleString("en-IN", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </Text>
        ) : null}
        <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
          <FormControl isRequired>
            <FormLabel fontSize="xs" fontWeight="700">
              UTR / reference
            </FormLabel>
            <Input
              size="sm"
              value={form.utr}
              onChange={update("utr")}
              placeholder="HDFC12345678"
              textTransform="uppercase"
            />
          </FormControl>
          <FormControl>
            <FormLabel fontSize="xs" fontWeight="700">
              Transfer mode
            </FormLabel>
            <Select size="sm" value={form.payoutMode} onChange={update("payoutMode")}>
              <option value="NEFT">NEFT</option>
              <option value="IMPS">IMPS</option>
              <option value="RTGS">RTGS</option>
              <option value="UPI">UPI</option>
            </Select>
          </FormControl>
          <FormControl>
            <FormLabel fontSize="xs" fontWeight="700">
              Transfer date
            </FormLabel>
            <Input size="sm" type="date" value={form.transferDate} onChange={update("transferDate")} />
          </FormControl>
          <FormControl isRequired>
            <FormLabel fontSize="xs" fontWeight="700">
              Proof URL
            </FormLabel>
            <Input
              size="sm"
              value={form.proofUrl}
              onChange={update("proofUrl")}
              placeholder="https://..."
            />
            <FormHelperText fontSize="2xs">
              Receipt, screenshot, or bank reference link.
            </FormHelperText>
          </FormControl>
        </SimpleGrid>
        <FormControl>
          <FormLabel fontSize="xs" fontWeight="700">
            Note
          </FormLabel>
          <Textarea size="sm" rows={2} value={form.note} onChange={update("note")} />
        </FormControl>
      </VStack>
    </AppModal>
  );
}

RecordTransferModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
  amountPaise: PropTypes.number,
  isSubmitting: PropTypes.bool,
};
