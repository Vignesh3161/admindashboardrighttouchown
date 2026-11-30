import React, { useState, useEffect, useCallback } from "react";
import {
  Box,
  Flex,
  Text,
  Badge,
  HStack,
  VStack,
  SimpleGrid,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Button,
  Icon,
  Alert,
  AlertIcon,
} from "@chakra-ui/react";
import {
  FaSlidersH,
  FaCogs,
  FaWallet,
  FaTrophy,
  FaBook,
  FaBalanceScale,
  FaCoins,
  FaShieldAlt,
  FaSyncAlt,
  FaExclamationCircle,
} from "react-icons/fa";

import PolicyTab from "./tabs/PolicyTab";
import ServicesTab from "./tabs/ServicesTab";
import WalletsTab from "./tabs/WalletsTab";
import TechnicianTab from "./tabs/TechnicianTab";
import LedgerTab from "./tabs/LedgerTab";
import ReconciliationTab from "./tabs/ReconciliationTab";
import FormActionBar from "./components/FormActionBar";
import ConfirmDialog from "../../../components/common/ConfirmDialog";
import { useRewardPolicy } from "./hooks/useRewardPolicy";
import { getRewardMetrics } from "../../../api/rewards";
import { formatKpiNumber } from "./rewardsHelpers";
import { paiseToRupees, bpsToPercent } from "./utils/money";

