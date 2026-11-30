import React, { useEffect, useState } from "react";
import PropTypes from "prop-types";
import AppModal from "components/common/AppModal";
import { useAppToast } from "components/feedback";
import {
  Alert,
  AlertIcon,
  Button,
  FormControl,
  FormHelperText,
  FormLabel,
  HStack,
  Input,
  InputGroup,
  InputRightElement,
  Spinner,
  Text,
  VStack,
  useColorModeValue,
} from "@chakra-ui/react";
import { FaPercent } from "react-icons/fa";
import { getGstSetting, updateGstSetting } from "api/settings";

/**
 * GstSettingsModal — Owner console for the single global INCLUSIVE GST rate.
 *
 * The owner-entered service price is the customer-facing total; GST is
 * extracted out of that amount and never added on top. The rate is
 * snapshotted onto each new booking, so changes never rewrite old bookings.
 */
export default function GstSettingsModal({ isOpen, onClose, onSuccess }) {
  const toast = useAppToast();
  const helperColor = useColorModeValue("gray.500", "gray.400");

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [value, setValue] = useState("0");
  const [current, setCurrent] = useState(0);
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
      const rate = Number(data?.result?.gstPercentage ?? 0);
      const safeRate = Number.isFinite(rate) ? rate : 0;
      setCurrent(safeRate);
      setValue(String(safeRate));
    } catch (err) {
      setErrorMsg(err?.message || "Failed to load GST setting.");
    } finally {
      setLoading(false);
    }
  };

  const validate = (raw) => {
    const number = Number(raw);
    if (raw === "" || !Number.isFinite(number)) return "Enter a valid GST percentage.";
    if (number < 0 || number > 28) return "GST must be between 0 and 28.";
    if (Math.abs(number * 100 - Math.round(number * 100)) > 1e-9) {
      return "GST supports at most 2 decimal places.";
    }
    return null;
  };

  const handleSave = async () => {
    const validationError = validate(value);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setSaving(true);
    setErrorMsg("");
    try {
      const { data, error } = await updateGstSetting(Number(value));
      if (error) {
        setErrorMsg(error);
        return;
      }
      const savedRate = Number(data?.result?.gstPercentage ?? Number(value));
      setCurrent(savedRate);
      setValue(String(savedRate));
      toast({
        title: "GST setting saved",
        description: "Changes apply to new bookings only.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      if (onSuccess) onSuccess(savedRate);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || "Failed to save GST setting.");
    } finally {
      setSaving(false);
    }
  };

  const example = (() => {
    const rate = Number(value);
    if (!Number.isFinite(rate) || rate <= 0) return null;
    const pricePaise = 100000;
    const basePaise = Math.round((pricePaise * 100) / (100 + rate));
    return {
      price: pricePaise / 100,
      base: basePaise / 100,
      gst: (pricePaise - basePaise) / 100,
    };
  })();

  return (
    <AppModal
      isOpen={isOpen}
      onClose={saving ? () => {} : onClose}
      title="GST Settings"
      subtitle="Single global GST rate for every service. The customer price already includes GST."
      icon={FaPercent}
      tone="info"
      size="lg"
      footer={
        <HStack spacing={3} w="100%" justify="flex-end">
          <Button variant="ghost" onClick={onClose} isDisabled={saving}>
            Cancel
          </Button>
          <Button
            colorScheme="teal"
            onClick={handleSave}
            isLoading={saving}
            isDisabled={loading}
          >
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
              Changes apply to new bookings only. Existing bookings keep their
              snapshotted GST.
            </Text>
          </Alert>

          {errorMsg && (
            <Alert status="error" borderRadius="8px">
              <AlertIcon />
              <Text fontSize="sm">{errorMsg}</Text>
            </Alert>
          )}

          <FormControl isRequired>
            <FormLabel fontSize="sm" fontWeight="600">
              Global GST Percentage
            </FormLabel>
            <InputGroup maxW="220px">
              <Input
                type="number"
                min={0}
                max={28}
                step="0.01"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                isDisabled={saving}
                borderRadius="8px"
              />
              <InputRightElement pointerEvents="none" color="gray.500" fontSize="sm">
                %
              </InputRightElement>
            </InputGroup>
            <FormHelperText fontSize="xs" color={helperColor}>
              Inclusive: the service price is the customer-facing total. GST is
              extracted from it, never added on top.
            </FormHelperText>
          </FormControl>

          <Text fontSize="sm" color={helperColor}>
            Current saved rate: <b>{current}%</b>
          </Text>

          {example && (
            <Alert status="info" borderRadius="8px">
              <AlertIcon />
              <Text fontSize="sm">
                Example at {value}%: a ₹{example.price.toFixed(0)} customer price
                contains ₹{example.gst.toFixed(2)} GST and ₹
                {example.base.toFixed(2)} ex-GST base.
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
