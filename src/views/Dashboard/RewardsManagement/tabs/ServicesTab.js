import React, { useState, useEffect, useMemo } from "react";
import PropTypes from "prop-types";
import {
  Box,
  Flex,
  Text,
  Badge,
  HStack,
  VStack,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Switch,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  RadioGroup,
  Radio,
  Stack,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Spinner,
  Button,
  Icon,
  Tooltip,
} from "@chakra-ui/react";
import { FaSearch, FaCogs, FaCheckCircle, FaBan, FaInfoCircle } from "react-icons/fa";
import { getAllServices } from "../../../../api/services";
import { normalizeServices } from "../../../../store/slices/referenceSlice";
import { simulateEarn, bpsToPercent } from "../utils/money";

export default function ServicesTab({ form, updateField }) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

  useEffect(() => {
    let isMounted = true;
    async function fetchServices() {
      try {
        setLoading(true);
        setLoadError(null);
        const res = await getAllServices();
        if (isMounted) {
          const list = normalizeServices(res);
          setServices(Array.isArray(list) ? list : []);
        }
      } catch (err) {
        if (isMounted) {
          console.error("[ServicesTab] failed to load services:", err);
          setLoadError(err?.message || "Failed to load catalog services");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    fetchServices();
    return () => {
      isMounted = false;
    };
  }, []);

  const mode = form.serviceEligibilityMode || "ALL";
  const selectedIds = useMemo(() => new Set(form.applicableServiceIds || []), [form.applicableServiceIds]);
  const excludedIds = useMemo(() => new Set(form.excludedServiceIds || []), [form.excludedServiceIds]);

  // Unique categories for filtering
  const categories = useMemo(() => {
    const map = new Map();
    services.forEach((s) => {
      const cat = s.categoryId;
      if (cat && typeof cat === "object" && cat._id) {
        map.set(cat._id, cat.name || cat.categoryName || "Uncategorized");
      } else if (s.categoryName) {
        map.set(s.categoryName, s.categoryName);
      }
    });
    return Array.from(map.entries());
  }, [services]);

  // Filtered services
  const filteredServices = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return services.filter((s) => {
      const name = (s.serviceName || s.name || "").toLowerCase();
      const catName = (typeof s.categoryId === "object" ? s.categoryId?.name || "" : "").toLowerCase();
      const matchesSearch = !q || name.includes(q) || catName.includes(q);

      let matchesCat = true;
      if (categoryFilter !== "ALL") {
        const catId = typeof s.categoryId === "object" ? s.categoryId?._id : s.categoryId;
        matchesCat = catId === categoryFilter || s.categoryName === categoryFilter;
      }

      return matchesSearch && matchesCat;
    });
  }, [services, searchQuery, categoryFilter]);

  // Handle toggling single service
  const handleToggleService = (serviceId) => {
    if (mode === "ALL") return;

    if (mode === "SELECTED") {
      const next = new Set(selectedIds);
      if (next.has(serviceId)) next.delete(serviceId);
      else next.add(serviceId);
      updateField("applicableServiceIds", Array.from(next));
    } else if (mode === "EXCLUDED") {
      const next = new Set(excludedIds);
      if (next.has(serviceId)) next.delete(serviceId);
      else next.add(serviceId);
      updateField("excludedServiceIds", Array.from(next));
    }
  };

  // Bulk actions
  const handleSelectAllVisible = () => {
    if (mode === "SELECTED") {
      const next = new Set(selectedIds);
      filteredServices.forEach((s) => next.add(s._id));
      updateField("applicableServiceIds", Array.from(next));
    } else if (mode === "EXCLUDED") {
      const next = new Set(excludedIds);
      filteredServices.forEach((s) => next.add(s._id));
      updateField("excludedServiceIds", Array.from(next));
    }
  };

  const handleClearAllVisible = () => {
    if (mode === "SELECTED") {
      const next = new Set(selectedIds);
      filteredServices.forEach((s) => next.delete(s._id));
      updateField("applicableServiceIds", Array.from(next));
    } else if (mode === "EXCLUDED") {
      const next = new Set(excludedIds);
      filteredServices.forEach((s) => next.delete(s._id));
      updateField("excludedServiceIds", Array.from(next));
    }
  };

  // Calculate eligible count
  const eligibleCount = useMemo(() => {
    if (mode === "ALL") return services.length;
    if (mode === "SELECTED") return services.filter((s) => selectedIds.has(s._id)).length;
    if (mode === "EXCLUDED") return services.filter((s) => !excludedIds.has(s._id)).length;
    return services.length;
  }, [mode, services, selectedIds, excludedIds]);

  return (
    <VStack spacing={6} align="stretch">
      {/* Mode Selector Card */}
      <Box p={5} bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm">
        <HStack spacing={3} mb={3}>
          <Flex boxSize="32px" borderRadius="md" bg="teal.50" color="teal.600" align="center" justify="center">
            <Icon as={FaCogs} boxSize={4} />
          </Flex>
          <Box>
            <Text fontSize="sm" fontWeight="bold" color="gray.800">
              Service Eligibility Architecture
            </Text>
            <Text fontSize="2xs" color="gray.500">
              Determine which catalog services accrue loyalty coins for customers upon completion.
            </Text>
          </Box>
        </HStack>

        <RadioGroup
          value={mode}
          onChange={(val) => updateField("serviceEligibilityMode", val)}
        >
          <Stack direction={{ base: "column", md: "row" }} spacing={4} mt={2}>
            {/* ALL */}
            <Box
              p={3}
              borderRadius="lg"
              border="2px solid"
              borderColor={mode === "ALL" ? "teal.500" : "gray.200"}
              bg={mode === "ALL" ? "teal.50" : "white"}
              flex="1"
              cursor="pointer"
              onClick={() => updateField("serviceEligibilityMode", "ALL")}
            >
              <Radio value="ALL" colorScheme="teal" mb={1}>
                <Text fontSize="xs" fontWeight="bold">
                  All Services Eligible
                </Text>
              </Radio>
              <Text fontSize="2xs" color="gray.600" pl={6}>
                Every service in the catalog earns coins at the global rate ({bpsToPercent(form.rewardRateBps)}%).
              </Text>
            </Box>

            {/* SELECTED */}
            <Box
              p={3}
              borderRadius="lg"
              border="2px solid"
              borderColor={mode === "SELECTED" ? "teal.500" : "gray.200"}
              bg={mode === "SELECTED" ? "teal.50" : "white"}
              flex="1"
              cursor="pointer"
              onClick={() => updateField("serviceEligibilityMode", "SELECTED")}
            >
              <Radio value="SELECTED" colorScheme="teal" mb={1}>
                <Text fontSize="xs" fontWeight="bold">
                  Whitelist Only (Selected)
                </Text>
              </Radio>
              <Text fontSize="2xs" color="gray.600" pl={6}>
                Only explicitly checked services will accrue reward coins for customers.
              </Text>
            </Box>

            {/* EXCLUDED */}
            <Box
              p={3}
              borderRadius="lg"
              border="2px solid"
              borderColor={mode === "EXCLUDED" ? "teal.500" : "gray.200"}
              bg={mode === "EXCLUDED" ? "teal.50" : "white"}
              flex="1"
              cursor="pointer"
              onClick={() => updateField("serviceEligibilityMode", "EXCLUDED")}
            >
              <Radio value="EXCLUDED" colorScheme="teal" mb={1}>
                <Text fontSize="xs" fontWeight="bold">
                  Blacklist (Exclude Some)
                </Text>
              </Radio>
              <Text fontSize="2xs" color="gray.600" pl={6}>
                All catalog services earn coins except those marked as excluded.
              </Text>
            </Box>
          </Stack>
        </RadioGroup>

        {/* Selected Mode Warning if 0 selected */}
        {mode === "SELECTED" && eligibleCount === 0 && (
          <Alert status="warning" borderRadius="md" mt={4} size="sm">
            <AlertIcon />
            <Box>
              <AlertTitle fontSize="xs">Zero Services Selected!</AlertTitle>
              <AlertDescription fontSize="2xs">
                With Whitelist mode active and zero services checked, no customer bookings will earn reward coins. Please select at least one service below.
              </AlertDescription>
            </Box>
          </Alert>
        )}
      </Box>

      {/* Catalog Services Table Card */}
      <Box bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm" overflow="hidden">
        {/* Filter & Search Header */}
        <Flex
          p={4}
          borderBottom="1px solid"
          borderColor="gray.100"
          justify="space-between"
          align="center"
          flexWrap="wrap"
          gap={3}
        >
          <HStack spacing={3} flex="1" minW="260px">
            <InputGroup size="sm" maxW="280px">
              <InputLeftElement pointerEvents="none">
                <Icon as={FaSearch} color="gray.400" boxSize={3.5} />
              </InputLeftElement>
              <Input
                placeholder="Search service name or category..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                borderRadius="md"
              />
            </InputGroup>

            {categories.length > 0 && (
              <Select
                size="sm"
                maxW="180px"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                borderRadius="md"
              >
                <option value="ALL">All Categories</option>
                {categories.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </HStack>

          <HStack spacing={3}>
            <Badge colorScheme="teal" px={2.5} py={1} borderRadius="full" fontSize="xs">
              Eligible Services: {eligibleCount} / {services.length}
            </Badge>

            {mode !== "ALL" && (
              <HStack spacing={2}>
                <Button size="xs" variant="outline" colorScheme="teal" onClick={handleSelectAllVisible}>
                  {mode === "SELECTED" ? "Select All Visible" : "Exclude All Visible"}
                </Button>
                <Button size="xs" variant="ghost" colorScheme="gray" onClick={handleClearAllVisible}>
                  Clear
                </Button>
              </HStack>
            )}
          </HStack>
        </Flex>

        {/* Table Body */}
        {loading ? (
          <Flex p={10} justify="center" align="center">
            <Spinner color="teal.500" size="lg" />
            <Text ml={3} fontSize="sm" color="gray.500">
              Loading catalog services...
            </Text>
          </Flex>
        ) : loadError ? (
          <Box p={6}>
            <Alert status="error" borderRadius="md">
              <AlertIcon />
              <Text fontSize="xs">{loadError}</Text>
            </Alert>
          </Box>
        ) : filteredServices.length === 0 ? (
          <Box p={8} textAlign="center">
            <Text fontSize="sm" color="gray.500">
              No catalog services found matching your filters.
            </Text>
          </Box>
        ) : (
          <Box overflowX="auto">
            <Table size="sm" variant="simple">
              <Thead bg="gray.50">
                <Tr>
                  <Th fontSize="2xs" color="gray.600">Service Name</Th>
                  <Th fontSize="2xs" color="gray.600">Category</Th>
                  <Th fontSize="2xs" color="gray.600" isNumeric>Base Price</Th>
                  <Th fontSize="2xs" color="gray.600" isNumeric>
                    Approx. Projected Coins
                    <Tooltip label="Projected earnings based on service base price at current earning rate (approximate; excludes add-ons and taxes)." fontSize="2xs" hasArrow>
                      <span><Icon as={FaInfoCircle} ml={1} color="gray.400" boxSize={2.5} /></span>
                    </Tooltip>
                  </Th>
                  <Th fontSize="2xs" color="gray.600">Status</Th>
                  <Th fontSize="2xs" color="gray.600" textAlign="center">Reward Accrual</Th>
                </Tr>
              </Thead>
              <Tbody>
                {filteredServices.map((svc) => {
                  const price = Number(svc.serviceCost || svc.price || svc.discountedPrice || 0);
                  const sim = simulateEarn({
                    bookingAmountRupees: price,
                    rateBps: form.rewardRateBps,
                    minEligiblePaise: form.minEligiblePaise,
                    maxCoinsCap: form.maxCoinsPerBooking,
                  });

                  let isEligible = true;
                  let isToggled = false;

                  if (mode === "ALL") {
                    isEligible = true;
                    isToggled = true;
                  } else if (mode === "SELECTED") {
                    isEligible = selectedIds.has(svc._id);
                    isToggled = isEligible;
                  } else if (mode === "EXCLUDED") {
                    const isEx = excludedIds.has(svc._id);
                    isEligible = !isEx;
                    isToggled = isEx; // checked means excluded in EXCLUDED mode
                  }

                  const categoryLabel =
                    typeof svc.categoryId === "object"
                      ? svc.categoryId?.name || svc.categoryId?.categoryName
                      : svc.categoryName || "General";

                  return (
                    <Tr key={svc._id} _hover={{ bg: "gray.50" }}>
                      <Td fontWeight="semibold" color="gray.800" fontSize="xs">
                        {svc.serviceName || svc.name || "Untitled Service"}
                      </Td>
                      <Td fontSize="xs" color="gray.600">
                        <Badge variant="subtle" colorScheme="gray" fontSize="2xs">
                          {categoryLabel}
                        </Badge>
                      </Td>
                      <Td fontSize="xs" fontFamily="mono" isNumeric fontWeight="medium">
                        ₹{price.toLocaleString("en-IN")}
                      </Td>
                      <Td fontSize="xs" fontFamily="mono" isNumeric color="teal.600" fontWeight="bold">
                        +{sim.coins.toLocaleString("en-IN")} coins (~₹{sim.rupeeValue.toFixed(2)})
                      </Td>
                      <Td fontSize="xs">
                        {isEligible ? (
                          <Badge colorScheme="green" fontSize="2xs" display="inline-flex" alignItems="center" gap={1}>
                            <Icon as={FaCheckCircle} boxSize={2.5} /> Eligible
                          </Badge>
                        ) : (
                          <Badge colorScheme="red" fontSize="2xs" display="inline-flex" alignItems="center" gap={1}>
                            <Icon as={FaBan} boxSize={2.5} /> Ineligible
                          </Badge>
                        )}
                      </Td>
                      <Td textAlign="center">
                        <Tooltip
                          label={mode === "ALL" ? "All services are eligible in Master ALL mode" : ""}
                          isDisabled={mode !== "ALL"}
                          fontSize="2xs"
                          hasArrow
                        >
                          <Box display="inline-block">
                            <Switch
                              size="sm"
                              colorScheme={mode === "EXCLUDED" ? "red" : "teal"}
                              isChecked={isToggled}
                              isDisabled={mode === "ALL"}
                              onChange={() => handleToggleService(svc._id)}
                            />
                          </Box>
                        </Tooltip>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          </Box>
        )}
      </Box>
    </VStack>
  );
}

ServicesTab.propTypes = {
  form: PropTypes.object.isRequired,
  updateField: PropTypes.func.isRequired,
};