export default function RewardsManagement() {
  const [tabIndex, setTabIndex] = useState(0);
  const [metrics, setMetrics] = useState(null);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [metricsError, setMetricsError] = useState(null);

  const {
    loading: policyLoading,
    saving,
    error: policyError,
    policyData,
    policyHistory,
    form,
    updateField,
    updateTechField,
    resetForm,
    isDirty,
    confirmModalOpen,
    setConfirmModalOpen,
    handleSaveConfirmed,
    reloadPolicy,
  } = useRewardPolicy();

  const loadMetrics = useCallback(async () => {
    try {
      setMetricsLoading(true);
      setMetricsError(null);
      const res = await getRewardMetrics();
      setMetrics(res?.result || null);
    } catch (err) {
      console.error("[RewardsManagement] metrics error:", err);
      setMetricsError(err?.message || "Failed to load metrics");
    } finally {
      setMetricsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const handleRefreshAll = () => {
    reloadPolicy();
    loadMetrics();
  };

  const outstandingCoins =
    metrics?.outstandingCoins ??
    (metrics?.wallets?.available || 0) + (metrics?.wallets?.reserved || 0);

  const liabilityPaise = metrics?.liabilityPaise ?? outstandingCoins;
  const expiredCoins = metrics?.expiredCoins ?? metrics?.liability?.wallets?.expired ?? 0;
  const lifetimeRedeemed = metrics?.liability?.lifetimeRedeemedCoins ?? 0;
  const totalWallets = metrics?.wallets?.wallets ?? 0;

  return (
    <Box pt={{ base: "120px", md: "75px" }} px={{ base: 4, md: 6 }} pb={12}>
      <VStack spacing={6} align="stretch">
        {/* Header Title & Actions */}
        <Flex
          direction={{ base: "column", sm: "row" }}
          justify="space-between"
          align={{ base: "flex-start", sm: "center" }}
          gap={4}
        >
          <Box>
            <HStack spacing={2.5}>
              <Text fontSize="2xl" fontWeight="extrabold" color="gray.800">
                Rewards & Loyalty Hub
              </Text>
              <Badge colorScheme="teal" fontSize="xs" px={2.5} py={0.5} borderRadius="full">
                Promotional Engine
              </Badge>
            </HStack>
            <Text fontSize="sm" color="gray.500" mt={1}>
              Unified control for customer coin accruals, service eligibility, wallet liabilities, and partner incentives.
            </Text>
          </Box>

          <HStack spacing={3}>
            <Button
              size="sm"
              variant="outline"
              colorScheme="teal"
              leftIcon={<Icon as={FaSyncAlt} />}
              onClick={handleRefreshAll}
              isLoading={metricsLoading || policyLoading}
            >
              Refresh
            </Button>
          </HStack>
        </Flex>

        {/* Global Error Banner if any */}
        {(metricsError || policyError) && (
          <Alert status="error" borderRadius="xl">
            <AlertIcon />
            <Text fontSize="xs">{metricsError || policyError}</Text>
          </Alert>
        )}

        {/* Executive KPI Overview Cards */}
        <SimpleGrid columns={{ base: 1, sm: 2, md: 4 }} spacing={4}>
          {/* Card 1: Outstanding Liability */}
          <Box
            p={4}
            bg="white"
            borderRadius="xl"
            border="1px solid"
            borderColor="teal.200"
            boxShadow="sm"
          >
            <Flex justify="space-between" align="center" mb={1}>
              <Text fontSize="2xs" fontWeight="bold" color="teal.700" textTransform="uppercase">
                Outstanding Liability
              </Text>
              <Icon as={FaCoins} color="teal.500" boxSize={3.5} />
            </Flex>
            <Text fontSize="2xl" fontWeight="extrabold" color="teal.700" fontFamily="mono">
              {formatKpiNumber(outstandingCoins)}
            </Text>
            <Text fontSize="xs" color="gray.500" mt={0.5}>
              Paise liability: <Text as="strong" color="teal.800">{paiseToRupees(liabilityPaise)}</Text>
            </Text>
          </Box>

          {/* Card 2: Active Wallets */}
          <Box
            p={4}
            bg="white"
            borderRadius="xl"
            border="1px solid"
            borderColor="gray.200"
            boxShadow="sm"
          >
            <Flex justify="space-between" align="center" mb={1}>
              <Text fontSize="2xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                Customer Wallets
              </Text>
              <Icon as={FaWallet} color="blue.500" boxSize={3.5} />
            </Flex>
            <Text fontSize="2xl" fontWeight="extrabold" color="gray.800" fontFamily="mono">
              {formatKpiNumber(totalWallets)}
            </Text>
            <Text fontSize="xs" color="gray.500" mt={0.5}>
              Enrolled customer accounts
            </Text>
          </Box>

          {/* Card 3: Lifetime Redeemed */}
          <Box
            p={4}
            bg="white"
            borderRadius="xl"
            border="1px solid"
            borderColor="gray.200"
            boxShadow="sm"
          >
            <Flex justify="space-between" align="center" mb={1}>
              <Text fontSize="2xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                Lifetime Redeemed
              </Text>
              <Icon as={FaShieldAlt} color="purple.500" boxSize={3.5} />
            </Flex>
            <Text fontSize="2xl" fontWeight="extrabold" color="purple.600" fontFamily="mono">
              {formatKpiNumber(lifetimeRedeemed)}
            </Text>
            <Text fontSize="xs" color="gray.500" mt={0.5}>
              Worth {paiseToRupees(lifetimeRedeemed)} in customer savings
            </Text>
          </Box>

          {/* Card 4: Expired Coins */}
          <Box
            p={4}
            bg="white"
            borderRadius="xl"
            border="1px solid"
            borderColor="gray.200"
            boxShadow="sm"
          >
            <Flex justify="space-between" align="center" mb={1}>
              <Text fontSize="2xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                Expired Lots
              </Text>
              <Icon as={FaExclamationCircle} color="gray.400" boxSize={3.5} />
            </Flex>
            <Text fontSize="2xl" fontWeight="extrabold" color="gray.600" fontFamily="mono">
              {formatKpiNumber(expiredCoins)}
            </Text>
            <Text fontSize="xs" color="gray.500" mt={0.5}>
              Lapsed via FIFO validity window
            </Text>
          </Box>
        </SimpleGrid>

        {/* Tab Navigation */}
        <Tabs
          index={tabIndex}
          onChange={(idx) => setTabIndex(idx)}
          colorScheme="teal"
          variant="enclosed"
          isLazy
        >
          <TabList
            borderBottom="2px solid"
            borderColor="gray.200"
            overflowX="auto"
            py={1}
            sx={{
              "&::-webkit-scrollbar": { height: "4px" },
              "&::-webkit-scrollbar-thumb": { background: "teal.400", borderRadius: "full" },
            }}
          >
            <Tab fontWeight="bold" fontSize="xs">
              <HStack spacing={2}>
                <Icon as={FaSlidersH} />
                <Text>Customer Policy</Text>
              </HStack>
            </Tab>

            <Tab fontWeight="bold" fontSize="xs">
              <HStack spacing={2}>
                <Icon as={FaCogs} />
                <Text>Services Setup</Text>
              </HStack>
            </Tab>

            <Tab fontWeight="bold" fontSize="xs">
              <HStack spacing={2}>
                <Icon as={FaWallet} />
                <Text>Customer Wallets</Text>
              </HStack>
            </Tab>

            <Tab fontWeight="bold" fontSize="xs">
              <HStack spacing={2}>
                <Icon as={FaTrophy} />
                <Text>Technician Incentives</Text>
              </HStack>
            </Tab>

            <Tab fontWeight="bold" fontSize="xs">
              <HStack spacing={2}>
                <Icon as={FaBook} />
                <Text>Audit Ledgers</Text>
              </HStack>
            </Tab>

            <Tab fontWeight="bold" fontSize="xs">
              <HStack spacing={2}>
                <Icon as={FaBalanceScale} />
                <Text>Reconciliation</Text>
              </HStack>
            </Tab>
          </TabList>

          <TabPanels pt={6}>
            {/* Tab 0: Customer Policy & Simulator */}
            <TabPanel p={0}>
              <PolicyTab
                form={form}
                updateField={updateField}
                policyData={policyData}
                policyHistory={policyHistory}
              />
            </TabPanel>

            {/* Tab 1: Catalog Services Setup */}
            <TabPanel p={0}>
              <ServicesTab form={form} updateField={updateField} />
            </TabPanel>

            {/* Tab 2: Customer Wallets Directory */}
            <TabPanel p={0}>
              <WalletsTab />
            </TabPanel>

            {/* Tab 3: Technician Incentives */}
            <TabPanel p={0}>
              <TechnicianTab form={form} updateTechField={updateTechField} />
            </TabPanel>

            {/* Tab 4: Audit Ledgers */}
            <TabPanel p={0}>
              <LedgerTab />
            </TabPanel>

            {/* Tab 5: Financial Reconciliation */}
            <TabPanel p={0}>
              <ReconciliationTab />
            </TabPanel>
          </TabPanels>
        </Tabs>

        {/* Global Floating Unsaved Changes Bar */}
        <FormActionBar
          isDirty={isDirty}
          onReset={resetForm}
          onSave={() => setConfirmModalOpen(true)}
          saving={saving}
        />

        {/* Save Policy Confirmation Dialog */}
        <ConfirmDialog
          isOpen={confirmModalOpen}
          onClose={() => setConfirmModalOpen(false)}
          onConfirm={handleSaveConfirmed}
          title="Publish Reward Policy Revisions"
          description={`You are about to publish a new active reward policy version. All new bookings will accrue coins at ${bpsToPercent(form.rewardRateBps)}% under mode "${form.serviceEligibilityMode}".`}
          impactStatement={`Redemption will be ${form.redemptionEnabled ? "ENABLED" : "DISABLED"} with a ${form.maxRedemptionPct}% maximum bill discount cap.`}
          confirmLabel="Publish Active Policy"
          confirmColorScheme="teal"
          isLoading={saving}
        />
      </VStack>
    </Box>
  );
}
