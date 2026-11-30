import React, { useState } from "react";
import PropTypes from "prop-types";
import {
  Box,
  Flex,
  Text,
  Badge,
  HStack,
  Slider,
  SliderTrack,
  SliderFilledTrack,
  SliderThumb,
  SimpleGrid,
  Icon,
} from "@chakra-ui/react";
import { FaCalculator, FaCoins, FaTags, FaShieldAlt } from "react-icons/fa";
import { simulateEarn, simulateRedeem, bpsToPercent } from "../utils/money";

export default function RateSimulatorCard({
  rewardRateBps,
  minEligiblePaise,
  maxCoinsPerBooking,
  maxRedemptionPct,
}) {
  const [sampleBill, setSampleBill] = useState(1000);

  const earnResult = simulateEarn({
    bookingAmountRupees: sampleBill,
    rateBps: rewardRateBps,
    minEligiblePaise,
    maxCoinsCap: maxCoinsPerBooking,
  });

  const redeemResult = simulateRedeem({
    billAmountRupees: sampleBill,
    maxRedemptionPct,
    walletCoins: 100000, // sample balance of ₹1,000 (100,000 coins)
  });

  return (
    <Box
      p={5}
      bg="linear-gradient(135deg, #F0FDFA 0%, #E6FFFA 100%)"
      border="1px solid"
      borderColor="teal.200"
      borderRadius="xl"
      boxShadow="sm"
    >
      <Flex justify="space-between" align="center" mb={4} flexWrap="wrap" gap={2}>
        <HStack spacing={2.5}>
          <Flex boxSize="32px" borderRadius="8px" bg="teal.500" color="white" align="center" justify="center">
            <Icon as={FaCalculator} boxSize={4} />
          </Flex>
          <Box>
            <Text fontSize="sm" fontWeight="bold" color="teal.900">
              Live Economics & Earning Simulator
            </Text>
            <Text fontSize="xs" color="teal.700">
              Drag the slider to test real-world booking payouts under current policy rules.
            </Text>
          </Box>
        </HStack>
        <Badge colorScheme="teal" px={2.5} py={1} borderRadius="full" fontSize="xs">
          100 Coins = ₹1.00
        </Badge>
      </Flex>

      {/* Interactive Slider */}
      <Box mb={5} bg="white" p={4} borderRadius="lg" border="1px solid" borderColor="teal.100">
        <Flex justify="space-between" align="center" mb={2}>
          <Text fontSize="xs" fontWeight="semibold" color="gray.600">
            Sample Booking Subtotal:
          </Text>
          <Text fontSize="md" fontWeight="bold" color="teal.800" fontFamily="mono">
            ₹{sampleBill.toLocaleString("en-IN")}
          </Text>
        </Flex>

        <Slider
          aria-label="sample-booking-amount"
          min={200}
          max={5000}
          step={50}
          value={sampleBill}
          onChange={(val) => setSampleBill(val)}
          focusThumbOnChange={false}
        >
          <SliderTrack bg="gray.100" h="6px" borderRadius="full">
            <SliderFilledTrack bg="teal.500" />
          </SliderTrack>
          <SliderThumb boxSize={5} bg="white" borderColor="teal.500" borderWidth="3px" boxShadow="md" />
        </Slider>

        <Flex justify="space-between" mt={1}>
          <Text fontSize="2xs" color="gray.400">₹200</Text>
          <Text fontSize="2xs" color="gray.400">₹2,500</Text>
          <Text fontSize="2xs" color="gray.400">₹5,000</Text>
        </Flex>
      </Box>

      {/* Simulation Breakdown Grid */}
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
        {/* Customer Earning Outcome */}
        <Box bg="white" p={4} borderRadius="lg" border="1px solid" borderColor="teal.100">
          <HStack spacing={2} mb={2}>
            <Icon as={FaCoins} color="teal.500" boxSize={3.5} />
            <Text fontSize="xs" fontWeight="bold" color="gray.700">
              Earning Outcome ({bpsToPercent(rewardRateBps)}%)
            </Text>
            {earnResult.isCapped && (
              <Badge colorScheme="purple" fontSize="2xs">
                Capped
              </Badge>
            )}
            {earnResult.isUnderMinimum && (
              <Badge colorScheme="red" fontSize="2xs">
                Under Min
              </Badge>
            )}
          </HStack>

          <Flex align="baseline" gap={2}>
            <Text fontSize="2xl" fontWeight="extrabold" color="teal.600" fontFamily="mono">
              +{earnResult.coins.toLocaleString("en-IN")}
            </Text>
            <Text fontSize="xs" color="gray.500">coins</Text>
          </Flex>

          <Text fontSize="xs" color="gray.600" mt={1}>
            Worth <Text as="strong" color="teal.700">₹{earnResult.rupeeValue.toFixed(2)}</Text> in platform discount value.
          </Text>

          {earnResult.isUnderMinimum && (
            <Text fontSize="2xs" color="red.600" mt={2}>
              * Booking is below minimum eligible ₹{(minEligiblePaise / 100).toLocaleString("en-IN")}.
            </Text>
          )}
          {earnResult.isCapped && (
            <Text fontSize="2xs" color="purple.600" mt={2}>
              * Earning ceiling applied: maximum {maxCoinsPerBooking?.toLocaleString("en-IN")} coins per booking.
            </Text>
          )}
        </Box>

        {/* Customer Redemption Outcome */}
        <Box bg="white" p={4} borderRadius="lg" border="1px solid" borderColor="teal.100">
          <HStack spacing={2} mb={2}>
            <Icon as={FaTags} color="orange.500" boxSize={3.5} />
            <Text fontSize="xs" fontWeight="bold" color="gray.700">
              Checkout Redemption Limit ({maxRedemptionPct}%)
            </Text>
          </HStack>

          <Flex align="baseline" gap={2}>
            <Text fontSize="2xl" fontWeight="extrabold" color="orange.600" fontFamily="mono">
              {redeemResult.maxCoinsAllowed.toLocaleString("en-IN")}
            </Text>
            <Text fontSize="xs" color="gray.500">coins max</Text>
          </Flex>

          <Text fontSize="xs" color="gray.600" mt={1}>
            Customer can save up to <Text as="strong" color="orange.700">₹{(redeemResult.maxCoinsAllowed / 100).toFixed(2)}</Text> ({maxRedemptionPct}% of bill).
          </Text>

          <HStack spacing={1.5} mt={2}>
            <Icon as={FaShieldAlt} color="gray.400" boxSize={3} />
            <Text fontSize="2xs" color="gray.500">
              Guarantees platform receives at least {100 - maxRedemptionPct}% in real fiat payment.
            </Text>
          </HStack>
        </Box>
      </SimpleGrid>
    </Box>
  );
}

RateSimulatorCard.propTypes = {
  rewardRateBps: PropTypes.number.isRequired,
  minEligiblePaise: PropTypes.number,
  maxCoinsPerBooking: PropTypes.number,
  maxRedemptionPct: PropTypes.number.isRequired,
};
