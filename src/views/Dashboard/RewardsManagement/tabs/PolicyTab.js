import React, { useState } from "react";
import PropTypes from "prop-types";
import {
  Box,
  Flex,
  SimpleGrid,
  FormControl,
  FormLabel,
  FormHelperText,
  FormErrorMessage,
  Input,
  Switch,
  Select,
  Text,
  VStack,
  HStack,
  Badge,
  Divider,
  Icon,
  Alert,
  AlertIcon,
  AlertDescription,
} from "@chakra-ui/react";
import { FaCoins, FaPercent, FaGift, FaHistory } from "react-icons/fa";
import RateSimulatorCard from "../components/RateSimulatorCard";
import { validatePolicyField, formatISTDateTime } from "../rewardsHelpers";
import { percentToBps, bpsToPercent, paiseToRupees } from "../utils/money";

export default function PolicyTab({
  form,
  updateField,
  policyData,
  policyHistory = [],
}) {
  const [fieldErrors, setFieldErrors] = useState({});

  const handleBlur = (field, val) => {
    const err = validatePolicyField(field, val);
    setFieldErrors((prev) => ({ ...prev, [field]: err }));
  };

  return (
    <VStack spacing={6} align="stretch">
      {/* Notice & Status banner */}
      <Box p={4} borderRadius="xl" bg="teal.50" border="1px solid" borderColor="teal.200">
        <HStack justify="space-between" align="center" flexWrap="wrap" gap={3}>
          <HStack spacing={3}>
            <Flex boxSize="36px" borderRadius="lg" bg="teal.500" color="white" align="center" justify="center">
              <Icon as={FaGift} boxSize={5} />
            </Flex>
            <Box>
              <Text fontSize="md" fontWeight="bold" color="teal.900">
                Customer Loyalty & Promotional Coin Engine
              </Text>
              <Text fontSize="xs" color="teal.700">
                Configure earning percentages, FIFO lot expiration, and checkout payment redemption ceilings.
              </Text>
            </Box>
          </HStack>
          <HStack spacing={2}>
            <Badge colorScheme="teal" px={3} py={1} borderRadius="full" fontSize="xs">
              Active Policy v{policyData?.version || 1}
            </Badge>
            <Badge colorScheme={form.earningEnabled ? "green" : "gray"} px={2.5} py={1} borderRadius="full" fontSize="xs">
              Earning: {form.earningEnabled ? "ACTIVE" : "PAUSED"}
            </Badge>
            <Badge colorScheme={form.redemptionEnabled ? "green" : "orange"} px={2.5} py={1} borderRadius="full" fontSize="xs">
              Redemption: {form.redemptionEnabled ? "ENABLED" : "DISABLED"}
            </Badge>
          </HStack>
        </HStack>
      </Box>

      {/* Simulator Section */}
      <RateSimulatorCard
        rewardRateBps={Number(form.rewardRateBps) || 0}
        minEligiblePaise={Number(form.minEligiblePaise) || 0}
        maxCoinsPerBooking={form.maxCoinsPerBooking != null ? Number(form.maxCoinsPerBooking) : null}
        maxRedemptionPct={Number(form.maxRedemptionPct) || 0}
      />

      {/* Grid of Earning & Redemption Config Cards */}
      <SimpleGrid columns={{ base: 1, lg: 2 }} spacing={6}>
        {/* Card 1: Earning Rules */}
        <Box
          p={5}
          bg="white"
          borderRadius="xl"
          border="1px solid"
          borderColor="gray.200"
          boxShadow="sm"
        >
          <HStack spacing={2.5} mb={4}>
            <Flex boxSize="32px" borderRadius="md" bg="blue.50" color="blue.600" align="center" justify="center">
              <Icon as={FaCoins} boxSize={4} />
            </Flex>
            <Box>
              <Text fontSize="sm" fontWeight="bold" color="gray.800">
                Earning Rules & Accrual
              </Text>
              <Text fontSize="2xs" color="gray.500">
                Awarded upon successful service completion and payment
              </Text>
            </Box>
          </HStack>

          <VStack spacing={4} align="stretch">
            {/* Earning Master Switch */}
            <FormControl display="flex" alignItems="center" justifyContent="space-between">
              <Box>
                <FormLabel mb="0" fontSize="xs" fontWeight="bold">
                  Enable Customer Earning:
                </FormLabel>
                <Text fontSize="2xs" color="gray.500">
                  Allows customers to accumulate coins on eligible bookings.
                </Text>
              </Box>
              <Switch
                colorScheme="teal"
                isChecked={Boolean(form.earningEnabled)}
                onChange={(e) => updateField("earningEnabled", e.target.checked)}
              />
            </FormControl>

            <Divider />

            {/* Earning Rate */}
            <FormControl isInvalid={Boolean(fieldErrors.rewardRateBps)}>
              <FormLabel fontSize="xs" fontWeight="bold">
                Earning Rate (% / Basis Points):
              </FormLabel>
              <HStack>
                <Input
                  size="sm"
                  type="number"
                  step="0.1"
                  value={bpsToPercent(form.rewardRateBps)}
                  onChange={(e) => updateField("rewardRateBps", percentToBps(e.target.value))}
                  onBlur={(e) => handleBlur("rewardRateBps", percentToBps(e.target.value))}
                  fontFamily="mono"
                  w="140px"
                />
                <Text fontSize="xs" color="gray.600">
                  % ({form.rewardRateBps || 0} bps)
                </Text>
              </HStack>
              <FormHelperText fontSize="2xs">
                e.g., 1.5% gives 1,500 coins (₹15.00) on a ₹1,000 service booking.
              </FormHelperText>
              {fieldErrors.rewardRateBps && (
                <FormErrorMessage fontSize="2xs">{fieldErrors.rewardRateBps}</FormErrorMessage>
              )}
            </FormControl>

            {/* Min Eligible Booking Amount */}
            <FormControl isInvalid={Boolean(fieldErrors.minEligiblePaise)}>
              <FormLabel fontSize="xs" fontWeight="bold">
                Minimum Booking Amount to Earn (₹):
              </FormLabel>
              <Input
                size="sm"
                type="number"
                value={(Number(form.minEligiblePaise) || 0) / 100}
                onChange={(e) => updateField("minEligiblePaise", Math.round(Math.max(0, Number(e.target.value) || 0) * 100))}
                onBlur={(e) => handleBlur("minEligiblePaise", Math.round(Math.max(0, Number(e.target.value) || 0) * 100))}
                fontFamily="mono"
              />
              <FormHelperText fontSize="2xs">
                Bookings below this amount earn 0 coins. Stored as integer paise ({form.minEligiblePaise || 0} paise).
              </FormHelperText>
              {fieldErrors.minEligiblePaise && (
                <FormErrorMessage fontSize="2xs">{fieldErrors.minEligiblePaise}</FormErrorMessage>
              )}
            </FormControl>

            {/* Max Coins Cap per Booking */}
            <FormControl isInvalid={Boolean(fieldErrors.maxCoinsPerBooking)}>
              <FormLabel fontSize="xs" fontWeight="bold">
                Max Earning Cap per Booking (Coins):
              </FormLabel>
              <Input
                size="sm"
                type="number"
                placeholder="Leave blank for no ceiling"
                value={form.maxCoinsPerBooking ?? ""}
                onChange={(e) => updateField("maxCoinsPerBooking", e.target.value === "" ? null : Number(e.target.value))}
                onBlur={(e) => handleBlur("maxCoinsPerBooking", e.target.value === "" ? null : Number(e.target.value))}
                fontFamily="mono"
              />
              <FormHelperText fontSize="2xs">
                Optional upper bound on coins awarded per booking. Current:{" "}
                {form.maxCoinsPerBooking != null
                  ? `${form.maxCoinsPerBooking.toLocaleString("en-IN")} coins (${paiseToRupees(form.maxCoinsPerBooking)})`
                  : "No Limit"}
              </FormHelperText>
              {fieldErrors.maxCoinsPerBooking && (
                <FormErrorMessage fontSize="2xs">{fieldErrors.maxCoinsPerBooking}</FormErrorMessage>
              )}
            </FormControl>

            {/* Expiry Months */}
            <FormControl isInvalid={Boolean(fieldErrors.expiryMonths)}>
              <FormLabel fontSize="xs" fontWeight="bold">
                Coin Lot Validity (Calendar Months):
              </FormLabel>
              <Select
                size="sm"
                value={form.expiryMonths || 12}
                onChange={(e) => updateField("expiryMonths", Number(e.target.value))}
                onBlur={(e) => handleBlur("expiryMonths", Number(e.target.value))}
              >
                <option value={3}>3 Months</option>
                <option value={6}>6 Months</option>
                <option value={12}>12 Months (1 Year - Recommended)</option>
                <option value={24}>24 Months (2 Years)</option>
                <option value={36}>36 Months (3 Years)</option>
              </Select>
              <FormHelperText fontSize="2xs">
                Calculated on calendar months (Jan 31 + 1 month = Feb 28/29).
              </FormHelperText>
              {fieldErrors.expiryMonths && (
                <FormErrorMessage fontSize="2xs">{fieldErrors.expiryMonths}</FormErrorMessage>
              )}
            </FormControl>
          </VStack>
        </Box>

        {/* Card 2: Redemption Rules */}
        <Box
          p={5}
          bg="white"
          borderRadius="xl"
          border="1px solid"
          borderColor="gray.200"
          boxShadow="sm"
        >
          <HStack spacing={2.5} mb={4}>
            <Flex boxSize="32px" borderRadius="md" bg="orange.50" color="orange.600" align="center" justify="center">
              <Icon as={FaPercent} boxSize={4} />
            </Flex>
            <Box>
              <Text fontSize="sm" fontWeight="bold" color="gray.800">
                Redemption Rules & Ceilings
              </Text>
              <Text fontSize="2xs" color="gray.500">
                Applied as platform discount at checkout payment time
              </Text>
            </Box>
          </HStack>

          <VStack spacing={4} align="stretch">
            {/* Redemption Master Switch */}
            <FormControl display="flex" alignItems="center" justifyContent="space-between">
              <Box>
                <FormLabel mb="0" fontSize="xs" fontWeight="bold">
                  Enable Coin Redemption:
                </FormLabel>
                <Text fontSize="2xs" color="gray.500">
                  Allows customers to spend coins at checkout. Requires Owner authorization.
                </Text>
              </Box>
              <Switch
                colorScheme="orange"
                isChecked={Boolean(form.redemptionEnabled)}
                onChange={(e) => updateField("redemptionEnabled", e.target.checked)}
              />
            </FormControl>

            {!form.redemptionEnabled && (
              <Alert status="info" size="xs" borderRadius="md" p={2.5}>
                <AlertIcon boxSize={3.5} />
                <AlertDescription fontSize="2xs">
                  Redemption is currently off. Customers earn coins, but cannot spend them yet.
                </AlertDescription>
              </Alert>
            )}

            <Divider />

            {/* Max Redemption % */}
            <FormControl isInvalid={Boolean(fieldErrors.maxRedemptionPct)}>
              <FormLabel fontSize="xs" fontWeight="bold">
                Max Redemption Percentage per Booking (%):
              </FormLabel>
              <Input
                size="sm"
                type="number"
                min={0}
                max={100}
                value={form.maxRedemptionPct ?? 20}
                onChange={(e) => updateField("maxRedemptionPct", Number(e.target.value))}
                onBlur={(e) => handleBlur("maxRedemptionPct", Number(e.target.value))}
                fontFamily="mono"
              />
              <FormHelperText fontSize="2xs">
                Caps the discount at {form.maxRedemptionPct || 0}% of the invoice amount to prevent 100% discount abuse.
              </FormHelperText>
              {fieldErrors.maxRedemptionPct && (
                <FormErrorMessage fontSize="2xs">{fieldErrors.maxRedemptionPct}</FormErrorMessage>
              )}
            </FormControl>

            {/* Min Redeem Coins */}
            <FormControl isInvalid={Boolean(fieldErrors.minRedeemCoins)}>
              <FormLabel fontSize="xs" fontWeight="bold">
                Minimum Coins to Redeem:
              </FormLabel>
              <Input
                size="sm"
                type="number"
                min={1}
                value={form.minCoinsToRedeem ?? form.minRedeemCoins ?? 100}
                onChange={(e) => updateField("minRedeemCoins", Number(e.target.value))}
                onBlur={(e) => handleBlur("minRedeemCoins", Number(e.target.value))}
                fontFamily="mono"
              />
              <FormHelperText fontSize="2xs">
                Minimum wallet threshold required before redemption is unlocked ({form.minRedeemCoins || 100} coins = {paiseToRupees(form.minRedeemCoins || 100)}).
              </FormHelperText>
              {fieldErrors.minRedeemCoins && (
                <FormErrorMessage fontSize="2xs">{fieldErrors.minRedeemCoins}</FormErrorMessage>
              )}
            </FormControl>

            {/* Hold Reservation Minutes */}
            <FormControl isInvalid={Boolean(fieldErrors.redemptionReservationMinutes)}>
              <FormLabel fontSize="xs" fontWeight="bold">
                Reservation Hold Window (Minutes):
              </FormLabel>
              <Input
                size="sm"
                type="number"
                min={5}
                max={1440}
                value={form.redemptionReservationMinutes ?? 30}
                onChange={(e) => updateField("redemptionReservationMinutes", Number(e.target.value))}
                onBlur={(e) => handleBlur("redemptionReservationMinutes", Number(e.target.value))}
                fontFamily="mono"
              />
              <FormHelperText fontSize="2xs">
                Duration reserved coins remain locked while customer is on the payment gateway (default 30 mins).
              </FormHelperText>
              {fieldErrors.redemptionReservationMinutes && (
                <FormErrorMessage fontSize="2xs">{fieldErrors.redemptionReservationMinutes}</FormErrorMessage>
              )}
            </FormControl>

            {/* Refund Restores Redeemed Coins */}
            <FormControl display="flex" alignItems="center" justifyContent="space-between">
              <Box>
                <FormLabel mb="0" fontSize="xs" fontWeight="bold">
                  Restore Coins on Refund:
                </FormLabel>
                <Text fontSize="2xs" color="gray.500">
                  Automatically credit spent coins back to customer if booking is cancelled/refunded.
                </Text>
              </Box>
              <Switch
                colorScheme="teal"
                isChecked={Boolean(form.refundRestoresRedeemedCoins)}
                onChange={(e) => updateField("refundRestoresRedeemedCoins", e.target.checked)}
              />
            </FormControl>
          </VStack>
        </Box>
      </SimpleGrid>

      {/* Version History & Audit Card */}
      {policyHistory.length > 0 && (
        <Box p={4} bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm">
          <HStack spacing={2} mb={3}>
            <Icon as={FaHistory} color="gray.500" boxSize={4} />
            <Text fontSize="xs" fontWeight="bold" color="gray.700">
              Policy Version History ({policyHistory.length} published revisions)
            </Text>
          </HStack>
          <HStack spacing={2} overflowX="auto" py={1}>
            {policyHistory.slice(0, 10).map((h) => (
              <Box
                key={h._id || h.version}
                p={2}
                minW="140px"
                borderRadius="md"
                bg={h.isActive ? "teal.50" : "gray.50"}
                border="1px solid"
                borderColor={h.isActive ? "teal.300" : "gray.200"}
              >
                <HStack justify="space-between" mb={1}>
                  <Text fontSize="xs" fontWeight="bold" color={h.isActive ? "teal.700" : "gray.700"}>
                    v{h.version}
                  </Text>
                  {h.isActive && (
                    <Badge colorScheme="teal" fontSize="3xs">Active</Badge>
                  )}
                </HStack>
                <Text fontSize="3xs" color="gray.500">
                  Rate: {bpsToPercent(h.rewardRateBps)}%
                </Text>
                <Text fontSize="3xs" color="gray.400">
                  {formatISTDateTime(h.createdAt)}
                </Text>
              </Box>
            ))}
          </HStack>
        </Box>
      )}
    </VStack>
  );
}

PolicyTab.propTypes = {
  form: PropTypes.object.isRequired,
  updateField: PropTypes.func.isRequired,
  policyData: PropTypes.object,
  policyHistory: PropTypes.array,
};
