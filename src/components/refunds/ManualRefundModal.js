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
  destinationType: "bank",
  accountName: "",
  accountNumber: "",
  ifscCode: "",
  vpa: "",
  utr: "",
  payoutMode: "NEFT",
  proofUrl: "",
  transferDate: today(),
  note: "",
});

const amountLabel = (paise) =>
  `₹${(Number(paise || 0) / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export default function ManualRefundModal({
  isOpen,
  onClose,
  onConfirm,
  amountPaise,
  title = "Record manual refund",
  subtitle = "Enter the transfer details after the customer has received the money.",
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

    let destination;
    if (form.destinationType === "upi") {
      if (!form.vpa.trim()) {
        setError("Customer UPI ID is required.");
        return false;
      }
      destination = { type: "vpa", vpa: form.vpa.trim() };
    } else {
      if (
        !form.accountName.trim() ||
        !form.accountNumber.trim() ||
        !form.ifscCode.trim()
      ) {
        setError("Account name, number, and IFSC are required.");
        return false;
      }
      destination = {
        type: "bank",
        accountName: form.accountName.trim(),
        accountNumber: form.accountNumber.trim(),
        ifscCode: form.ifscCode.trim().toUpperCase(),
      };
    }

    setError("");
    try {
      const result = await onConfirm({
        amountPaise,
        destination,
        utr: cleanUtr,
        payoutMode: form.payoutMode,
        proofUrl: form.proofUrl.trim(),
        transferDate: form.transferDate || null,
        note: form.note.trim() || null,
      });
      if (result !== false) onClose();
      return result;
    } catch (err) {
      setError(err?.message || "Could not record the refund.");
      return false;
    }
  };

  return (
    <AppModal
      isOpen={isOpen}
      onClose={isSubmitting ? () => {} : onClose}
      title={title}
      subtitle={subtitle}
      size="lg"
      isBusy={isSubmitting}
      error={error || undefined}
      primaryAction={{
        label: "Record refund",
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
        <Text fontSize="sm" fontWeight="800" color="gray.700">
          Refund amount: {amountLabel(amountPaise)}
        </Text>

        <FormControl>
          <FormLabel fontSize="xs" fontWeight="700">
            Destination
          </FormLabel>
          <Select size="sm" value={form.destinationType} onChange={update("destinationType")}>
            <option value="bank">Bank account</option>
            <option value="upi">UPI ID</option>
          </Select>
        </FormControl>

        {form.destinationType === "upi" ? (
          <FormControl>
            <FormLabel fontSize="xs" fontWeight="700">
              Customer UPI ID
            </FormLabel>
            <Input size="sm" value={form.vpa} onChange={update("vpa")} placeholder="name@bank" />
          </FormControl>
        ) : (
          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3}>
            <FormControl>
              <FormLabel fontSize="xs" fontWeight="700">
                Account name
              </FormLabel>
              <Input size="sm" value={form.accountName} onChange={update("accountName")} />
            </FormControl>
            <FormControl>
              <FormLabel fontSize="xs" fontWeight="700">
                Account number
              </FormLabel>
              <Input size="sm" value={form.accountNumber} onChange={update("accountNumber")} />
            </FormControl>
            <FormControl>
              <FormLabel fontSize="xs" fontWeight="700">
                IFSC
              </FormLabel>
              <Input
                size="sm"
                value={form.ifscCode}
                onChange={update("ifscCode")}
                textTransform="uppercase"
              />
            </FormControl>
          </SimpleGrid>
        )}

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
            <FormHelperText fontSize="2xs">Receipt, screenshot, or bank reference link.</FormHelperText>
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

ManualRefundModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
  amountPaise: PropTypes.number,
  title: PropTypes.string,
  subtitle: PropTypes.string,
  isSubmitting: PropTypes.bool,
};
