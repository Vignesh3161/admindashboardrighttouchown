// src/components/Scheduling/EligibleTechniciansDiscoveryModal.js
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
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Skeleton,
  SimpleGrid,
  Alert,
  AlertIcon,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  IconButton,
  useColorMode,
} from "@chakra-ui/react";
import {
  FaCheckCircle,
  FaTimesCircle,
  FaRoute,
  FaPhoneAlt,
  FaCalendarAlt,
  FaMapMarkerAlt,
  FaExclamationTriangle,
  FaUserClock,
  FaSearch,
  FaTimes,
} from "react-icons/fa";
import { useAppToast } from "components/feedback";
import {
  getEligibleTechnicians,
  assignScheduledPoolJob,
  assignInstantBooking,
  reassignBooking,
} from "api/scheduling";
import {
  formatFriendlyDateTime,
  formatFriendlyRelativeTime,
  formatFriendlyAddress,
  formatEligibilityReason,
  normalizeEligibleTechniciansResponse,
  isTechnicianWithinRadius,
  getBookingTechnicianInfo,
} from "./schedulingFormatters";

const REASON_COLORS = {
  SLOT_CONFLICT: "red",
  TECHNICIAN_NOT_VERIFIED: "orange",
  ACTIVE_JOB_IN_PROGRESS: "purple",
  OUT_OF_RANGE: "gray",
  TECHNICIAN_OFFLINE: "yellow",
};

