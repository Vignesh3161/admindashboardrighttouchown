// src/components/Scheduling/PoolConfigModal.js
import React, { useState, useEffect } from "react";
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  Button,
  Box,
  Text,
  Badge,
  HStack,
  Switch,
  FormControl,
  FormLabel,
  FormHelperText,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Skeleton,
  Alert,
  AlertIcon,
  useColorMode,
} from "@chakra-ui/react";
import { useAppToast, FormErrorSummary } from "components/feedback";
import { getScheduledPoolConfig, updateScheduledPoolConfig } from "api/scheduling";
import { useAppSelector } from "store/hooks";
import { selectIsOwner } from "store/slices/authSlice";
import { unwrapSchedulingPayload } from "./schedulingFormatters";

export default function PoolConfigModal({ isOpen, onClose, onConfigSaved }) {
  const toast = useAppToast();
  const isOwner = useAppSelector(selectIsOwner);
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [escalationLeadMinutes, setEscalationLeadMinutes] = useState(120);
  const [error, setError] = useState(null);
  const [saveError, setSaveError] = useState(null);

  const fetchConfig = async () => {
    try {
      setLoading(true);
      setError(null);
      setSaveError(null);
      const { data, error: requestError } = await getScheduledPoolConfig();
      if (requestError) {
        setError(requestError);
        return;
      }

      const cfg = unwrapSchedulingPayload(data);
      if (typeof cfg.enabled === "boolean") setEnabled(cfg.enabled);
      if (typeof cfg.escalationLeadMinutes === "number") {
        setEscalationLeadMinutes(cfg.escalationLeadMinutes);
      }
    } catch (err) {
      console.error("fetchConfig error:", err);
      setError(err?.message || "Failed to load pool configuration.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    fetchConfig();
  }, [isOpen]);

  const handleSave = async () => {
    try {
      setSaving(true);
      setSaveError(null);
      const { error: reqSaveError } = await updateScheduledPoolConfig({
        enabled,
        escalationLeadMinutes: Number(escalationLeadMinutes) || 120,
      });
      if (reqSaveError) throw new Error(reqSaveError);

      toast({
        title: "Pool Configuration Saved",
        description: "Scheduled job pool runtime settings successfully updated.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });

      if (onConfigSaved) onConfigSaved();
      onClose();
    } catch (err) {
      console.error("handleSave config error:", err);
      setSaveError(err);
      toast.error(err, {
        title: "Save Failed",
        description: err?.message || "Could not update pool configuration.",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const hours = Math.floor(escalationLeadMinutes / 60);
  const mins = escalationLeadMinutes % 60;
  const timeDisplay = `${hours ? `${hours} hr ` : ""}${mins ? `${mins} min` : ""}`.trim() || "0 min";

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
      <ModalContent
        borderRadius="16px"
        bg={isDark ? "gray.850" : "white"}
        border="1px solid"
        borderColor={isDark ? "gray.700" : "gray.200"}
      >
        <ModalHeader pb={2}>
          <HStack spacing={2} mb={1}>
            <Badge colorScheme="teal" borderRadius="md" px={2} py={0.5} fontSize="xs">
              Pool Rules
            </Badge>
          </HStack>
          <Text fontSize="md" fontWeight="800" color={isDark ? "white" : "gray.800"}>
            Scheduled Pool Timing Rules
          </Text>
        </ModalHeader>
        <ModalCloseButton top={4} right={4} />

        <ModalBody pt={1} pb={4}>
          <Box mb={3}>
            <FormErrorSummary
              error={error || saveError}
              onRetry={error ? fetchConfig : undefined}
            />
          </Box>

          {loading ? (
            <Skeleton h="120px" borderRadius="10px" />
          ) : (
            <Box>
              {!isOwner && (
                <Alert status="info" borderRadius="10px" mb={4} fontSize="xs">
                  <AlertIcon />
                  <Text>
                    Read-only view: only an <strong>Owner</strong> can change Scheduled Pool timing rules.
                  </Text>
                </Alert>
              )}
              <FormControl display="flex" alignItems="center" justifyContent="space-between" mb={4}>
                <Box pr={3}>
                  <FormLabel fontSize="sm" fontWeight="700" mb={0}>
                    Offer future bookings in Technician Pool
                  </FormLabel>
                  <FormHelperText fontSize="2xs" color="gray.500" mt={0.5}>
                    When turned on, eligible technicians see upcoming scheduled jobs and can claim them in advance.
                  </FormHelperText>
                </Box>
                <Switch
                  colorScheme="teal"
                  size="md"
                  isChecked={enabled}
                  isDisabled={!isOwner}
                  onChange={(e) => setEnabled(e.target.checked)}
                />
              </FormControl>

              <FormControl mb={2}>
                <FormLabel fontSize="sm" fontWeight="700" mb={1}>
                  Flag for admin help before start time (minutes):
                </FormLabel>
                <NumberInput
                  size="sm"
                  min={15}
                  max={720}
                  step={15}
                  value={escalationLeadMinutes}
                  isDisabled={!isOwner}
                  onChange={(_, val) => setEscalationLeadMinutes(val)}
                  borderRadius="8px"
                >
                  <NumberInputField bg={isDark ? "gray.800" : "white"} />
                  <NumberInputStepper>
                    <NumberIncrementStepper />
                    <NumberDecrementStepper />
                  </NumberInputStepper>
                </NumberInput>
                <FormHelperText fontSize="2xs" color="teal.600" fontWeight="600" mt={1}>
                  Unclaimed jobs automatically appear under Needs Admin Attention {timeDisplay} before the appointment.
                </FormHelperText>
              </FormControl>
            </Box>
          )}
        </ModalBody>

        <ModalFooter pt={2}>
          <Button variant="ghost" size="sm" mr={3} onClick={onClose} isDisabled={saving}>
            {isOwner ? "Cancel" : "Close"}
          </Button>
          {isOwner && (
            <Button
              size="sm"
              colorScheme="teal"
              borderRadius="8px"
              onClick={handleSave}
              isLoading={saving}
              isDisabled={loading}
            >
              Save Settings
            </Button>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
