import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Flex,
  Text,
  Badge,
  HStack,
  VStack,
  SimpleGrid,
  Button,
  Spinner,
  Alert,
  AlertIcon,
  Divider,
  Icon,
} from "@chakra-ui/react";
import {
  FaBalanceScale,
  FaCheckCircle,
  FaExclamationTriangle,
  FaSyncAlt,
  FaWallet,
  FaHistory,
  FaShieldAlt,
} from "react-icons/fa";
import { getRewardReconciliation } from "../../../../api/rewards";
import { formatISTDateTime } from "../rewardsHelpers";
import { paiseToRupees } from "../utils/money";

export default function ReconciliationTab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAudit = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getRewardReconciliation();
      setData(res?.result || res || null);
    } catch (err) {
      console.error("[ReconciliationTab] audit fetch error:", err);
      setError(err?.message || "Failed to load reconciliation audit");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAudit();
  }, [loadAudit]);

  const recon = data?.reconciliation || {};
  const wallets = data?.wallets || {};
  const discrepancy = recon.discrepancy ?? (data?.outstandingCoins != null && recon.ledgerNet != null ? data.outstandingCoins - recon.ledgerNet : 0);
  const isBalanced = discrepancy === 0;

  return (
    <VStack spacing={6} align="stretch">
      {/* Top Audit Banner */}
      <Box p={5} bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm">
        <Flex justify="space-between" align="center" flexWrap="wrap" gap={3}>
          <HStack spacing={3}>
            <Flex
              boxSize="38px"
              borderRadius="lg"
              bg={isBalanced ? "green.500" : "red.500"}
              color="white"
              align="center"
              justify="center"
            >
              <Icon as={isBalanced ? FaCheckCircle : FaExclamationTriangle} boxSize={5} />
            </Flex>
            <Box>
              <HStack spacing={2}>
                <Text fontSize="md" fontWeight="bold" color="gray.800">
                  Automated Rewards Ledger Reconciliation
                </Text>
                <Badge colorScheme={isBalanced ? "green" : "red"} fontSize="xs" px={2.5} py={0.5} borderRadius="full">
                  {isBalanced ? "Zero Discrepancy (100% Balanced)" : "Variance Detected"}
                </Badge>
              </HStack>
              <Text fontSize="xs" color="gray.500">
                Formula: Spendable + Reserved = (Earned + Restored) − (Redeemed + Expired + Reversed)
              </Text>
            </Box>
          </HStack>

          <Button
            size="sm"
            colorScheme="teal"
            variant="outline"
            leftIcon={<Icon as={FaSyncAlt} />}
            onClick={loadAudit}
            isLoading={loading}
          >
            Re-Audit Ledger
          </Button>
        </Flex>

        {recon.auditedAt && (
          <Text fontSize="2xs" color="gray.400" mt={2}>
            Last verified: {formatISTDateTime(recon.auditedAt)}
          </Text>
        )}
      </Box>

      {loading && !data ? (
        <Flex p={10} justify="center" align="center">
          <Spinner color="teal.500" size="lg" />
          <Text ml={3} fontSize="sm" color="gray.500">
            Auditing active wallets against immutable ledger...
          </Text>
        </Flex>
      ) : error ? (
        <Alert status="error" borderRadius="md">
          <AlertIcon />
          <Text fontSize="xs">{error}</Text>
        </Alert>
      ) : (
        <>
          {/* Main Reconciliation Comparison Grid */}
          <SimpleGrid columns={{ base: 1, md: 3 }} spacing={6}>
            {/* Column 1: Customer Wallets (Aggregated) */}
            <Box p={5} bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm">
              <HStack spacing={2} mb={3}>
                <Icon as={FaWallet} color="teal.500" boxSize={4} />
                <Text fontSize="sm" fontWeight="bold" color="gray.800">
                  Wallet Holdings (State)
                </Text>
              </HStack>

              <VStack spacing={2.5} align="stretch">
                <Flex justify="space-between">
                  <Text fontSize="xs" color="gray.600">Available / Spendable:</Text>
                  <Text fontSize="xs" fontWeight="bold" color="teal.600" fontFamily="mono">
                    {Number(recon.walletSpendable ?? wallets.available ?? 0).toLocaleString("en-IN")}
                  </Text>
                </Flex>

                <Flex justify="space-between">
                  <Text fontSize="xs" color="gray.600">Reserved (Checkout Hold):</Text>
                  <Text fontSize="xs" fontWeight="bold" color="orange.600" fontFamily="mono">
                    {Number(recon.walletReserved ?? wallets.reserved ?? 0).toLocaleString("en-IN")}
                  </Text>
                </Flex>

                <Divider />

                <Flex justify="space-between" align="baseline">
                  <Text fontSize="xs" fontWeight="bold" color="gray.800">Total System Balance:</Text>
                  <Box textAlign="right">
                    <Text fontSize="md" fontWeight="extrabold" color="teal.700" fontFamily="mono">
                      {Number(recon.walletTotal ?? (wallets.available || 0) + (wallets.reserved || 0)).toLocaleString("en-IN")}
                    </Text>
                    <Text fontSize="3xs" color="gray.500">
                      {paiseToRupees(recon.walletTotal ?? (wallets.available || 0) + (wallets.reserved || 0))} liability
                    </Text>
                  </Box>
                </Flex>
              </VStack>
            </Box>

            {/* Column 2: Ledger Transactions Net */}
            <Box p={5} bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm">
              <HStack spacing={2} mb={3}>
                <Icon as={FaHistory} color="blue.500" boxSize={4} />
                <Text fontSize="sm" fontWeight="bold" color="gray.800">
                  Immutable Ledger (Events)
                </Text>
              </HStack>

              <VStack spacing={1.5} align="stretch">
                <Flex justify="space-between">
                  <Text fontSize="xs" color="gray.600">(+) EARN Accruals:</Text>
                  <Text fontSize="xs" fontWeight="bold" color="green.600" fontFamily="mono">
                    +{Number(recon.earn || 0).toLocaleString("en-IN")}
                  </Text>
                </Flex>

                <Flex justify="space-between">
                  <Text fontSize="xs" color="gray.600">(+) RESTORE (Refunds):</Text>
                  <Text fontSize="xs" fontWeight="bold" color="green.600" fontFamily="mono">
                    +{Number(recon.restore || 0).toLocaleString("en-IN")}
                  </Text>
                </Flex>

                <Flex justify="space-between">
                  <Text fontSize="xs" color="gray.600">(-) REDEEM Discounts:</Text>
                  <Text fontSize="xs" fontWeight="bold" color="red.500" fontFamily="mono">
                    -{Number(recon.redeem || 0).toLocaleString("en-IN")}
                  </Text>
                </Flex>

                <Flex justify="space-between">
                  <Text fontSize="xs" color="gray.600">(-) EXPIRE Lots:</Text>
                  <Text fontSize="xs" fontWeight="bold" color="gray.500" fontFamily="mono">
                    -{Number(recon.expire || 0).toLocaleString("en-IN")}
                  </Text>
                </Flex>

                <Flex justify="space-between">
                  <Text fontSize="xs" color="gray.600">(-) REVERSAL Adjustments:</Text>
                  <Text fontSize="xs" fontWeight="bold" color="red.500" fontFamily="mono">
                    -{Number(recon.reversal || 0).toLocaleString("en-IN")}
                  </Text>
                </Flex>

                <Divider />

                <Flex justify="space-between" align="baseline">
                  <Text fontSize="xs" fontWeight="bold" color="gray.800">Net Ledger Sum:</Text>
                  <Box textAlign="right">
                    <Text fontSize="md" fontWeight="extrabold" color="blue.700" fontFamily="mono">
                      {Number(recon.ledgerNet || 0).toLocaleString("en-IN")}
                    </Text>
                    <Text fontSize="3xs" color="gray.500">coins</Text>
                  </Box>
                </Flex>
              </VStack>
            </Box>

            {/* Column 3: Variance & Audit Status */}
            <Box
              p={5}
              bg={isBalanced ? "green.50" : "red.50"}
              borderRadius="xl"
              border="1px solid"
              borderColor={isBalanced ? "green.200" : "red.200"}
              boxShadow="sm"
            >
              <HStack spacing={2} mb={3}>
                <Icon as={FaBalanceScale} color={isBalanced ? "green.600" : "red.600"} boxSize={4} />
                <Text fontSize="sm" fontWeight="bold" color={isBalanced ? "green.900" : "red.900"}>
                  Audit Variance
                </Text>
              </HStack>

              <VStack spacing={3} align="stretch">
                <Box textAlign="center" py={2}>
                  <Text fontSize="2xs" color="gray.500" fontWeight="semibold">
                    DISCREPANCY (Wallet − Ledger)
                  </Text>
                  <Text
                    fontSize="3xl"
                    fontWeight="extrabold"
                    color={isBalanced ? "green.600" : "red.600"}
                    fontFamily="mono"
                  >
                    {discrepancy.toLocaleString("en-IN")}
                  </Text>
                  <Text fontSize="xs" color={isBalanced ? "green.700" : "red.700"} fontWeight="bold">
                    {isBalanced ? "Zero coins drift. Perfectly matched." : "Discrepancy requires investigation."}
                  </Text>
                </Box>

                <Divider />

                <HStack spacing={2}>
                  <Icon as={FaShieldAlt} color="gray.400" boxSize={3.5} />
                  <Text fontSize="2xs" color="gray.600">
                    Guaranteed integer arithmetic prevents floating point drift across millions of transactions.
                  </Text>
                </HStack>
              </VStack>
            </Box>
          </SimpleGrid>
        </>
      )}
    </VStack>
  );
}