export default function EligibleTechniciansDiscoveryModal({
  isOpen,
  onClose,
  booking,
  onAssignSuccess,
}) {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const [loading, setLoading] = useState(true);
  const [assigningId, setAssigningId] = useState(null);
  const [discoveryData, setDiscoveryData] = useState({ eligible: [], ineligible: [] });
  const [searchQuery, setSearchQuery] = useState("");
  const [assignReason, setAssignReason] = useState("");
  const [error, setError] = useState("");

  const bookingId = booking?._id || booking?.id || "";
  const isInstant = String(booking?.bookingType || "").toLowerCase() === "instant";

  const fetchCandidates = useCallback(async () => {
    if (!bookingId) {
      setDiscoveryData({ eligible: [], ineligible: [] });
      setError("Booking details are unavailable. Close and reopen this dialog.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");
      const { data, error: requestError } = await getEligibleTechnicians(
        bookingId
      );

      if (requestError) {
        setDiscoveryData({ eligible: [], ineligible: [] });
        setError(requestError);
        return;
      }

      const normalized = normalizeEligibleTechniciansResponse(data, "", {
        radiusOnly: false,
      });
      setDiscoveryData({
        eligible: (normalized.eligible || []).filter(isTechnicianWithinRadius),
        ineligible: normalized.ineligible || [],
      });
    } catch (err) {
      console.error("fetchCandidates error:", err);
      setDiscoveryData({ eligible: [], ineligible: [] });
      setError(err?.message || "Failed to discover candidate technicians.");
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (isOpen && bookingId) {
      setSearchQuery("");
      setAssignReason("");
      fetchCandidates();
    } else {
      setDiscoveryData({ eligible: [], ineligible: [] });
      setSearchQuery("");
      setAssignReason("");
      setError("");
      setAssigningId(null);
    }
  }, [isOpen, bookingId, fetchCandidates]);

  // Live search filter across candidate lists
  const filteredEligible = useMemo(() => {
    const list = discoveryData.eligible || [];
    if (!searchQuery.trim()) return list;
    const q = searchQuery.trim().toLowerCase();
    return list.filter((tech) => {
      const name = String(tech.name || "").toLowerCase();
      const phone = String(tech.mobile || tech.phone || "").toLowerCase();
      return name.includes(q) || phone.includes(q);
    });
  }, [discoveryData.eligible, searchQuery]);

  const filteredIneligible = useMemo(() => {
    const list = discoveryData.ineligible || [];
    if (!searchQuery.trim()) return list;
    const q = searchQuery.trim().toLowerCase();
    return list.filter((tech) => {
      const name = String(tech.name || "").toLowerCase();
      const phone = String(tech.mobile || tech.phone || "").toLowerCase();
      return name.includes(q) || phone.includes(q);
    });
  }, [discoveryData.ineligible, searchQuery]);

  const bookingStatus = String(booking?.status || "").toLowerCase();
  const isCompleted = bookingStatus === "completed";
  const isCancelledOrExpired = ["cancelled", "canceled", "expired"].includes(bookingStatus);
  const isRefunded = String(booking?.paymentStatus || "").toLowerCase() === "refunded";
  const isClosed = isCompleted || isCancelledOrExpired;
  // Cancelled/expired bookings can be reactivated by assigning a technician,
  // unless they were already refunded. Completed bookings stay closed.
  const isBlockedClosed = isCompleted || (isCancelledOrExpired && isRefunded);

  const techInfo = getBookingTechnicianInfo(booking);
  const isAlreadyAssigned = Boolean(
    techInfo?.isCurrent ||
      (booking?.technicianId && !isBlockedClosed && !["pending", "broadcasted", "open"].includes(bookingStatus))
  );

  const handleAssign = async (tech) => {
    const techId = tech.technicianId || tech._id || tech.id;
    if (!bookingId || !techId) return;

    if (isBlockedClosed) {
      toast({
        title: "Assignment Not Allowed",
        description: isRefunded
          ? "This booking has already been refunded."
          : "Completed bookings cannot accept new technician assignments.",
        status: "warning",
        duration: 4000,
        isClosable: true,
      });
      return;
    }

    try {
      setAssigningId(techId);

      if (isAlreadyAssigned || isCancelledOrExpired) {
        const { error: reassignError } = await reassignBooking(
          bookingId,
          {
            toTechnicianId: techId,
            reason:
              assignReason.trim() ||
              (isCancelledOrExpired
                ? "Reactivated and assigned by admin"
                : "Reassigned by admin via technician discovery"),
          }
        );
        if (reassignError) throw new Error(reassignError);

        toast({
          title: isCancelledOrExpired ? "Booking Assigned" : "Technician Reassigned",
          description: `${tech.name || "Technician"} is now assigned to this booking.`,
          status: "success",
          duration: 3500,
          isClosable: true,
        });
      } else if (isInstant) {
        const { error: assignError } = await assignInstantBooking(bookingId, {
          technicianProfileId: techId,
          reason:
            assignReason.trim() ||
            "Manually assigned by admin (verified online + live GPS)",
        });
        if (assignError) throw new Error(assignError);

        toast({
          title: "Technician Assigned (Instant)",
          description: `${tech.name || "Technician"} is now assigned and must start travel within 30 minutes.`,
          status: "success",
          duration: 3500,
          isClosable: true,
        });
      } else {
        const { error: assignError } = await assignScheduledPoolJob(bookingId, {
          technicianProfileId: techId,
          reason:
            assignReason.trim() ||
            "Manually assigned by admin from Scheduled Job Pool",
        });
        if (assignError) throw new Error(assignError);

        toast({
          title: "Technician Assigned",
          description: `${tech.name || "Technician"} is now confirmed for this time slot.`,
          status: "success",
          duration: 3500,
          isClosable: true,
        });
      }

      if (onAssignSuccess) onAssignSuccess(tech);
      onClose();
    } catch (err) {
      console.error("handleAssign error:", err);
      toast.error(err, {
        title: isAlreadyAssigned ? "Reassignment Failed" : "Assignment Failed",
        description: err?.message || "Could not assign technician to this booking.",
        duration: 4000,
        isClosable: true,
      });
    } finally {
      setAssigningId(null);
    }
  };

  const serviceName =
    booking?.serviceId?.serviceName ||
    booking?.serviceName ||
    booking?.serviceSnapshot?.serviceName ||
    "Scheduled Service";

  const customerName =
    booking?.customerId?.fname || booking?.customerId?.name
      ? `${booking?.customerId?.fname || ""} ${booking?.customerId?.lname || ""}`.trim()
      : booking?.customerName || "Customer";

  const customerPhone =
    booking?.customerId?.mobileNumber ||
    booking?.customerId?.mobile ||
    booking?.customerPhone ||
    "No phone";

  const slotLabel = booking?.slotLabel || "Appointment Slot";
  const scheduledDate = booking?.scheduledAt
    ? formatFriendlyDateTime(booking.scheduledAt)
    : "";

  const address = formatFriendlyAddress(booking?.address || booking?.addressSnapshot);

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="3xl" scrollBehavior="inside">
      <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
      <ModalContent
        borderRadius="16px"
        bg={isDark ? "gray.850" : "white"}
        border="1px solid"
        borderColor={isDark ? "gray.700" : "gray.200"}
        shadow="2xl"
      >
        <ModalHeader pb={2}>
          <Flex justify="space-between" align="flex-start" pr={6}>
            <Box>
              <HStack spacing={2} mb={1}>
                <Badge colorScheme={isInstant ? "orange" : "purple"} borderRadius="md" px={2} py={0.5} fontSize="xs" fontWeight="700">
                  {isInstant ? "Instant Dispatch (Live GPS Required)" : "Scheduled Pool Dispatch"}
                </Badge>
                <Badge colorScheme="teal" borderRadius="md" px={2} py={0.5} fontSize="xs">
                  {isInstant ? "ASAP" : slotLabel}
                </Badge>
                {isClosed && (
                  <Badge
                    colorScheme={bookingStatus === "completed" ? "purple" : "red"}
                    borderRadius="md"
                    px={2}
                    py={0.5}
                    fontSize="xs"
                    textTransform="uppercase"
                  >
                    {bookingStatus}
                  </Badge>
                )}
                {isAlreadyAssigned && (
                  <Badge colorScheme="orange" borderRadius="md" px={2} py={0.5} fontSize="xs">
                    Reassign Mode
                  </Badge>
                )}
              </HStack>
              <Text fontSize="lg" fontWeight="800" color={isDark ? "white" : "gray.800"}>
                {serviceName}
              </Text>
            </Box>
          </Flex>
        </ModalHeader>
        <ModalCloseButton top={4} right={4} />

        <ModalBody pt={1} pb={4}>
          {/* Booking Context Banner */}
          <Box
            p={3}
            mb={4}
            borderRadius="10px"
            bg={isDark ? "gray.800" : "gray.50"}
            border="1px solid"
            borderColor={isDark ? "gray.700" : "gray.200"}
          >
            <SimpleGrid columns={{ base: 1, md: 2 }} spacing={3} fontSize="xs">
              <HStack align="flex-start" spacing={2}>
                <Icon as={FaCalendarAlt} color="purple.500" mt={0.5} />
                <Box>
                  <Text fontWeight="700" color={isDark ? "gray.300" : "gray.700"}>
                    {slotLabel}
                  </Text>
                  <Text color="gray.500">{scheduledDate}</Text>
                </Box>
              </HStack>
              <HStack align="flex-start" spacing={2}>
                <Icon as={FaMapMarkerAlt} color="teal.500" mt={0.5} />
                <Box>
                  <Text fontWeight="700" color={isDark ? "gray.300" : "gray.700"}>
                    {customerName} • {customerPhone}
                  </Text>
                  <Text color="gray.500" noOfLines={1} title={address}>
                    {address || "Address unavailable"}
                  </Text>
                </Box>
              </HStack>
            </SimpleGrid>
          </Box>

          {isBlockedClosed && (
            <Alert status="warning" borderRadius="10px" mb={3} fontSize="xs">
              <AlertIcon />
              <Box>
                <Text fontWeight="700" textTransform="capitalize">
                  Booking is {bookingStatus}
                </Text>
                <Text fontSize="2xs">
                  This booking has been closed ({bookingStatus}) and cannot accept new technician assignments.
                </Text>
              </Box>
            </Alert>
          )}

          {isAlreadyAssigned && !isBlockedClosed && (
            <Alert status="info" borderRadius="10px" mb={3} fontSize="xs">
              <AlertIcon />
              <Box>
                <Text fontWeight="700">Currently Assigned: {techInfo?.name || "Assigned Technician"}</Text>
                <Text fontSize="2xs">
                  Assigning a technician here will execute an emergency reassignment and release the current technician.
                </Text>
              </Box>
            </Alert>
          )}

          {error && (
            <Alert status="error" borderRadius="8px" mb={4} fontSize="xs">
              <AlertIcon />
              {error}
            </Alert>
          )}

          {/* Interactive Search Bar */}
          {!loading &&
            ((discoveryData.eligible?.length > 0 ||
              discoveryData.ineligible?.length > 0) ||
              searchQuery) && (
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

          {isInstant && !isBlockedClosed && (
            <Alert status="warning" borderRadius="10px" mb={3} fontSize="xs">
              <AlertIcon />
              <Text>
                <strong>Live GPS &amp; Online check enforced:</strong> For instant bookings, only technicians who are online with a fresh GPS ping and no active job can be assigned.
              </Text>
            </Alert>
          )}

          {!isBlockedClosed && (
            <Box mb={3}>
              <Input
                size="sm"
                placeholder="Optional note for audit trail (e.g., Closest verified tech for urgent slot)..."
                value={assignReason}
                onChange={(e) => setAssignReason(e.target.value)}
                borderRadius="8px"
                bg={isDark ? "gray.800" : "white"}
                fontSize="xs"
              />
            </Box>
          )}

          {/* Discovery Tabs */}
          <Tabs colorScheme="teal" variant="soft-rounded" size="sm">
            <TabList mb={3}>
              <Tab fontWeight="700">
                <HStack spacing={1.5}>
                  <Icon as={FaCheckCircle} color="green.500" />
                  <Text>Eligible Technicians</Text>
                  <Badge colorScheme="green" borderRadius="full" px={2} fontSize="2xs">
                    {loading
                      ? "..."
                      : searchQuery.trim()
                      ? `${filteredEligible.length} of ${discoveryData.eligible?.length || 0}`
                      : discoveryData.eligible?.length || 0}
                  </Badge>
                </HStack>
              </Tab>
              <Tab fontWeight="700">
                <HStack spacing={1.5}>
                  <Icon as={FaTimesCircle} color="red.500" />
                  <Text>Ineligible / Disqualified</Text>
                  <Badge colorScheme="gray" borderRadius="full" px={2} fontSize="2xs">
                    {loading
                      ? "..."
                      : searchQuery.trim()
                      ? `${filteredIneligible.length} of ${discoveryData.ineligible?.length || 0}`
                      : discoveryData.ineligible?.length || 0}
                  </Badge>
                </HStack>
              </Tab>
            </TabList>

            <TabPanels>
              {/* TAB 1: ELIGIBLE TECHNICIANS */}
              <TabPanel p={0}>
                {loading ? (
                  <VStack spacing={3} align="stretch">
                    <Skeleton h="64px" borderRadius="10px" />
                    <Skeleton h="64px" borderRadius="10px" />
                    <Skeleton h="64px" borderRadius="10px" />
                  </VStack>
                ) : discoveryData.eligible?.length === 0 ? (
                  <Box
                    py={8}
                    textAlign="center"
                    borderRadius="12px"
                    border="1px dashed"
                    borderColor={isDark ? "gray.700" : "gray.300"}
                  >
                    <Icon as={FaExclamationTriangle} color="orange.400" boxSize={8} mb={2} />
                    <Text fontWeight="700" fontSize="sm" color={isDark ? "white" : "gray.800"}>
                      No Eligible Technicians Available Within Radius
                    </Text>
                    <Text fontSize="xs" color="gray.500" maxW="400px" mx="auto" mt={1}>
                      No technicians in this district currently meet all verification, radius proximity, and slot availability prerequisites.
                    </Text>
                  </Box>
                ) : filteredEligible.length === 0 ? (
                  <Box
                    py={8}
                    textAlign="center"
                    borderRadius="12px"
                    border="1px dashed"
                    borderColor={isDark ? "gray.700" : "gray.300"}
                  >
                    <Text fontSize="xs" color="gray.500">
                      No eligible technicians match "{searchQuery}".
                    </Text>
                    <Button
                      size="xs"
                      mt={2}
                      variant="link"
                      colorScheme="teal"
                      onClick={() => setSearchQuery("")}
                    >
                      Clear search
                    </Button>
                  </Box>
                ) : (
                  <VStack spacing={2.5} align="stretch">
                    {filteredEligible.map((tech) => {
                      const techId = tech.technicianId || tech._id || tech.id;
                      const isAssigning = assigningId === techId;

                      return (
                        <Flex
                          key={techId}
                          p={3}
                          borderRadius="10px"
                          border="1px solid"
                          borderColor={isDark ? "gray.700" : "gray.200"}
                          bg={isDark ? "gray.800" : "white"}
                          _hover={{ borderColor: "teal.400", shadow: "sm" }}
                          align="center"
                          justify="space-between"
                          gap={3}
                        >
                          <HStack spacing={3} flex="1">
                            <Box position="relative">
                              <Avatar size="sm" name={tech.name || "Technician"} />
                              <Box
                                position="absolute"
                                bottom={0}
                                right={0}
                                w="8px"
                                h="8px"
                                borderRadius="full"
                                bg={tech.isOnline ? "green.400" : "gray.400"}
                                border="1px solid white"
                              />
                            </Box>
                            <Box>
                              <HStack spacing={2}>
                                <Text fontWeight="700" fontSize="sm" color={isDark ? "white" : "gray.800"}>
                                  {tech.name || "Technician"}
                                </Text>
                                <Badge colorScheme="green" fontSize="2xs" px={1.5} borderRadius="sm">
                                  Approved
                                </Badge>
                                {tech.locationUpdatedAt && (
                                  <Text fontSize="2xs" color="gray.500">
                                    GPS: {formatFriendlyRelativeTime(tech.locationUpdatedAt)}
                                  </Text>
                                )}
                              </HStack>
              <HStack spacing={3} mt={0.5} fontSize="xs" color="gray.500" flexWrap="wrap">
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
                {typeof (tech.activeJobsCount ?? tech.committedJobsCount) === "number" && (
                  <HStack spacing={1}>
                    <Icon as={FaUserClock} boxSize={2.5} />
                    <Text>
                      {tech.activeJobsCount ?? tech.committedJobsCount} jobs committed
                    </Text>
                  </HStack>
                )}
                {tech.locationUpdatedAt && (
                  <Text fontSize="2xs" color="gray.500">
                    GPS: {formatFriendlyRelativeTime(tech.locationUpdatedAt)}
                  </Text>
                )}
              </HStack>
                            </Box>
                          </HStack>

                          <Button
                            size="sm"
                            colorScheme={isBlockedClosed ? "gray" : isAlreadyAssigned ? "orange" : "teal"}
                            borderRadius="8px"
                            fontWeight="700"
                            onClick={() => handleAssign(tech)}
                            isLoading={isAssigning}
                            isDisabled={isBlockedClosed}
                            px={4}
                          >
                            {isBlockedClosed ? "Closed" : isAlreadyAssigned ? "Reassign" : "Assign"}
                          </Button>
                        </Flex>
                      );
                    })}
                  </VStack>
                )}
              </TabPanel>

              {/* TAB 2: CANNOT TAKE THIS JOB */}
              <TabPanel p={0}>
                <Text fontSize="xs" color="gray.500" mb={3}>
                  Greyed technicians cannot take this job. Each shows why: too far (12 km), offline, or slot busy.
                </Text>
                {loading ? (
                  <VStack spacing={3} align="stretch">
                    <Skeleton h="64px" borderRadius="10px" />
                    <Skeleton h="64px" borderRadius="10px" />
                  </VStack>
                ) : discoveryData.ineligible?.length === 0 ? (
                  <Box py={8} textAlign="center">
                    <Text fontSize="xs" color="gray.500">
                      Every technician in this area is eligible right now.
                    </Text>
                  </Box>
                ) : filteredIneligible.length === 0 ? (
                  <Box py={8} textAlign="center">
                    <Text fontSize="xs" color="gray.500">
                      No technicians match "{searchQuery}".
                    </Text>
                    <Button
                      size="xs"
                      mt={2}
                      variant="link"
                      colorScheme="teal"
                      onClick={() => setSearchQuery("")}
                    >
                      Clear search
                    </Button>
                  </Box>
                ) : (
                  <VStack spacing={2.5} align="stretch">
                    {filteredIneligible.map((tech, idx) => {
                      const techId = tech.technicianId || tech._id || tech.id || idx;
                      const reasons = Array.isArray(tech.reasons) ? tech.reasons : [];

                      return (
                        <Box
                          key={techId}
                          p={3}
                          borderRadius="10px"
                          border="1px solid"
                          borderColor={isDark ? "gray.700" : "gray.200"}
                          bg={isDark ? "gray.800" : "gray.50"}
                          opacity={0.78}
                        >
                          <Flex justify="space-between" align="flex-start" mb={1.5} gap={2}>
                            <HStack spacing={2.5} flexWrap="wrap">
                              <Avatar size="xs" name={tech.name || "Tech"} />
                              <Text fontWeight="700" fontSize="xs" color={isDark ? "gray.300" : "gray.800"}>
                                {tech.name || "Technician"}
                              </Text>
                              {tech.mobile && (
                                <Text fontSize="2xs" color="gray.500">
                                  ({tech.mobile})
                                </Text>
                              )}
                              {typeof tech.distanceKm === "number" && (
                                <Text fontSize="2xs" color="gray.500">
                                  · {tech.distanceKm.toFixed(1)} km away
                                </Text>
                              )}
                            </HStack>
                            <HStack spacing={1} flexWrap="wrap">
                              {reasons.map((r) => (
                                <Badge
                                  key={r}
                                  colorScheme={REASON_COLORS[r] || "gray"}
                                  fontSize="2xs"
                                  borderRadius="sm"
                                  px={1.5}
                                >
                                  {formatEligibilityReason(r)}
                                </Badge>
                              ))}
                            </HStack>
                          </Flex>
                          {tech.details && (
                            <Text fontSize="2xs" color={isDark ? "gray.400" : "gray.600"} pl={7}>
                              {tech.details}
                            </Text>
                          )}
                        </Box>
                      );
                    })}
                  </VStack>
                )}
              </TabPanel>
            </TabPanels>
          </Tabs>
        </ModalBody>

        <ModalFooter pt={2}>
          <Button variant="ghost" size="sm" mr={3} onClick={onClose}>
            Close
          </Button>
          <Button
            size="sm"
            variant="outline"
            colorScheme="teal"
            onClick={fetchCandidates}
            isLoading={loading}
          >
            Refresh Candidates
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
