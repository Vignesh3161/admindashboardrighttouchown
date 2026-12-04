// src/components/Scheduling/EmergencyReassignModal.js
import React, { useState, useEffect, useCallback, useMemo } from "react";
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
  Flex,
  HStack,
  VStack,
  Text,
  Badge,
  Icon,
  Avatar,
  Textarea,
  Radio,
  RadioGroup,
  Skeleton,
  Alert,
  AlertIcon,
  Collapse,
  SimpleGrid,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  IconButton,
  useColorMode,
} from "@chakra-ui/react";
import {
  FaUserTimes,
  FaExclamationTriangle,
  FaRoute,
  FaPhoneAlt,
  FaCalendarAlt,
  FaMapMarkerAlt,
  FaChevronDown,
  FaChevronUp,
  FaRedo,
  FaSearch,
  FaTimes,
} from "react-icons/fa";
import { useAppToast } from "components/feedback";
import {
  getEligibleTechnicians,
  reassignBooking,
  releaseBookingTechnician,
} from "api/scheduling";
import {
  formatFriendlyAddress,
  formatFriendlyDateTime,
  getBookingSlaStatus,
  getBookingTechnicianInfo,
  getBookingTypeMeta,
  normalizeEligibleTechniciansResponse,
  isTechnicianWithinRadius,
} from "./schedulingFormatters";

const REASON_COLOR_SCHEMES = {
  SLOT_CONFLICT: "red",
  ACTIVE_JOB_IN_PROGRESS: "blue",
  TECHNICIAN_OUTSIDE_RADIUS: "orange",
  RADIUS_EXCEEDED: "orange",
  ZONE_PERMISSION_DENIED: "purple",
  DISTRICT_PERMISSION_DENIED: "purple",
  SERVICE_SKILL_MISSING: "gray",
  TECHNICIAN_NOT_VERIFIED: "yellow",
  GPS_STALE: "orange",
  NO_FRESH_GPS: "orange",
  GPS_REQUIRED: "orange",
  MISSING_LOCATION: "gray",
};

const REASON_LABELS = {
  NO_FRESH_GPS: "No recent GPS",
  GPS_REQUIRED: "GPS required",
  GPS_STALE: "GPS stale",
};

