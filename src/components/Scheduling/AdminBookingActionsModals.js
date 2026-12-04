import React, { useState, useEffect, useMemo } from "react";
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
  VStack,
  HStack,
  FormControl,
  FormLabel,
  Input,
  Select,
  Textarea,
  Alert,
  AlertIcon,
  Checkbox,
  Wrap,
  WrapItem,
  Tag,
  useColorMode,
} from "@chakra-ui/react";
import { useAppToast } from "components/feedback";
import {
  adminCancelBooking,
  adminRescheduleBooking,
  adminArchiveBooking,
  getScheduleSlotSettings,
} from "api/scheduling";
import {
  formatIstDateKey,
  formatFriendlyDateTime,
  unwrapSchedulingPayload,
} from "./schedulingFormatters";

const CANCEL_PRESET_REASONS = [
  "Customer requested cancellation",
  "No technician available in area",
  "Customer unreachable at appointment time",
  "Duplicate booking",
];

export function AdminCancelBookingModal({ isOpen, onClose, booking, onSuccess }) {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) setReason("");
  }, [isOpen]);

  const bookingId = booking?._id || booking?.bookingId || booking?.id || "";
  const serviceName =
    booking?.serviceId?.serviceName || booking?.serviceName || "Booking";

  const handleConfirm = async () => {
    if (!bookingId || !reason.trim()) return;
    try {
      setSubmitting(true);
      const { error } = await adminCancelBooking(bookingId, {
        reason: reason.trim(),
      });
      if (error) throw new Error(error);
      toast({
        title: "Booking Cancelled",
        description:
          "Any reserved slot has been freed and notifications have been sent.",
        status: "success",
        duration: 3500,
        isClosable: true,
      });
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      toast.error(err, { title: "Cancel Failed" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
      <ModalContent borderRadius="16px" bg={isDark ? "gray.850" : "white"}>
        <ModalHeader fontSize="md" fontWeight="800">
          Cancel Booking (#{String(bookingId).slice(-6).toUpperCase()})
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={4}>
          <Alert status="warning" borderRadius="10px" mb={3} fontSize="xs">
            <AlertIcon />
            <Text>
              Customer pays no fee and the technician is not penalised. Both are notified. Reason required.
            </Text>
          </Alert>

          <Text fontSize="xs" fontWeight="700" color="gray.500" mb={1.5}>
            Quick Reason:
          </Text>
          <Wrap spacing={1.5} mb={3}>
            {CANCEL_PRESET_REASONS.map((preset) => (
              <WrapItem key={preset}>
                <Tag
                  size="sm"
                  cursor="pointer"
                  colorScheme={reason === preset ? "red" : "gray"}
                  onClick={() => setReason(preset)}
                >
                  {preset}
                </Tag>
              </WrapItem>
            ))}
          </Wrap>

          <FormControl isRequired>
            <FormLabel fontSize="xs" fontWeight="700">
              Cancellation Reason (Required)
            </FormLabel>
            <Textarea
              size="sm"
              rows={3}
              borderRadius="8px"
              placeholder="Explain why this booking is being cancelled..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </FormControl>
        </ModalBody>
        <ModalFooter pt={1}>
          <Button variant="ghost" size="sm" mr={2} onClick={onClose} isDisabled={submitting}>
            Go back
          </Button>
          <Button
            size="sm"
            colorScheme="red"
            isDisabled={!reason.trim()}
            isLoading={submitting}
            onClick={handleConfirm}
          >
            Cancel booking
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

const buildDefaultSlots = () => [
  { startTime: "09:00", label: "09:00 AM - 12:00 PM" },
  { startTime: "12:00", label: "12:00 PM - 03:00 PM" },
  { startTime: "15:00", label: "03:00 PM - 06:00 PM" },
  { startTime: "18:00", label: "06:00 PM - 09:00 PM" },
];

export function AdminRescheduleBookingModal({
  isOpen,
  onClose,
  booking,
  onSuccess,
}) {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const upcomingDates = useMemo(() => {
    const out = [];
    const now = Date.now();
    for (let i = 1; i <= 7; i++) {
      const dt = new Date(now + i * 24 * 60 * 60 * 1000);
      out.push({
        value: formatIstDateKey(dt),
        label: dt.toLocaleDateString("en-IN", {
          timeZone: "Asia/Kolkata",
          weekday: "short",
          day: "numeric",
          month: "short",
        }),
      });
    }
    return out;
  }, []);

  const [slots, setSlots] = useState(buildDefaultSlots);
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("09:00");
  const [reason, setReason] = useState("");
  const [releaseTechnician, setReleaseTechnician] = useState(false);
  const [conflictError, setConflictError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setScheduledDate(upcomingDates[0]?.value || "");
    setScheduledTime("09:00");
    setReason("");
    setReleaseTechnician(false);
    setConflictError("");

    getScheduleSlotSettings()
      .then(({ data }) => {
        const cfg = unwrapSchedulingPayload(data);
        if (Array.isArray(cfg?.slots) && cfg.slots.length > 0) {
          setSlots(
            cfg.slots.map((s) => ({
              startTime: s.startTime || s.value || "09:00",
              label: s.label || `${s.startTime} slot`,
            }))
          );
          setScheduledTime(cfg.slots[0]?.startTime || cfg.slots[0]?.value || "09:00");
        }
      })
      .catch(() => {});
  }, [isOpen, upcomingDates]);

  const bookingId = booking?._id || booking?.bookingId || booking?.id || "";
  const hasTech = Boolean(booking?.technicianId);

  const handleConfirm = async () => {
    if (!bookingId || !scheduledDate || !scheduledTime || !reason.trim()) return;
    try {
      setSubmitting(true);
      setConflictError("");
      const { error, rawError } = await adminRescheduleBooking(bookingId, {
        scheduledDate,
        scheduledTime,
        reason: reason.trim(),
        releaseTechnician,
      });
      const errCode = rawError?.response?.data?.code;
      if (error) {
        if (errCode === "TECHNICIAN_SLOT_CONFLICT") {
          setConflictError(error);
          return;
        }
        throw new Error(error);
      }

      toast({
        title: "Booking Rescheduled",
        description: releaseTechnician
          ? "Moved to the new slot and returned to the pool for pickup."
          : "Appointment window updated successfully.",
        status: "success",
        duration: 3500,
        isClosable: true,
      });
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      toast.error(err, { title: "Reschedule Failed" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="md">
      <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
      <ModalContent borderRadius="16px" bg={isDark ? "gray.850" : "white"}>
        <ModalHeader fontSize="md" fontWeight="800">
          Reschedule Appointment
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={4}>
          <VStack spacing={3} align="stretch">
            <Box
              p={2.5}
              borderRadius="8px"
              bg={isDark ? "gray.800" : "gray.50"}
              fontSize="xs"
            >
              <Text color="gray.500">Current Appointment</Text>
              <Text fontWeight="700">
                {booking?.scheduledAt
                  ? formatFriendlyDateTime(booking.scheduledAt)
                  : booking?.slotLabel || "Unscheduled"}
              </Text>
            </Box>

            <HStack spacing={3}>
              <FormControl isRequired>
                <FormLabel fontSize="xs" fontWeight="700">
                  New Date (IST)
                </FormLabel>
                <Select
                  size="sm"
                  borderRadius="8px"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                >
                  {upcomingDates.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label} ({d.value})
                    </option>
                  ))}
                </Select>
              </FormControl>

              <FormControl isRequired>
                <FormLabel fontSize="xs" fontWeight="700">
                  Time Window (IST)
                </FormLabel>
                <Select
                  size="sm"
                  borderRadius="8px"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                >
                  {slots.map((s) => (
                    <option key={s.startTime} value={s.startTime}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </FormControl>
            </HStack>

            {hasTech && (
              <Box
                p={2.5}
                borderRadius="8px"
                border="1px solid"
                borderColor={conflictError ? "red.300" : isDark ? "gray.700" : "gray.200"}
                bg={conflictError ? "red.50" : isDark ? "gray.800" : "gray.50"}
              >
                <Checkbox
                  size="sm"
                  colorScheme="orange"
                  isChecked={releaseTechnician}
                  onChange={(e) => setReleaseTechnician(e.target.checked)}
                >
                  <Text fontSize="xs" fontWeight="600" color={isDark ? "gray.200" : "gray.800"}>
                    Release currently assigned technician back to the pool (no penalty)
                  </Text>
                </Checkbox>
              </Box>
            )}

            {conflictError && (
              <Alert status="error" borderRadius="10px" fontSize="xs">
                <AlertIcon />
                <Box>
                  <Text fontWeight="700">Technician has another booking in this slot</Text>
                  <Text>{conflictError}</Text>
                </Box>
              </Alert>
            )}

            <FormControl isRequired>
              <FormLabel fontSize="xs" fontWeight="700">
                Reschedule Reason (Required for Audit Log)
              </FormLabel>
              <Textarea
                size="sm"
                rows={3}
                borderRadius="8px"
                placeholder="e.g., Customer requested tomorrow afternoon slot..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </FormControl>
          </VStack>
        </ModalBody>
        <ModalFooter pt={1}>
          <Button variant="ghost" size="sm" mr={2} onClick={onClose} isDisabled={submitting}>
            Cancel
          </Button>
          <Button
            size="sm"
            colorScheme="teal"
            isDisabled={!scheduledDate || !scheduledTime || !reason.trim()}
            isLoading={submitting}
            onClick={handleConfirm}
          >
            Confirm Reschedule
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}

export function AdminArchiveBookingModal({ isOpen, onClose, booking, onSuccess }) {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const [reason, setReason] = useState("Archived after closure");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) setReason("Archived after closure");
  }, [isOpen]);

  const bookingId = booking?._id || booking?.bookingId || booking?.id || "";

  const handleConfirm = async () => {
    if (!bookingId) return;
    try {
      setSubmitting(true);
      const { error } = await adminArchiveBooking(bookingId, {
        reason: reason.trim() || "Archived by admin",
      });
      if (error) throw new Error(error);
      toast({
        title: "Booking Archived",
        description:
          "Hidden from active dispatch queues while keeping financial and GST records safe.",
        status: "success",
        duration: 3500,
        isClosable: true,
      });
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      toast.error(err, { title: "Archive Failed" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="sm">
      <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
      <ModalContent borderRadius="16px" bg={isDark ? "gray.850" : "white"}>
        <ModalHeader fontSize="md" fontWeight="800">
          Archive Booking (#{String(bookingId).slice(-6).toUpperCase()})
        </ModalHeader>
        <ModalCloseButton />
        <ModalBody pb={4}>
          <Alert status="info" borderRadius="10px" mb={3} fontSize="xs">
            <AlertIcon />
            <Text>
              Archiving hides this finished booking from active dispatch queues while
              preserving GST snapshots, payout ledgers, and audit history.
            </Text>
          </Alert>
          <FormControl>
            <FormLabel fontSize="xs" fontWeight="700">
              Archive Note (Optional)
            </FormLabel>
            <Input
              size="sm"
              borderRadius="8px"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </FormControl>
        </ModalBody>
        <ModalFooter pt={1}>
          <Button variant="ghost" size="sm" mr={2} onClick={onClose} isDisabled={submitting}>
            Cancel
          </Button>
          <Button
            size="sm"
            colorScheme="purple"
            isLoading={submitting}
            onClick={handleConfirm}
          >
            Archive Booking
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
