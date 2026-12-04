// src/components/Scheduling/ZoneHealthTab.js
// Zone & Supply Health Dashboard for Scheduled Matching — User Friendly & Easy to Read
import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Button,
  Flex,
  Text,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
  Center,
  HStack,
  VStack,
  SimpleGrid,
  Icon,
  Alert,
  AlertIcon,
  useColorMode,
} from "@chakra-ui/react";
import {
  FaMapMarkedAlt,
  FaUsers,
  FaCalendarCheck,
  FaShieldAlt,
  FaCheckCircle,
  FaExclamationTriangle,
} from "react-icons/fa";
import { MdRefresh } from "react-icons/md";
import { useAppToast, ErrorState } from "components/feedback";
import StatusBadge from "components/common/StatusBadge";
import { StatsGridSkeleton, TableSkeleton } from "components/common";
import { getZoneHealthDashboard } from "api/scheduling";
import { normalizeZoneHealthDashboard } from "./schedulingFormatters";

export default function ZoneHealthTab() {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const [healthData, setHealthData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await getZoneHealthDashboard();
      if (error) {
        setLoadError(error);
        toast.error(error, {
          title: "Could not load zone health telemetry",
          duration: 3000,
          isClosable: true,
        });
        return;
      }
      setHealthData(normalizeZoneHealthDashboard(data));
    } catch (err) {
      console.error("loadHealth error:", err);
      setLoadError(err);
      toast.error(err, {
        title: "Could not load zone health telemetry",
        duration: 3000,
        isClosable: true,
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const zonesList = healthData?.zones || healthData?.districts || healthData?.items || [];
  const underSuppliedCount =
    healthData?.underSuppliedCount ??
    zonesList.filter((z) => z.isUnderSupplied || z.supplyStatus === "LOW").length;

  return (
    <Box>
      {/* Top Banner */}
      <Flex justify="space-between" align="center" mb={4} wrap="wrap" gap={3}>
        <Box>
          <HStack spacing={2}>
            <Icon as={FaMapMarkedAlt} color="teal.500" />
            <Text fontSize="sm" fontWeight="800">
              Area Coverage &amp; Technician Supply
            </Text>
          </HStack>
        </Box>

        <Button size="sm" variant="outline" leftIcon={<MdRefresh size={16} />} onClick={loadHealth}>
          Refresh coverage
        </Button>
      </Flex>

      {/* Under-supplied alert if any */}
      {underSuppliedCount > 0 && (
        <Alert status="warning" borderRadius="12px" mb={4} fontSize="xs">
          <AlertIcon />
          <Box>
            <Text fontWeight="800">
              {underSuppliedCount} {underSuppliedCount === 1 ? "area is" : "areas are"} running low on technicians:
            </Text>
            <Text mt={0.5}>
              Scheduled bookings in these areas exceed available technicians. Ask technicians to go online or confirm their base locations under Tech locations.
            </Text>
          </Box>
        </Alert>
      )}

      {loading ? (
        <Box py={4}>
          <StatsGridSkeleton count={4} />
          <TableSkeleton rows={5} columns={5} />
        </Box>
      ) : loadError && !healthData ? (
        <Box py={8}>
          <ErrorState
            error={loadError}
            title="Failed to load zone health telemetry"
            onRetry={loadHealth}
            retryLabel="Reload Telemetry"
          />
        </Box>
      ) : !healthData ? (
        <Center py={16}>
          <VStack spacing={3}>
            <Box p={4} bg={isDark ? "gray.800" : "gray.50"} borderRadius="full" color="gray.400">
              <Icon as={FaMapMarkedAlt} boxSize={8} />
            </Box>
            <Text fontWeight="700" color="gray.600">
              Zone Supply Telemetry Loading
            </Text>
            <Text fontSize="xs" color="gray.500">
              Click &quot;Refresh Supply&quot; to fetch the latest zone supply snapshot.
            </Text>
          </VStack>
        </Center>
      ) : (
        <VStack spacing={5} align="stretch">
          {/* Health Summary Cards */}
          <SimpleGrid columns={{ base: 1, sm: 2, md: 4 }} spacing={3}>
            <Box p={4} bg={isDark ? "gray.800" : "white"} borderRadius="12px" border="1px solid" borderColor={isDark ? "gray.700" : "gray.200"}>
              <Text fontSize="3xs" fontWeight="700" color="gray.500" textTransform="uppercase">
                Active Service Areas
              </Text>
              <Text fontSize="2xl" fontWeight="900" mt={1}>
                {healthData.totalZones ?? zonesList.length}
              </Text>
              <Text fontSize="3xs" color="teal.600" mt={1}>
                ● Monitored districts
              </Text>
            </Box>

            <Box p={4} bg={isDark ? "gray.800" : "white"} borderRadius="12px" border="1px solid" borderColor={isDark ? "gray.700" : "gray.200"}>
              <Text fontSize="3xs" fontWeight="700" color="gray.500" textTransform="uppercase">
                Areas Needing Techs
              </Text>
              <Text fontSize="2xl" fontWeight="900" color={underSuppliedCount > 0 ? "orange.500" : "green.500"} mt={1}>
                {underSuppliedCount}
              </Text>
              <Text fontSize="3xs" color={underSuppliedCount > 0 ? "orange.600" : "green.600"} mt={1}>
                {underSuppliedCount > 0 ? "More online technicians needed" : "Good technician coverage"}
              </Text>
            </Box>

            <Box p={4} bg={isDark ? "gray.800" : "white"} borderRadius="12px" border="1px solid" borderColor={isDark ? "gray.700" : "gray.200"}>
              <Text fontSize="3xs" fontWeight="700" color="gray.500" textTransform="uppercase">
                Location System
              </Text>
              <HStack spacing={1.5} mt={1}>
                <Icon as={FaShieldAlt} color="green.500" />
                <Text fontSize="md" fontWeight="800">
                  {healthData.geoEngineStatus || "Operational"}
                </Text>
              </HStack>
              <Text fontSize="3xs" color="gray.500" mt={1}>
                Distance &amp; area matching
              </Text>
            </Box>

            <Box p={4} bg={isDark ? "gray.800" : "white"} borderRadius="12px" border="1px solid" borderColor={isDark ? "gray.700" : "gray.200"}>
              <Text fontSize="3xs" fontWeight="700" color="gray.500" textTransform="uppercase">
                Active Jobs Assigned
              </Text>
              <Text fontSize="2xl" fontWeight="900" color="teal.600" mt={1}>
                {healthData.slotFulfillmentRatio != null
                  ? `${Number(healthData.slotFulfillmentRatio) > 1 ? Math.round(Number(healthData.slotFulfillmentRatio)) : Math.round(Number(healthData.slotFulfillmentRatio) * 100)}%`
                  : "—"}
              </Text>
              <Text fontSize="3xs" color={healthData.slotFulfillmentRatio != null ? "teal.600" : "gray.500"} mt={1}>
                {healthData.slotFulfillmentRatio != null
                  ? "Active jobs covered by technicians"
                  : "No active bookings right now"}
              </Text>
            </Box>
          </SimpleGrid>

          {healthData.systemHealth && Object.keys(healthData.systemHealth).length > 0 && (
            <SimpleGrid columns={{ base: 2, md: 4 }} spacing={3}>
              <Box p={3} bg={isDark ? "gray.800" : "gray.50"} borderRadius="10px" border="1px solid" borderColor={isDark ? "gray.700" : "gray.200"}>
                <Text fontSize="3xs" fontWeight="700" color="gray.500">ACTIVE DISTRICTS</Text>
                <Text fontSize="lg" fontWeight="800">{healthData.districtHealth?.activeDistricts ?? 0}</Text>
              </Box>
              <Box p={3} bg={isDark ? "gray.800" : "gray.50"} borderRadius="10px" border="1px solid" borderColor={isDark ? "gray.700" : "gray.200"}>
                <Text fontSize="3xs" fontWeight="700" color="gray.500">TECHS WITH OUTDATED GPS</Text>
                <Text fontSize="lg" fontWeight="800" color={healthData.systemHealth.staleGpsTechnicians > 0 ? "orange.500" : "green.500"}>
                  {healthData.systemHealth.staleGpsTechnicians ?? 0}
                </Text>
              </Box>
              <Box p={3} bg={isDark ? "gray.800" : "gray.50"} borderRadius="10px" border="1px solid" borderColor={isDark ? "gray.700" : "gray.200"}>
                <Text fontSize="3xs" fontWeight="700" color="gray.500">ACTIVE SERVICES</Text>
                <Text fontSize="lg" fontWeight="800">{healthData.systemHealth.totalActiveServices ?? 0}</Text>
              </Box>
              <Box p={3} bg={isDark ? "gray.800" : "gray.50"} borderRadius="10px" border="1px solid" borderColor={isDark ? "gray.700" : "gray.200"}>
                <Text fontSize="3xs" fontWeight="700" color="gray.500">LIVE MAP SYNC</Text>
                <Text fontSize="sm" fontWeight="800" color={healthData.systemHealth.redisStatus === "CONNECTED" ? "green.500" : "orange.500"}>
                  {healthData.systemHealth.redisStatus === "CONNECTED" ? "Connected" : healthData.systemHealth.redisStatus || "Unknown"}
                </Text>
              </Box>
            </SimpleGrid>
          )}

          {/* Zones Table */}
          {zonesList.length > 0 && (
            <Box
              overflowX="auto"
              borderRadius="12px"
              border="1px solid"
              borderColor={isDark ? "gray.700" : "gray.200"}
            >
              <Table variant="simple" size="sm">
                <Thead bg={isDark ? "gray.800" : "gray.50"}>
                  <Tr>
                    <Th py={3.5}>OPERATIONAL ZONE / DISTRICT</Th>
                    <Th py={3.5}>ACTIVE TECHNICIANS</Th>
                    <Th py={3.5}>SCHEDULED BOOKING DEMAND</Th>
                    <Th py={3.5}>SUPPLY HEALTH</Th>
                    <Th py={3.5}>DISPATCH RECOMMENDATION</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {zonesList.map((z, idx) => {
                    const zName = z.name || z.zoneName || z.districtName || `Zone #${idx + 1}`;
                    const activeTechs = z.onlineTechs ?? z.totalTechs ?? z.activeTechnicians ?? z.techCount ?? z.supply ?? 0;
                    const scheduledDemand = z.activeJobs ?? z.scheduledSlots ?? z.demandCount ?? z.demand ?? 0;
                    const isLow =
                      z.isUnderSupplied ||
                      z.supplyStatus === "LOW" ||
                      (scheduledDemand > activeTechs && activeTechs === 0);

                    return (
                      <Tr key={z.zoneId || z._id || idx} _hover={{ bg: isDark ? "gray.800" : "gray.50" }}>
                        <Td py={3}>
                          <Text fontSize="xs" fontWeight="700">
                            {zName}
                          </Text>
                        </Td>
                        <Td py={3} fontSize="xs">
                          <HStack spacing={1.5}>
                            <Icon as={FaUsers} color="teal.500" />
                            <Text fontWeight="600">{activeTechs} Technicians</Text>
                          </HStack>
                        </Td>
                        <Td py={3} fontSize="xs">
                          <HStack spacing={1.5}>
                            <Icon as={FaCalendarCheck} color="blue.500" />
                            <Text fontWeight="600">{scheduledDemand} Slots Booked</Text>
                          </HStack>
                        </Td>
                        <Td py={3}>
                          {isLow ? (
                            <StatusBadge
                              colorScheme="orange"
                              label="Under-Supplied"
                              variant="solid"
                              showDot
                            />
                          ) : (
                            <StatusBadge
                              colorScheme="green"
                              label="Healthy Coverage"
                              variant="subtle"
                            />
                          )}
                        </Td>
                        <Td py={3} fontSize="2xs" color="gray.600">
                          {isLow ? (
                            <HStack spacing={1}>
                              <Icon as={FaExclamationTriangle} color="orange.500" boxSize={2.5} />
                              <Text color="orange.700" fontWeight="600">
                                Verify technician base locations in this zone
                              </Text>
                            </HStack>
                          ) : (
                            <HStack spacing={1}>
                              <Icon as={FaCheckCircle} color="green.500" boxSize={2.5} />
                              <Text color="green.700">
                                Active supply covers all scheduled slots
                              </Text>
                            </HStack>
                          )}
                        </Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </Box>
          )}
        </VStack>
      )}
    </Box>
  );
}
