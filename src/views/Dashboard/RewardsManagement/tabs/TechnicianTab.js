import React from "react";
import PropTypes from "prop-types";
import {
  Box,
  Flex,
  SimpleGrid,
  FormControl,
  FormLabel,
  FormHelperText,
  Input,
  Switch,
  Text,
  VStack,
  HStack,
  Divider,
  Icon,
  Alert,
  AlertIcon,
  AlertDescription,
} from "@chakra-ui/react";
import { FaUserCheck, FaStar, FaTrophy, FaCalendarCheck } from "react-icons/fa";
import { paiseToRupees } from "../utils/money";

export default function TechnicianTab({ form, updateTechField }) {
  const tech = form.technicianRewards || {};

  return (
    <VStack spacing={6} align="stretch">
      {/* Header Info */}
      <Box p={4} borderRadius="xl" bg="teal.50" border="1px solid" borderColor="teal.200">
        <HStack justify="space-between" align="center" flexWrap="wrap" gap={3}>
          <HStack spacing={3}>
            <Flex boxSize="36px" borderRadius="lg" bg="teal.600" color="white" align="center" justify="center">
              <Icon as={FaTrophy} boxSize={5} />
            </Flex>
            <Box>
              <Text fontSize="md" fontWeight="bold" color="teal.900">
                Technician Reward & Incentive Governance
              </Text>
              <Text fontSize="xs" color="teal.700">
                Automated performance bonuses for punctuality, 5-star customer ratings, weekly milestones, and streak bonuses.
              </Text>
            </Box>
          </HStack>
          <FormControl display="flex" alignItems="center" w="auto">
            <FormLabel htmlFor="tech-rewards-master" mb="0" fontSize="xs" fontWeight="bold" mr={2}>
              Enable Tech Rewards:
            </FormLabel>
            <Switch
              id="tech-rewards-master"
              colorScheme="teal"
              isChecked={Boolean(tech.enabled)}
              onChange={(e) => updateTechField("enabled", e.target.checked)}
            />
          </FormControl>
        </HStack>
      </Box>

      {/* Notice on Settlement */}
      <Alert status="info" borderRadius="md" size="sm">
        <AlertIcon />
        <AlertDescription fontSize="xs">
          Technician reward incentives convert to partner earnings at {tech.coinsPerRupee || 100} coins = ₹1.00 and settle directly into the Partner Payout Pipeline upon automated verification.
        </AlertDescription>
      </Alert>

      {/* 4 Incentive Cards Grid */}
      <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6}>
        {/* Rule 1: On-Time Arrival */}
        <Box p={5} bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm">
          <Flex justify="space-between" align="center" mb={3}>
            <HStack spacing={2.5}>
              <Flex boxSize="32px" borderRadius="md" bg="blue.50" color="blue.600" align="center" justify="center">
                <Icon as={FaCalendarCheck} boxSize={4} />
              </Flex>
              <Box>
                <Text fontSize="sm" fontWeight="bold" color="gray.800">
                  Punctuality & On-Time Arrival
                </Text>
                <Text fontSize="3xs" color="gray.500">
                  Awarded when arrival timestamp matches scheduled slot
                </Text>
              </Box>
            </HStack>
            <Switch
              size="sm"
              colorScheme="teal"
              isChecked={Boolean(tech.onTimeArrivalEnabled)}
              onChange={(e) => updateTechField("onTimeArrivalEnabled", e.target.checked)}
            />
          </Flex>
          <Divider mb={4} />
          <FormControl>
            <FormLabel fontSize="xs" fontWeight="bold">
              Bonus Reward (Coins):
            </FormLabel>
            <Input
              size="sm"
              type="number"
              value={tech.onTimeArrivalBonusCoins ?? 50}
              onChange={(e) => updateTechField("onTimeArrivalBonusCoins", Number(e.target.value))}
              fontFamily="mono"
            />
            <FormHelperText fontSize="2xs">
              e.g., 50 coins ({paiseToRupees(tech.onTimeArrivalBonusCoins ?? 50)}) credited per punctual arrival.
            </FormHelperText>
          </FormControl>
        </Box>

        {/* Rule 2: 5-Star Rating */}
        <Box p={5} bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm">
          <Flex justify="space-between" align="center" mb={3}>
            <HStack spacing={2.5}>
              <Flex boxSize="32px" borderRadius="md" bg="yellow.50" color="yellow.600" align="center" justify="center">
                <Icon as={FaStar} boxSize={4} />
              </Flex>
              <Box>
                <Text fontSize="sm" fontWeight="bold" color="gray.800">
                  5-Star Customer Rating
                </Text>
                <Text fontSize="3xs" color="gray.500">
                  Awarded when a customer submits a 5-star review
                </Text>
              </Box>
            </HStack>
            <Switch
              size="sm"
              colorScheme="teal"
              isChecked={Boolean(tech.fiveStarRatingEnabled)}
              onChange={(e) => updateTechField("fiveStarRatingEnabled", e.target.checked)}
            />
          </Flex>
          <Divider mb={4} />
          <FormControl>
            <FormLabel fontSize="xs" fontWeight="bold">
              Bonus Reward (Coins):
            </FormLabel>
            <Input
              size="sm"
              type="number"
              value={tech.fiveStarRatingBonusCoins ?? 100}
              onChange={(e) => updateTechField("fiveStarRatingBonusCoins", Number(e.target.value))}
              fontFamily="mono"
            />
            <FormHelperText fontSize="2xs">
              e.g., 100 coins ({paiseToRupees(tech.fiveStarRatingBonusCoins ?? 100)}) per 5-star customer rating.
            </FormHelperText>
          </FormControl>
        </Box>

        {/* Rule 3: Weekly Volume Milestone */}
        <Box p={5} bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm">
          <Flex justify="space-between" align="center" mb={3}>
            <HStack spacing={2.5}>
              <Flex boxSize="32px" borderRadius="md" bg="purple.50" color="purple.600" align="center" justify="center">
                <Icon as={FaTrophy} boxSize={4} />
              </Flex>
              <Box>
                <Text fontSize="sm" fontWeight="bold" color="gray.800">
                  Weekly Booking Target Milestone
                </Text>
                <Text fontSize="3xs" color="gray.500">
                  Bonus unlocked when reaching weekly job threshold
                </Text>
              </Box>
            </HStack>
            <Switch
              size="sm"
              colorScheme="teal"
              isChecked={Boolean(tech.weeklyMilestoneEnabled)}
              onChange={(e) => updateTechField("weeklyMilestoneEnabled", e.target.checked)}
            />
          </Flex>
          <Divider mb={4} />
          <SimpleGrid columns={2} spacing={3}>
            <FormControl>
              <FormLabel fontSize="xs" fontWeight="bold">
                Target Jobs / Week:
              </FormLabel>
              <Input
                size="sm"
                type="number"
                value={tech.weeklyMilestoneThresholdJobs ?? 20}
                onChange={(e) => updateTechField("weeklyMilestoneThresholdJobs", Number(e.target.value))}
                fontFamily="mono"
              />
            </FormControl>
            <FormControl>
              <FormLabel fontSize="xs" fontWeight="bold">
                Bonus Coins:
              </FormLabel>
              <Input
                size="sm"
                type="number"
                value={tech.weeklyMilestoneBonusCoins ?? 500}
                onChange={(e) => updateTechField("weeklyMilestoneBonusCoins", Number(e.target.value))}
                fontFamily="mono"
              />
            </FormControl>
          </SimpleGrid>
          <FormHelperText fontSize="2xs" mt={2}>
            e.g., {tech.weeklyMilestoneThresholdJobs || 20} completed jobs/week awards {tech.weeklyMilestoneBonusCoins || 500} bonus coins ({paiseToRupees(tech.weeklyMilestoneBonusCoins || 500)}).
          </FormHelperText>
        </Box>

        {/* Rule 4: Zero-Cancellation Streak */}
        <Box p={5} bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm">
          <Flex justify="space-between" align="center" mb={3}>
            <HStack spacing={2.5}>
              <Flex boxSize="32px" borderRadius="md" bg="green.50" color="green.600" align="center" justify="center">
                <Icon as={FaUserCheck} boxSize={4} />
              </Flex>
              <Box>
                <Text fontSize="sm" fontWeight="bold" color="gray.800">
                  Zero-Cancellation Reliability Streak
                </Text>
                <Text fontSize="3xs" color="gray.500">
                  Continuous days with zero technician-initiated drops
                </Text>
              </Box>
            </HStack>
            <Switch
              size="sm"
              colorScheme="teal"
              isChecked={Boolean(tech.zeroCancellationStreakEnabled)}
              onChange={(e) => updateTechField("zeroCancellationStreakEnabled", e.target.checked)}
            />
          </Flex>
          <Divider mb={4} />
          <SimpleGrid columns={2} spacing={3}>
            <FormControl>
              <FormLabel fontSize="xs" fontWeight="bold">
                Streak Days:
              </FormLabel>
              <Input
                size="sm"
                type="number"
                value={tech.zeroCancellationStreakDays ?? 7}
                onChange={(e) => updateTechField("zeroCancellationStreakDays", Number(e.target.value))}
                fontFamily="mono"
              />
            </FormControl>
            <FormControl>
              <FormLabel fontSize="xs" fontWeight="bold">
                Bonus Coins:
              </FormLabel>
              <Input
                size="sm"
                type="number"
                value={tech.zeroCancellationStreakBonusCoins ?? 250}
                onChange={(e) => updateTechField("zeroCancellationStreakBonusCoins", Number(e.target.value))}
                fontFamily="mono"
              />
            </FormControl>
          </SimpleGrid>
          <FormHelperText fontSize="2xs" mt={2}>
            e.g., {tech.zeroCancellationStreakDays || 7} consecutive active days without drops earns {tech.zeroCancellationStreakBonusCoins || 250} coins.
          </FormHelperText>
        </Box>
      </SimpleGrid>
    </VStack>
  );
}

TechnicianTab.propTypes = {
  form: PropTypes.object.isRequired,
  updateTechField: PropTypes.func.isRequired,
};
