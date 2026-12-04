import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import AppModal from "components/common/AppModal";
import { useAppToast } from "components/feedback";
import {
  Alert,
  AlertIcon,
  Button,
  Checkbox,
  FormControl,
  FormHelperText,
  FormLabel,
  HStack,
  Input,
  InputGroup,
  InputRightElement,
  Select,
  SimpleGrid,
  Spinner,
  Text,
  VStack,
  useColorModeValue,
} from "@chakra-ui/react";
import { FaPercent } from "react-icons/fa";
import { getGstSetting, updateGstSetting } from "api/settings";

const validatePercent = (raw, label, max = 28) => {
  const number = Number(raw);
  if (raw === "" || !Number.isFinite(number)) return `Enter a valid ${label}.`;
  if (number < 0 || number > max) return `${label} must be between 0 and ${max}.`;
  if (Math.abs(number * 100 - Math.round(number * 100)) > 1e-9) {
    return `${label} supports at most 2 decimal places.`;
  }
  return null;
};

export default function GstSettingsModal({ isOpen, onClose, onSuccess }) {
  const toast = useAppToast();
  const helperColor = useColorModeValue("gray.500", "gray.400");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rate, setRate] = useState("0");
  const [model, setModel] = useState("inclusive_v3");
  const [commissionGst, setCommissionGst] = useState("18");
  const [tcsPercentage, setTcsPercentage] = useState("1");
  const [tcsEnabled, setTcsEnabled] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (isOpen) loadSetting();
  }, [isOpen]);

  const loadSetting = async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const { data, error } = await getGstSetting();
      if (error) {
        setErrorMsg(error);
        return;
      }
      const result = data?.result || {};
      setRate(String(Number(result.gstPercentage ?? 0)));
      setModel(result.gstModel || "inclusive_v3");
      setCommissionGst(String(Number(result.commissionGstPercentage ?? 18)));
      setTcsPercentage(String(Number(result.tcsPercentage ?? 1)));
      setTcsEnabled(result.tcsEnabled !== false);
    } catch (err) {
      setErrorMsg(err?.message || "Failed to load GST setting.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    const errors = [
      validatePercent(rate, "GST percentage"),
      validatePercent(commissionGst, "Commission GST percentage"),
      validatePercent(tcsPercentage, "TCS percentage", 10),
    ].filter(Boolean);
    if (errors.length > 0) {
      setErrorMsg(errors[0]);
      return;
    }

    setSaving(true);
    setErrorMsg("");
    try {
      const { data, error } = await updateGstSetting({
        gstPercentage: Number(rate),
        gstModel: model,
        commissionGstPercentage: Number(commissionGst),
        tcsPercentage: Number(tcsPercentage),
        tcsEnabled,
      });
      if (error) {
        setErrorMsg(error);
        return;
      }
      toast({
        title: "GST configuration saved",
        description: "Changes apply to new bookings only.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      if (onSuccess) onSuccess(data?.result);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || "Failed to save GST setting.");
    } finally {
      setSaving(false);
    }
  };

  const exclusive = model === "exclusive_v4";
  const example = (() => {
    const numeric = Number(rate);
    if (!Number.isFinite(numeric) || numeric <= 0) return null;
    if (exclusive) {
      const base = 2000;
      const gst = Math.round(base * numeric) / 100;
      return { base, gst, total: base + gst };
    }
    const total = 2000;
    const basePaise = Math.round((total * 100 * 100) / (100 + numeric));
    return {
      base: basePaise / 100,
      gst: (total * 100 - basePaise) / 100,
      total,
    };
  })();

  return (
    <AppModal
      isOpen={isOpen}
      onClose={saving ? () => {} : onClose}
      title="GST Configuration"
      subtitle="Choose inclusive v3 or exclusive v4 pricing, and set commission GST plus TCS for v4."
      icon={FaPercent}
      tone="info"
      size="lg"
      footer={
        <HStack spacing={3} w="100%" justify="flex-end">
          <Button variant="ghost" onClick={onClose} isDisabled={saving}>
            Cancel
          </Button>
          <Button colorScheme="teal" onClick={handleSave} isLoading={saving} isDisabled={loading}>
            Save GST
          </Button>
        </HStack>
      }
    >
      {loading ? (
        <HStack justify="center" py={10}>
          <Spinner />
        </HStack>
      ) : (
        <VStack align="stretch" spacing={4}>
          <Alert status="warning" borderRadius="8px">
            <AlertIcon />
            <Text fontSize="sm" fontWeight="600">
              Changes apply to new bookings only. Existing bookings keep their snapshotted GST.
            </Text>
          </Alert>

          {errorMsg && (
            <Alert status="error" borderRadius="8px">
              <AlertIcon />
              <Text fontSize="sm">{errorMsg}</Text>
            </Alert>
          )}

          <FormControl isRequired>
            <FormLabel fontSize="sm" fontWeight="600">Pricing model</FormLabel>
            <Select
              value={model}
              onChange={(event) => setModel(event.target.value)}
              isDisabled={saving}
              borderRadius="8px"
            >
              <option value="inclusive_v3">Inclusive v3 — price already includes GST</option>
              <option value="exclusive_v4">Exclusive v4 — GST added on top of base</option>
            </Select>
            <FormHelperText fontSize="xs" color={helperColor}>
              v4 requires every technician to have a verified GSTIN.
            </FormHelperText>
          </FormControl>

          <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
            <FormControl isRequired>
              <FormLabel fontSize="sm" fontWeight="600">GST percentage</FormLabel>
              <InputGroup>
                <Input
                  type="number"
                  min={0}
                  max={28}
                  step="0.01"
                  value={rate}
                  onChange={(event) => setRate(event.target.value)}
                  isDisabled={saving}
                  borderRadius="8px"
                />
                <InputRightElement pointerEvents="none" color="gray.500" fontSize="sm">
                  %
                </InputRightElement>
              </InputGroup>
            </FormControl>

            <FormControl isRequired>
              <FormLabel fontSize="sm" fontWeight="600">Commission GST</FormLabel>
              <InputGroup>
                <Input
                  type="number"
                  min={0}
                  max={28}
                  step="0.01"
                  value={commissionGst}
                  onChange={(event) => setCommissionGst(event.target.value)}
                  isDisabled={saving || !exclusive}
                  borderRadius="8px"
                />
                <InputRightElement pointerEvents="none" color="gray.500" fontSize="sm">
                  %
                </InputRightElement>
              </InputGroup>
            </FormControl>

            <FormControl isRequired>
              <FormLabel fontSize="sm" fontWeight="600">TCS percentage</FormLabel>
              <InputGroup>
                <Input
                  type="number"
                  min={0}
                  max={10}
                  step="0.01"
                  value={tcsPercentage}
                  onChange={(event) => setTcsPercentage(event.target.value)}
                  isDisabled={saving || !exclusive || !tcsEnabled}
                  borderRadius="8px"
                />
                <InputRightElement pointerEvents="none" color="gray.500" fontSize="sm">
                  %
                </InputRightElement>
              </InputGroup>
            </FormControl>

            <FormControl display="flex" alignItems="center" pt={{ base: 0, sm: 8 }}>
              <Checkbox
                isChecked={tcsEnabled}
                onChange={(event) => setTcsEnabled(event.target.checked)}
                isDisabled={saving || !exclusive}
                fontSize="sm"
              >
                Withhold TCS from payout
              </Checkbox>
            </FormControl>
          </SimpleGrid>

          {example && (
            <Alert status="info" borderRadius="8px">
              <AlertIcon />
              <Text fontSize="sm">
                {exclusive
                  ? `At ${rate}%: ₹${example.base.toFixed(0)} base + ₹${example.gst.toFixed(2)} GST = ₹${example.total.toFixed(2)} customer total.`
                  : `At ${rate}%: ₹${example.total.toFixed(0)} customer price contains ₹${example.gst.toFixed(2)} GST and ₹${example.base.toFixed(2)} ex-GST base.`}
              </Text>
            </Alert>
          )}
        </VStack>
      )}
    </AppModal>
  );
}

GstSettingsModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func,
};