const formatRelativeIstTime = (dateVal) => {
  if (!dateVal) return null;
  const dt = new Date(dateVal);
  if (Number.isNaN(dt.getTime())) return null;
  const diffSec = Math.max(0, Math.floor((Date.now() - dt.getTime()) / 1000));
  let relative;
  if (diffSec < 60) relative = `${diffSec}s ago`;
  else if (diffSec < 3600) relative = `${Math.floor(diffSec / 60)}m ago`;
  else if (diffSec < 86400) relative = `${Math.floor(diffSec / 3600)}h ago`;
  else relative = `${Math.floor(diffSec / 86400)}d ago`;

  const ist = dt.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${relative} (${ist} IST)`;
};

const getReasonColorScheme = (reason) => {
  const key = String(reason || "").toUpperCase();
  if (REASON_COLOR_SCHEMES[key]) return REASON_COLOR_SCHEMES[key];
  if (key.includes("SLOT") || key.includes("CONFLICT")) return "red";
  if (key.includes("RADIUS") || key.includes("RANGE")) return "orange";
  if (key.includes("GPS")) return "orange";
  if (key.includes("PERMISSION") || key.includes("ZONE")) return "purple";
  if (key.includes("ACTIVE") || key.includes("BUSY")) return "blue";
  return "gray";
};

const formatReason = (reason) => {
  const key = String(reason || "").toUpperCase();
  if (REASON_LABELS[key]) return REASON_LABELS[key];
  return String(reason || "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) => character.toUpperCase());
};

export default function EmergencyReassignModal({
  isOpen,
  onClose,
  booking,
  onReassignSuccess,
}) {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const [loadingCandidates, setLoadingCandidates] = useState(true);
  const [candidates, setCandidates] = useState([]);
  const [ineligibleCandidates, setIneligibleCandidates] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showUnavailable, setShowUnavailable] = useState(false);
  const [selectedTechId, setSelectedTechId] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const bookingId = booking?._id || booking?.id || "";
  const currentTechInfo = getBookingTechnicianInfo(booking);
  const rawCurrentTech =
    booking?.technicianId ||
    booking?.assignedTechnician ||
    booking?.technician ||
    null;
  const currentTechId = String(
    currentTechInfo?.id ||
      (typeof rawCurrentTech === "string" ? rawCurrentTech : "") ||
      rawCurrentTech?._id ||
      rawCurrentTech?.technicianId ||
      rawCurrentTech?.id ||
      ""
  );

  const fetchCandidates = useCallback(async () => {
    if (!bookingId) {
      setCandidates([]);
      setIneligibleCandidates([]);
      setError("Booking details are unavailable. Close and reopen this dialog.");
      setLoadingCandidates(false);
      return;
    }

    try {
      setLoadingCandidates(true);
      setError("");
      const { data, error: requestError } = await getEligibleTechnicians(
        bookingId
      );

      if (requestError) {
        setCandidates([]);
        setIneligibleCandidates([]);
        setError(requestError);
        return;
      }

      const { eligible, ineligible } = normalizeEligibleTechniciansResponse(
        data,
        currentTechId,
        { radiusOnly: false }
      );

      const radiusEligible = (eligible || []).filter(isTechnicianWithinRadius);
      const radiusIneligible = ineligible || [];

      setCandidates(radiusEligible);
      setIneligibleCandidates(radiusIneligible);
      if (radiusEligible.length === 0 && radiusIneligible.length > 0) {
        setShowUnavailable(true);
      }
      setSelectedTechId((previousId) => {
        if (
          previousId &&
          radiusEligible.some((tech) => tech.technicianId === previousId)
        ) {
          return previousId;
        }
        return radiusEligible[0]?.technicianId || "";
      });
    } catch (err) {
      console.error("fetchCandidates error:", err);
      setCandidates([]);
      setIneligibleCandidates([]);
      setError(err?.message || "Failed to load replacement technicians.");
    } finally {
      setLoadingCandidates(false);
    }
  }, [bookingId, currentTechId]);

  useEffect(() => {
    if (isOpen && bookingId) {
      setSelectedTechId("");
      setReason("");
      setSearchQuery("");
      setShowUnavailable(false);
      fetchCandidates();
    } else {
      setCandidates([]);
      setIneligibleCandidates([]);
      setSelectedTechId("");
      setReason("");
      setSearchQuery("");
      setShowUnavailable(false);
      setError("");
      setLoadingCandidates(false);
    }
  }, [isOpen, bookingId, fetchCandidates]);

  // Filter candidates by live search query (name or phone)
  const filteredCandidates = useMemo(() => {
    if (!searchQuery.trim()) return candidates;
    const q = searchQuery.trim().toLowerCase();
    return candidates.filter((tech) => {
      const name = String(tech.name || "").toLowerCase();
      const phone = String(tech.mobile || tech.phone || "").toLowerCase();
      return name.includes(q) || phone.includes(q);
    });
  }, [candidates, searchQuery]);

  const filteredIneligible = useMemo(() => {
    if (!searchQuery.trim()) return ineligibleCandidates;
    const q = searchQuery.trim().toLowerCase();
    return ineligibleCandidates.filter((tech) => {
      const name = String(tech.name || "").toLowerCase();
      const phone = String(tech.mobile || tech.phone || "").toLowerCase();
      return name.includes(q) || phone.includes(q);
    });
  }, [ineligibleCandidates, searchQuery]);

  // Auto-expand unavailable candidates section when user is searching and matches exist
  useEffect(() => {
    if (searchQuery.trim() && filteredIneligible.length > 0) {
      setShowUnavailable(true);
    }
  }, [searchQuery, filteredIneligible.length]);

  const handleExecuteSwap = async () => {
    if (!bookingId) return;
    if (!selectedTechId) {
      return toast({
        title: "Selection Required",
        description: "Please select a replacement technician.",
        status: "warning",
      });
    }
    if (!reason.trim()) {
      return toast({
        title: "Reason Required",
        description: "Please provide the reason for this emergency reassignment.",
        status: "warning",
      });
    }

    try {
      setSubmitting(true);
      const { error: swapError } = await reassignBooking(bookingId, {
        toTechnicianId: selectedTechId,
        reason: reason.trim(),
      });
      if (swapError) throw new Error(swapError);

      toast({
        title: "Technician Reassigned",
        description: "Replacement technician assigned and previous assignment released.",
        status: "success",
        duration: 3500,
        isClosable: true,
      });

      if (onReassignSuccess) onReassignSuccess();
      onClose();
    } catch (err) {
      console.error("handleExecuteSwap error:", err);
      toast.error(err, {
        title: "Reassignment Failed",
        description: err?.message || "Could not reassign this booking.",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReleaseOnly = async () => {
    if (!bookingId) return;
    try {
      setSubmitting(true);
      const { error: relErr } = await releaseBookingTechnician(bookingId, {
        reason: reason.trim() || "Technician unresponsive — released by admin",
      });
      if (relErr) throw new Error(relErr);

      toast({
        title: isInstantBooking ? "Released & Re-broadcasted" : "Technician Released to Pool",
        description: isInstantBooking
          ? "Booking reopened and broadcasted to nearby technicians."
          : "Booking returned to Scheduled Pool for technician claim.",
        status: "success",
        duration: 3500,
        isClosable: true,
      });

      if (onReassignSuccess) onReassignSuccess();
      onClose();
    } catch (err) {
      toast.error(err, {
        title: "Release Failed",
        description: err?.message || "Could not release current technician.",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const bookingTypeMeta = getBookingTypeMeta(booking);
  const isInstantBooking = bookingTypeMeta.key === "instant";
  const slaStatus = getBookingSlaStatus(booking);
  const currentTechName = currentTechInfo?.name || "Current Technician";
  const currentTechPhone = currentTechInfo?.phone || "";

  const slotLabel = booking?.slotLabel || "Appointment Slot";
  const scheduledDate = booking?.scheduledAt
    ? formatFriendlyDateTime(booking.scheduledAt)
    : "";
  const serviceName =
    booking?.serviceId?.serviceName ||
    booking?.serviceName ||
    booking?.serviceSnapshot?.serviceName ||
    "Scheduled service";
  const serviceAddress = formatFriendlyAddress(
    booking?.address || booking?.addressSnapshot
  );

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="xl" scrollBehavior="inside">
      <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
      <ModalContent
        borderRadius="16px"
        bg={isDark ? "gray.850" : "white"}
        border="1px solid"
        borderColor={isDark ? "gray.700" : "gray.200"}
      >
        <ModalHeader pb={2}>
          <HStack spacing={2} mb={1}>
            <Badge colorScheme="red" borderRadius="md" px={2} py={0.5} fontSize="xs">
              Emergency Swap
            </Badge>
            <Badge colorScheme="teal" borderRadius="md" px={2} py={0.5} fontSize="xs">
              {slotLabel}
            </Badge>
          </HStack>
          <Text fontSize="md" fontWeight="800" color={isDark ? "white" : "gray.800"}>
            Reassign Scheduled Technician
          </Text>
        </ModalHeader>
        <ModalCloseButton top={4} right={4} />

        <ModalBody pt={1} pb={4}>
          <Box
            p={3}
            mb={4}
            borderRadius="10px"
            bg={isDark ? "red.900" : "red.50"}
            border="1px solid"
            borderColor={isDark ? "red.700" : "red.200"}
          >
            <Flex justify="space-between" align="center">
              <HStack spacing={2.5}>
                <Icon as={FaUserTimes} color="red.500" boxSize={4} />
                <Box>
                  <Text fontSize="xs" fontWeight="700" color={isDark ? "red.200" : "red.900"}>
                    Current Assigned Technician:
                  </Text>
                  <Text fontSize="sm" fontWeight="800" color={isDark ? "white" : "red.800"}>
                    {currentTechName}
                  </Text>
                  {currentTechPhone && (
                    <Text fontSize="2xs" color={isDark ? "red.200" : "red.600"}>
                      {currentTechPhone}
                    </Text>
                  )}
                </Box>
              </HStack>
              <Badge colorScheme="red" fontSize="2xs">
                To Be Released
              </Badge>
            </Flex>
          </Box>

          <Box
            p={3}
            mb={4}
            borderRadius="10px"
            bg={isDark ? "gray.800" : "gray.50"}
            border="1px solid"
            borderColor={isDark ? "gray.700" : "gray.200"}
          >
            <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={2.5}>
              <HStack align="flex-start" spacing={2}>
                <Icon as={FaCalendarAlt} color="teal.500" mt={0.5} />
                <Box minW={0}>
                  <Text
                    fontSize="2xs"
                    fontWeight="700"
                    color="gray.500"
                    textTransform="uppercase"
                  >
                    Service & Slot
                  </Text>
                  <Text fontSize="xs" fontWeight="700" noOfLines={1}>
                    {serviceName}
                  </Text>
                  <Text fontSize="2xs" color="gray.500">
                    {scheduledDate || slotLabel}
                  </Text>
                </Box>
              </HStack>
              <HStack align="flex-start" spacing={2}>
                <Icon as={FaMapMarkerAlt} color="orange.500" mt={0.5} />
                <Box minW={0}>
                  <Text
                    fontSize="2xs"
                    fontWeight="700"
                    color="gray.500"
                    textTransform="uppercase"
                  >
                    Surrounding Area
                  </Text>
                  <Text fontSize="2xs" color="gray.500" noOfLines={2}>
                    {serviceAddress}
                  </Text>
                </Box>
              </HStack>
            </SimpleGrid>
          </Box>

          {error && (
            <Alert status="error" borderRadius="8px" mb={3} fontSize="xs">
              <AlertIcon />
              <Box flex="1">{error}</Box>
              <Button
                size="xs"
                variant="ghost"
                leftIcon={<FaRedo />}
                onClick={fetchCandidates}
              >
                Retry
              </Button>
            </Alert>
          )}

          {/* 1. Interactive Search Bar */}
          {!loadingCandidates && (candidates.length > 0 || ineligibleCandidates.length > 0 || searchQuery) && (
            <Box mb={3}>
              <InputGroup size="sm">
                <InputLeftElement pointerEvents="none">
                  <Icon as={FaSearch} color="gray.400" boxSize={3.5} />
                </InputLeftElement>
                <Input
                  placeholder="Search technician by name or phone number..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  borderRadius="8px"
                  bg={isDark ? "gray.800" : "white"}
                  fontSize="xs"
                />
                {searchQuery && (
                  <InputRightElement>
                    <IconButton
                      size="xs"
                      icon={<FaTimes size={10} />}
                      variant="ghost"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search"
                    />
                  </InputRightElement>
                )}
              </InputGroup>
            </Box>
          )}

          {/* 2. Candidate List Header (when candidates exist) */}
          {!loadingCandidates && candidates.length > 0 && (
            <Flex justify="space-between" align="center" mb={2} gap={2}>
              <Text fontSize="xs" fontWeight="700" color={isDark ? "gray.300" : "gray.700"}>
                Select Replacement Technician:
              </Text>
              <Badge colorScheme="teal" variant="subtle" fontSize="2xs" borderRadius="full" px={2}>
                {searchQuery.trim()
                  ? `${filteredCandidates.length} of ${candidates.length} within radius`
                  : `${candidates.length} available within radius`}
              </Badge>
            </Flex>
          )}

          {loadingCandidates ? (
            <VStack spacing={2} align="stretch" mb={4}>
              <Skeleton h="52px" borderRadius="8px" />
              <Skeleton h="52px" borderRadius="8px" />
              <Skeleton h="52px" borderRadius="8px" />
            </VStack>
          ) : candidates.length === 0 ? (
            <Box
              p={4}
              mb={4}
              textAlign="center"
              borderRadius="10px"
              border="1px dashed"
              borderColor="gray.300"
            >
              <Icon as={FaExclamationTriangle} color="orange.400" mb={1} />
              <Text fontSize="xs" fontWeight="700">
                {ineligibleCandidates.length > 0
                  ? "No Available Replacements Right Now"
                  : "No Technicians Found Within Radius"}
              </Text>
              <Text fontSize="2xs" color="gray.500">
                {ineligibleCandidates.length > 0
                  ? "Technicians within service radius are listed below with reasons they cannot take this slot."
                  : "No technicians within serviceable radius were found for this booking."}
              </Text>
              <Button
                mt={2}
                size="xs"
                variant="outline"
                leftIcon={<FaRedo />}
                onClick={fetchCandidates}
              >
                Refresh
              </Button>
            </Box>
          ) : filteredCandidates.length === 0 ? (
            <Box
              p={4}
              mb={4}
              textAlign="center"
              borderRadius="8px"
              bg={isDark ? "gray.800" : "gray.50"}
              border="1px dashed"
              borderColor="gray.300"
            >
              <Text fontSize="xs" color="gray.500">
                No available technicians match "{searchQuery}".
              </Text>
              <Button
                size="2xs"
                mt={1.5}
                variant="link"
                colorScheme="teal"
                onClick={() => setSearchQuery("")}
              >
                Clear search filter
              </Button>
            </Box>
          ) : (
            <RadioGroup value={selectedTechId} onChange={setSelectedTechId} mb={4}>
              <VStack spacing={2} align="stretch" maxH="220px" overflowY="auto">
                {filteredCandidates.map((tech) => {
                  const techId = tech.technicianId;
                  const isSelected = selectedTechId === techId;

                  return (
                    <Flex
                      key={techId}
                      p={2.5}
                      borderRadius="8px"
                      border="1px solid"
                      borderColor={isSelected ? "teal.400" : isDark ? "gray.700" : "gray.200"}
                      bg={isSelected ? (isDark ? "teal.900" : "teal.50") : isDark ? "gray.800" : "white"}
                      align="center"
                      justify="space-between"
                      gap={2}
                      cursor="pointer"
                      onClick={() => setSelectedTechId(techId)}
                    >
                      <HStack spacing={3} minW={0}>
                        <Radio value={techId} colorScheme="teal" />
                        <Avatar size="xs" name={tech.name || "Tech"} />
                        <Box minW={0}>
                          <Text fontSize="xs" fontWeight="700" noOfLines={1}>
                            {tech.name || "Technician"}
                          </Text>
                          <HStack
                            spacing={2}
                            fontSize="2xs"
                            color="gray.500"
                            flexWrap="wrap"
                          >
                            {tech.mobile && (
                              <HStack spacing={1}>
                                <Icon as={FaPhoneAlt} boxSize={2.5} />
                                <Text>{tech.mobile}</Text>
                              </HStack>
                            )}
                            {typeof tech.distanceKm === "number" && (
                              <HStack spacing={1} color="teal.600" fontWeight="600">
                                <Icon as={FaRoute} boxSize={2.5} />
                                <Text>{tech.distanceKm.toFixed(1)} km away</Text>
                              </HStack>
                            )}
                            {typeof tech.activeJobsCount === "number" &&
                              tech.activeJobsCount > 0 && (
                                <Text>{tech.activeJobsCount} scheduled</Text>
                              )}
                          </HStack>
                        </Box>
                      </HStack>
                      <Badge colorScheme="green" fontSize="2xs" flexShrink={0}>
                        Available
                      </Badge>
                    </Flex>
                  );
                })}
              </VStack>
            </RadioGroup>
          )}

          {!loadingCandidates && filteredIneligible.length > 0 && (
            <Box mb={4}>
              <Button
                size="xs"
                variant="ghost"
                colorScheme="orange"
                px={1}
                rightIcon={
                  <Icon as={showUnavailable ? FaChevronUp : FaChevronDown} />
                }
                onClick={() => setShowUnavailable((value) => !value)}
              >
                Within radius but unavailable ({filteredIneligible.length})
              </Button>
              <Collapse in={showUnavailable} animateOpacity>
                <VStack spacing={2} align="stretch" mt={2} maxH="200px" overflowY="auto">
                  {filteredIneligible.map((tech) => {
                    const techId = tech.technicianId;
                    const reasons = Array.isArray(tech.reasons)
                      ? tech.reasons
                      : [];

                    return (
                      <Box
                        key={techId}
                        p={2.5}
                        borderRadius="8px"
                        border="1px solid"
                        borderColor={isDark ? "gray.700" : "gray.200"}
                        bg={isDark ? "gray.800" : "gray.50"}
                      >
                        <Flex justify="space-between" align="center" gap={2}>
                          <HStack spacing={2.5} minW={0}>
                            <Avatar size="xs" name={tech.name || "Tech"} />
                            <Box minW={0}>
                              <Text fontSize="xs" fontWeight="700" noOfLines={1}>
                                {tech.name || "Technician"}
                              </Text>
                              <HStack
                                spacing={2}
                                fontSize="2xs"
                                color="gray.500"
                                flexWrap="wrap"
                              >
                                {tech.mobile && <Text>{tech.mobile}</Text>}
                                {typeof tech.distanceKm === "number" && (
                                  <Text>{tech.distanceKm.toFixed(1)} km away</Text>
                                )}
                                {formatRelativeIstTime(
                                  tech.locationUpdatedAt ||
                                    tech.diagnostic?.technician?.locationUpdatedAt
                                ) && (
                                  <Text>
                                    GPS:{" "}
                                    {formatRelativeIstTime(
                                      tech.locationUpdatedAt ||
                                        tech.diagnostic?.technician?.locationUpdatedAt
                                    )}
                                  </Text>
                                )}
                              </HStack>
                            </Box>
                          </HStack>
                          <Badge colorScheme="orange" fontSize="2xs" flexShrink={0}>
                            Unavailable
                          </Badge>
                        </Flex>
                        {reasons.length > 0 && (
                          <HStack spacing={1} flexWrap="wrap" mt={1.5} pl={8}>
                            {reasons.map((reason) => (
                              <Badge
                                key={reason}
                                colorScheme={getReasonColorScheme(reason)}
                                fontSize="2xs"
                                borderRadius="sm"
                                px={1.5}
                              >
                                {formatReason(reason)}
                              </Badge>
                            ))}
                          </HStack>
                        )}
                      </Box>
                    );
                  })}
                </VStack>
              </Collapse>
            </Box>
          )}

          {/* Reassignment Reason */}
          <Box mb={3}>
            <Flex justify="space-between" align="center" mb={1.5} wrap="wrap" gap={1.5}>
              <Text fontSize="xs" fontWeight="700" color={isDark ? "gray.300" : "gray.700"}>
                Reason (Required):
              </Text>
              <HStack spacing={1} flexWrap="wrap">
                {["No action after accept", "Service overtime", "Tech unavailable"].map((preset) => (
                  <Button
                    key={preset}
                    size="2xs"
                    variant={reason === preset ? "solid" : "outline"}
                    colorScheme="teal"
                    borderRadius="full"
                    px={2}
                    onClick={() => setReason(preset)}
                  >
                    {preset}
                  </Button>
                ))}
              </HStack>
            </Flex>
            {slaStatus && (
              <Alert status="warning" borderRadius="10px" fontSize="xs" mb={2} py={2}>
                <AlertIcon />
                <Text fontWeight="600">{slaStatus.detail}</Text>
              </Alert>
            )}
            <Textarea
              placeholder="e.g. Technician unresponsive after accepting..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              size="sm"
              borderRadius="8px"
              rows={2}
              bg={isDark ? "gray.800" : "white"}
            />
          </Box>

          {selectedTechId && (
            <Alert status="info" borderRadius="10px" fontSize="xs" mb={1}>
              <AlertIcon />
              <Text>
                Current technician will be unassigned cleanly.{" "}
                <strong>
                  {candidates.find((c) => c.technicianId === selectedTechId)?.name || "Selected technician"}
                </strong>{" "}
                receives the job immediately.
              </Text>
            </Alert>
          )}
        </ModalBody>

        <ModalFooter pt={2} flexWrap="wrap" gap={2}>
          {currentTechId && (
            <Button
              size="sm"
              variant="outline"
              colorScheme="orange"
              borderRadius="8px"
              mr="auto"
              onClick={handleReleaseOnly}
              isLoading={submitting}
            >
              {isInstantBooking ? "Release & Re-broadcast" : "Release to Pool"}
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onClose} isDisabled={submitting}>
            Cancel
          </Button>
          <Button
            size="sm"
            colorScheme="red"
            borderRadius="8px"
            onClick={handleExecuteSwap}
            isLoading={submitting}
            isDisabled={!selectedTechId || !reason.trim() || candidates.length === 0}
          >
            Confirm Reassign
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
