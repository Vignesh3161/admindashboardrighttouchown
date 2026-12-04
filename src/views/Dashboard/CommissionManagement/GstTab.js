import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  AlertDescription,
  AlertIcon,
  Badge,
  Box,
  Button,
  HStack,
  Icon,
  SimpleGrid,
  Spinner,
  Stat,
  StatLabel,
  StatNumber,
  Text,
  VStack,
  useColorModeValue,
} from "@chakra-ui/react";
import {
  FaFileInvoiceDollar,
  FaPercent,
  FaReceipt,
  FaSyncAlt,
  FaUndoAlt,
} from "react-icons/fa";
import { ConfirmDialog } from "components/common";
import { useAppToast } from "components/feedback";
import { getGstSetting, resetGstSetting } from "api/settings";
import GstSettingsModal from "components/Settings/GstSettingsModal";

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function GstTab() {
  const toast = useAppToast();
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const mutedBg = useColorModeValue("gray.50", "gray.850");

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [setting, setSetting] = useState(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const loadSetting = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const { data, error } = await getGstSetting();
      if (error) {
        setErrorMsg(error);
        setSetting(null);
        return;
      }
      setSetting(data?.result || null);
    } catch (err) {
      setErrorMsg(err?.message || "Failed to load GST settings.");
      setSetting(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSetting();
  }, [loadSetting]);

  const rate = Number(setting?.gstPercentage ?? 0);
  const safeRate = Number.isFinite(rate) ? rate : 0;
  const currentModel = setting?.gstModel || "inclusive_v3";
  const exclusive = currentModel === "exclusive_v4";
  const defaultRate = Number(setting?.defaults?.gstPercentage ?? 0);
  const defaultModel = setting?.defaults?.gstModel || "inclusive_v3";
  const commissionGstRate = Number(setting?.commissionGstPercentage ?? 18);
  const defaultCommissionGstRate = Number(
    setting?.defaults?.commissionGstPercentage ?? 18
  );
  const tcsRate = Number(setting?.tcsPercentage ?? 1);
  const defaultTcsRate = Number(setting?.defaults?.tcsPercentage ?? 1);
  const tcsOn = setting?.tcsEnabled !== false;
  const defaultTcsOn = setting?.defaults?.tcsEnabled !== false;
  const isDefault =
    safeRate === defaultRate &&
    currentModel === defaultModel &&
    commissionGstRate === defaultCommissionGstRate &&
    tcsRate === defaultTcsRate &&
    tcsOn === defaultTcsOn;

  const example = (() => {
    if (!Number.isFinite(safeRate) || safeRate <= 0) return null;
    if (exclusive) {
      const base = 2000;
      const gst = Math.round(base * safeRate) / 100;
      return { base, gst, total: base + gst };
    }
    const pricePaise = 100000;
    const basePaise = Math.round((pricePaise * 100) / (100 + safeRate));
    return {
      price: pricePaise / 100,
      base: basePaise / 100,
      gst: (pricePaise - basePaise) / 100,
    };
  })();

  const handleReset = async () => {
    setIsResetting(true);
    try {
      const { data, error } = await resetGstSetting();
      if (error) {
        toast.error(error, { title: "GST reset failed", duration: 4000 });
        return;
      }
      setSetting(data?.result || null);
      toast({
        title: "GST reset to default",
        description: "Changes apply to new bookings only.",
        status: "success",
        duration: 3000,
      });
      setIsResetOpen(false);
    } catch (err) {
      toast.error(err?.message || "Failed to reset GST setting.", {
        title: "GST reset failed",
        duration: 4000,
      });
    } finally {
      setIsResetting(false);
    }
  };

  if (loading) {
    return (
      <Box
        p={10}
        borderRadius="18px"
        bg={cardBg}
        border="1px solid"
        borderColor={borderColor}
        textAlign="center"
      >
        <Spinner />
      </Box>
    );
  }

  return (
    <VStack align="stretch" spacing={5}>
      {errorMsg && (
        <Alert status="error" borderRadius="12px">
          <AlertIcon />
          <AlertDescription fontSize="sm">{errorMsg}</AlertDescription>
        </Alert>
      )}

      <Box
        p={{ base: 4, md: 6 }}
        borderRadius="18px"
        bg={cardBg}
        border="1px solid"
        borderColor={borderColor}
        boxShadow="sm"
      >
        <HStack justify="space-between" align="flex-start" flexWrap="wrap" gap={3}>
          <HStack spacing={3} align="flex-start">
            <Box
              boxSize="44px"
              borderRadius="12px"
              bg="teal.50"
              color="teal.600"
              display="flex"
              alignItems="center"
              justifyContent="center"
            >
              <Icon as={FaPercent} boxSize={5} />
            </Box>
            <Box>
              <HStack spacing={2}>
                <Text fontSize="md" fontWeight="800">
                  Global GST configuration
                </Text>
                <Badge
                  colorScheme={isDefault ? "gray" : "teal"}
                  variant="subtle"
                  fontSize="3xs"
                >
                  {isDefault ? "DEFAULT" : "CUSTOM"}
                </Badge>
              </HStack>
              <Text fontSize="xs" color="gray.500">
                {exclusive
                  ? "v4 exclusive: owner prices are ex-GST; GST, commission GST and TCS are applied on top."
                  : "v3 inclusive: the owner-entered price is the customer-facing total."}
              </Text>
            </Box>
          </HStack>

          <HStack spacing={2}>
            <Button
              size="sm"
              variant="outline"
              borderRadius="10px"
              leftIcon={<FaSyncAlt />}
              onClick={loadSetting}
            >
              Refresh
            </Button>
            <Button
              size="sm"
              colorScheme="teal"
              borderRadius="10px"
              leftIcon={<FaFileInvoiceDollar />}
              onClick={() => setIsEditOpen(true)}
            >
              Edit GST settings
            </Button>
            <Button
              size="sm"
              variant="outline"
              colorScheme="red"
              borderRadius="10px"
              leftIcon={<FaUndoAlt />}
              onClick={() => setIsResetOpen(true)}
              isDisabled={isDefault}
            >
              Reset to default
            </Button>
          </HStack>
        </HStack>

        <SimpleGrid columns={{ base: 1, sm: 3 }} spacing={4} mt={5}>
          <Box p={4} borderRadius="14px" bg={mutedBg} border="1px solid" borderColor={borderColor}>
            <Text fontSize="2xs" color="gray.500" fontWeight="700" textTransform="uppercase">
              Current rate
            </Text>
            <Text fontSize="3xl" fontWeight="900" color="teal.600">
              {safeRate}%
            </Text>
          </Box>
          <Box p={4} borderRadius="14px" bg={mutedBg} border="1px solid" borderColor={borderColor}>
            <Text fontSize="2xs" color="gray.500" fontWeight="700" textTransform="uppercase">
              Pricing model
            </Text>
            <Text fontSize="lg" fontWeight="900" mt={1}>
              {exclusive ? "Exclusive v4" : "Inclusive v3"}
            </Text>
            <Text fontSize="2xs" color="gray.500">
              {exclusive
                ? `Commission GST ${commissionGstRate}% · TCS ${tcsOn ? `${tcsRate}%` : "off"}`
                : "Commission GST and TCS apply to exclusive v4 only."}
            </Text>
          </Box>
          <Box p={4} borderRadius="14px" bg={mutedBg} border="1px solid" borderColor={borderColor}>
            <Text fontSize="2xs" color="gray.500" fontWeight="700" textTransform="uppercase">
              Last updated
            </Text>
            <Text fontSize="sm" fontWeight="700" mt={2}>
              {formatDate(setting?.lastUpdatedAt)}
            </Text>
            <Text fontSize="2xs" color="gray.500">
              {setting?.updatedByRole || "—"}
            </Text>
          </Box>
        </SimpleGrid>

        {example && (
          <Alert status="info" borderRadius="12px" mt={5}>
            <AlertIcon />
            <AlertDescription fontSize="xs">
              {exclusive
                ? `At ${safeRate}%: ₹${example.base.toFixed(0)} base + ₹${example.gst.toFixed(2)} GST = ₹${example.total.toFixed(2)} customer total.`
                : `At ${safeRate}%, a ₹${example.price.toFixed(0)} customer price contains ₹${example.gst.toFixed(2)} GST and a ₹${example.base.toFixed(2)} ex-GST base.`}
            </AlertDescription>
          </Alert>
        )}

        <Alert status="warning" borderRadius="12px" mt={3}>
          <AlertIcon />
          <AlertDescription fontSize="xs">
            Changes apply to new bookings only. Existing bookings keep the GST
            rate snapshotted when they were created.
          </AlertDescription>
        </Alert>
      </Box>

      <Box
        p={{ base: 4, md: 5 }}
        borderRadius="18px"
        bg={cardBg}
        border="1px solid"
        borderColor={borderColor}
        boxShadow="sm"
      >
        <HStack spacing={2.5} mb={3}>
          <Icon as={FaReceipt} color="teal.500" />
          <Text fontSize="sm" fontWeight="800">
            How GST is applied
          </Text>
        </HStack>
        <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
          <Box p={3.5} borderRadius="12px" bg={mutedBg}>
            <Stat>
              <StatLabel fontSize="2xs" color="gray.500">
                Customer-facing price
              </StatLabel>
              <StatNumber fontSize="md">{exclusive ? "Base + GST" : "Inclusive of GST"}</StatNumber>
            </Stat>
          </Box>
          <Box p={3.5} borderRadius="12px" bg={mutedBg}>
            <Stat>
              <StatLabel fontSize="2xs" color="gray.500">
                GST treatment
              </StatLabel>
              <StatNumber fontSize="md">{exclusive ? "Added on top" : "Extracted, not added"}</StatNumber>
            </Stat>
          </Box>
          <Box p={3.5} borderRadius="12px" bg={mutedBg}>
            <Stat>
              <StatLabel fontSize="2xs" color="gray.500">
                Booking snapshots
              </StatLabel>
              <StatNumber fontSize="md">New bookings only</StatNumber>
            </Stat>
          </Box>
        </SimpleGrid>
      </Box>

      {isEditOpen && (
        <GstSettingsModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          onSuccess={() => {
            loadSetting();
          }}
        />
      )}

      <ConfirmDialog
        isOpen={isResetOpen}
        onClose={() => setIsResetOpen(false)}
        onConfirm={handleReset}
        title="Reset GST to default?"
        description={`This resets the GST model, rate, commission GST and TCS to defaults (${defaultModel === "exclusive_v4" ? "exclusive v4" : "inclusive v3"}, ${defaultRate}%).`}
        impactStatement="Only new bookings will use the reset rate. Existing bookings keep their snapshotted GST."
        confirmLabel="Reset GST"
        confirmColorScheme="red"
        isLoading={isResetting}
      />
    </VStack>
  );
}
