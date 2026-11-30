// src/components/Scheduling/ScheduleSlotSettingsTab.js
// Global Schedule Slot Settings & Live Preview Tab
// Direct implementation of Postman collection 01b - Schedule Slot Settings:
// - GET  /api/admin/settings/schedule-slots
// - PUT  /api/admin/settings/schedule-slots
// - POST /api/admin/settings/schedule-slots/reset

import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Box,
  Button,
  Flex,
  Text,
  HStack,
  VStack,
  SimpleGrid,
  Icon,
  Badge,
  Center,
  FormControl,
  FormLabel,
  FormHelperText,
  Select,
  NumberInput,
  NumberInputField,
  NumberInputStepper,
  NumberIncrementStepper,
  NumberDecrementStepper,
  Slider,
  SliderTrack,
  SliderFilledTrack,
  SliderThumb,
  Divider,
  Tag,
  TagLabel,
  Tooltip,
  useColorMode,
} from "@chakra-ui/react";
import {
  FaClock,
  FaCalendarAlt,
  FaCheckCircle,
  FaExclamationTriangle,
  FaUndo,
  FaSave,
  FaSlidersH,
  FaSun,
  FaTimes,
} from "react-icons/fa";
import { MdRefresh } from "react-icons/md";
import { useAppToast } from "components/feedback";
import { FormSkeleton, KpiCard, FormSection } from "components/common";
import ConfirmActionModal from "components/common/ConfirmActionModal";
import {
  getScheduleSlotSettings,
  updateScheduleSlotSettings,
  resetScheduleSlotSettings,
} from "api/scheduling";

// Preset configurations for convenience
const PRESET_WINDOWS = [
  { label: "Standard (09:00 – 21:00, 4 Slots)", start: 9, end: 21, count: 4 },
  { label: "Early Bird (08:00 – 20:00, 4 Slots)", start: 8, end: 20, count: 4 },
  { label: "High Density (09:00 – 21:00, 6 Slots)", start: 9, end: 21, count: 6 },
  { label: "Extended Day (08:00 – 22:00, 7 Slots)", start: 8, end: 22, count: 7 },
  { label: "Compact (10:00 – 18:00, 4 Slots)", start: 10, end: 18, count: 4 },
];

const PRESET_DAYS = [
  { label: "3 Days", value: 3 },
  { label: "5 Days (Default)", value: 5 },
  { label: "7 Days (1 Week)", value: 7 },
  { label: "14 Days (2 Weeks)", value: 14 },
  { label: "30 Days (1 Month)", value: 30 },
];

const PERIOD_HEX = {
  teal: "#0D9488",
  orange: "#DD6B20",
  purple: "#805AD5",
  gray: "#4A5568",
};

// Helper: Format hour number (0-23) to 12-hour AM/PM label
const formatHourLabel = (h) => {
  const hourNum = Number(h);
  if (isNaN(hourNum) || hourNum < 0 || hourNum > 23) return `${h}:00`;
  const period = hourNum >= 12 ? "PM" : "AM";
  const h12 = hourNum % 12 === 0 ? 12 : hourNum % 12;
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(h12)}:00 ${period} (${pad(hourNum)}:00)`;
};

// Helper: Format 12-hour time from hour & minute
const format12Time = (h, m = 0) => {
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(h12)}:${pad(m)} ${period}`;
};

export default function ScheduleSlotSettingsTab() {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  // Data states
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [serverConfig, setServerConfig] = useState(null);
  const [serverPreview, setServerPreview] = useState(null);
  const [serverDefaults, setServerDefaults] = useState(null);

  // Form states
  const [scheduleDays, setScheduleDays] = useState(5);
  const [windowStartHour, setWindowStartHour] = useState(9);
  const [windowEndHour, setWindowEndHour] = useState(21);
  const [slotCount, setSlotCount] = useState(4);

  // UI states
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [selectedPreviewDayIndex, setSelectedPreviewDayIndex] = useState(0);

  // Load Settings from API
  const loadSettings = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    const { data, error } = await getScheduleSlotSettings();
    if (!quiet) setLoading(false);

    if (error) {
      toast.error(error, {
        title: "Failed to load schedule slot settings",
        duration: 3500,
        isClosable: true,
      });
      return;
    }

    const res = data?.result ?? data?.data ?? data ?? {};
    const cfg = res.config || {};
    setServerConfig(cfg);
    setServerPreview(res.preview || null);
    setServerDefaults(res.defaults || null);

    if (cfg.scheduleDays != null) setScheduleDays(Number(cfg.scheduleDays));
    if (cfg.windowStartHour != null) setWindowStartHour(Number(cfg.windowStartHour));
    if (cfg.windowEndHour != null) setWindowEndHour(Number(cfg.windowEndHour));
    if (cfg.slotCount != null) setSlotCount(Number(cfg.slotCount));
  }, [toast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // Real-time validation math
  const validation = useMemo(() => {
    const sH = Number(windowStartHour);
    const eH = Number(windowEndHour);
    const sCount = Number(slotCount);
    const sDays = Number(scheduleDays);

    const isValidHours =
      Number.isInteger(sH) &&
      Number.isInteger(eH) &&
      sH >= 0 &&
      sH <= 22 &&
      eH >= 1 &&
      eH <= 23 &&
      eH > sH;
    const windowHours = isValidHours ? eH - sH : 0;
    const windowMinutes = windowHours * 60;

    const isValidSlotCount = Number.isInteger(sCount) && sCount >= 1 && sCount <= 12;
    const isEvenDivision =
      isValidSlotCount && windowMinutes > 0 && windowMinutes % sCount === 0;
    const slotDurationMinutes =
      isValidSlotCount && isEvenDivision ? windowMinutes / sCount : 0;
    const isMinDuration = slotDurationMinutes >= 30;
    const isValidDays = Number.isInteger(sDays) && sDays >= 1 && sDays <= 30;

    const isValid =
      isValidHours &&
      isValidSlotCount &&
      isEvenDivision &&
      isMinDuration &&
      isValidDays;

    let errorReason = "";
    if (!isValidHours) {
      errorReason = "Service window end hour must be strictly greater than start hour.";
    } else if (!isValidSlotCount) {
      errorReason = "Number of slots must be between 1 and 12.";
    } else if (!isEvenDivision) {
      errorReason = `The ${windowHours}-hour window (${windowMinutes} mins) cannot be divided evenly into ${sCount} slots. Each slot must have equal whole minutes.`;
    } else if (!isMinDuration) {
      errorReason = `Each slot would be only ${slotDurationMinutes} mins. Minimum allowed slot length is 30 minutes.`;
    } else if (!isValidDays) {
      errorReason = "Bookable schedule days must be between 1 and 30 days.";
    }

    return {
      isValid,
      errorReason,
      windowHours,
      windowMinutes,
      slotDurationMinutes,
      isValidHours,
      isValidSlotCount,
      isEvenDivision,
      isMinDuration,
      isValidDays,
    };
  }, [windowStartHour, windowEndHour, slotCount, scheduleDays]);

  // Real-time locally computed slot list
  const liveGeneratedSlots = useMemo(() => {
    if (!validation.isValid) return [];
    const slots = [];
    const { slotDurationMinutes } = validation;

    for (let i = 0; i < slotCount; i++) {
      const startMin = windowStartHour * 60 + i * slotDurationMinutes;
      const endMin = startMin + slotDurationMinutes;
      const startH = Math.floor(startMin / 60);
      const startM = startMin % 60;
      const endH = Math.floor(endMin / 60);
      const endM = endMin % 60;

      const pad = (n) => String(n).padStart(2, "0");
      const startTime = `${pad(startH)}:${pad(startM)}`;
      const endTime = `${pad(endH)}:${pad(endM)}`;
      const label = `${format12Time(startH, startM)} – ${format12Time(endH, endM)}`;

      let period = "Day";
      let periodColor = "blue";
      if (startH < 12) {
        period = "Morning";
        periodColor = "teal";
      } else if (startH < 16) {
        period = "Afternoon";
        periodColor = "orange";
      } else if (startH < 20) {
        period = "Evening";
        periodColor = "purple";
      } else {
        period = "Night";
        periodColor = "gray";
      }

      const startPercent = (startMin / (24 * 60)) * 100;
      const widthPercent = (slotDurationMinutes / (24 * 60)) * 100;

      slots.push({
        index: i + 1,
        startTime,
        endTime,
        label,
        durationMinutes: slotDurationMinutes,
        period,
        periodColor,
        startPercent,
        widthPercent,
      });
    }
    return slots;
  }, [validation, windowStartHour, slotCount]);

  // Bookable calendar preview days
  const previewDays = useMemo(() => {
    const days = [];
    const now = new Date();
    const count = Math.max(1, Math.min(scheduleDays, 30));

    for (let i = 0; i < count; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      const isToday = i === 0;
      const isTomorrow = i === 1;
      const weekday = isToday
        ? "Today"
        : isTomorrow
        ? "Tomorrow"
        : d.toLocaleDateString("en-IN", { weekday: "short" });
      const dateText = d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
      });
      const isoDate = d.toISOString().split("T")[0];

      days.push({
        index: i,
        isoDate,
        weekday,
        dateText,
        isToday,
      });
    }
    return days;
  }, [scheduleDays]);

  // Keep selected preview day within range if scheduleDays shrinks
  useEffect(() => {
    if (selectedPreviewDayIndex >= previewDays.length) {
      setSelectedPreviewDayIndex(0);
    }
  }, [previewDays.length, selectedPreviewDayIndex]);

  // Detect whether form has unsaved modifications
  const isDirty = useMemo(() => {
    if (!serverConfig) return false;
    return (
      scheduleDays !== Number(serverConfig.scheduleDays) ||
      windowStartHour !== Number(serverConfig.windowStartHour) ||
      windowEndHour !== Number(serverConfig.windowEndHour) ||
      slotCount !== Number(serverConfig.slotCount)
    );
  }, [serverConfig, scheduleDays, windowStartHour, windowEndHour, slotCount]);

  // Discard local unsaved changes back to saved serverConfig
  const handleDiscardLocalChanges = () => {
    if (!serverConfig) return;
    if (serverConfig.scheduleDays != null)
      setScheduleDays(Number(serverConfig.scheduleDays));
    if (serverConfig.windowStartHour != null)
      setWindowStartHour(Number(serverConfig.windowStartHour));
    if (serverConfig.windowEndHour != null)
      setWindowEndHour(Number(serverConfig.windowEndHour));
    if (serverConfig.slotCount != null)
      setSlotCount(Number(serverConfig.slotCount));
  };

  // Save updated config
  const handleSaveConfig = async () => {
    if (!validation.isValid) {
      toast.error(validation.errorReason, {
        title: "Invalid slot configuration",
        duration: 3500,
        isClosable: true,
      });
      return;
    }

    setSaving(true);
    const payload = {
      scheduleDays: Number(scheduleDays),
      windowStartHour: Number(windowStartHour),
      windowEndHour: Number(windowEndHour),
      slotCount: Number(slotCount),
    };

    const { data, error } = await updateScheduleSlotSettings(payload);
    setSaving(false);

    if (error) {
      toast.error(error, {
        title: "Failed to update schedule slot settings",
        duration: 3500,
        isClosable: true,
      });
      return;
    }

    const res = data?.result ?? data?.data ?? data ?? {};
    setServerConfig(res.config || payload);
    if (res.preview) setServerPreview(res.preview);

    toast({
      title: "Schedule Slot Settings Saved",
      description: `Configured ${scheduleDays} bookable days with ${slotCount} daily slots (${validation.slotDurationMinutes} mins each).`,
      status: "success",
      duration: 3000,
      isClosable: true,
    });
  };

  // Reset to server defaults
  const handleConfirmReset = async () => {
    setIsResetConfirmOpen(false);
    setResetting(true);
    const { data, error } = await resetScheduleSlotSettings();
    setResetting(false);

    if (error) {
      toast.error(error, {
        title: "Failed to reset settings",
        duration: 3500,
        isClosable: true,
      });
      return;
    }

    const res = data?.result ?? data?.data ?? data ?? {};
    const cfg = res.config || {
      scheduleDays: 5,
      windowStartHour: 9,
      windowEndHour: 21,
      slotCount: 4,
    };
    setServerConfig(cfg);
    if (res.preview) setServerPreview(res.preview);

    setScheduleDays(Number(cfg.scheduleDays || 5));
    setWindowStartHour(Number(cfg.windowStartHour || 9));
    setWindowEndHour(Number(cfg.windowEndHour || 21));
    setSlotCount(Number(cfg.slotCount || 4));

    toast({
      title: "Restored Default Slot Settings",
      description:
        "Reset to 5 bookable days, 09:00 - 21:00 operating window, and 4 slots.",
      status: "info",
      duration: 3000,
      isClosable: true,
    });
  };

  // Preset button handler
  const handleApplyPreset = (preset) => {
    setWindowStartHour(preset.start);
    setWindowEndHour(preset.end);
    setSlotCount(preset.count);
  };

  if (loading && !serverConfig) {
    return (
      <Box py={8}>
        <FormSkeleton fields={6} />
      </Box>
    );
  }

  return (
    <Box>
      {/* Header bar */}
      <Flex
        direction={{ base: "column", md: "row" }}
        justify="space-between"
        align={{ base: "stretch", md: "center" }}
        gap={4}
        mb={5}
      >
        <HStack spacing={3} align="flex-start">
          <Flex
            w="40px"
            h="40px"
            borderRadius="10px"
            bg={isDark ? "teal.900" : "teal.50"}
            color={isDark ? "teal.200" : "teal.600"}
            align="center"
            justify="center"
            flexShrink={0}
          >
            <Icon as={FaClock} boxSize={4.5} />
          </Flex>
          <Box>
            <HStack spacing={2} flexWrap="wrap">
              <Text fontSize="lg" fontWeight="800" letterSpacing="-0.02em">
                Scheduled Slots Configuration
              </Text>
              {isDirty ? (
                <Badge
                  colorScheme="orange"
                  variant="subtle"
                  fontSize="2xs"
                  px={2.5}
                  py={0.5}
                  borderRadius="full"
                >
                  Unsaved changes
                </Badge>
              ) : (
                <Badge
                  colorScheme="teal"
                  variant="subtle"
                  fontSize="2xs"
                  px={2.5}
                  py={0.5}
                  borderRadius="full"
                >
                  Synced
                </Badge>
              )}
            </HStack>
            <Text fontSize="xs" color="gray.500" mt={0.5}>
              Configure customer advance booking horizon, daily service hours, and equal slot intervals across all zones.
            </Text>
          </Box>
        </HStack>

        <HStack spacing={2} flexWrap="wrap">
          <Button
            size="sm"
            variant="outline"
            borderRadius="8px"
            leftIcon={<MdRefresh size={16} />}
            onClick={() => loadSettings(false)}
            isLoading={loading}
          >
            Refresh
          </Button>

          {isDirty && (
            <Button
              size="sm"
              variant="ghost"
              colorScheme="gray"
              borderRadius="8px"
              leftIcon={<FaTimes size={11} />}
              onClick={handleDiscardLocalChanges}
            >
              Discard
            </Button>
          )}

          <Button
            size="sm"
            variant="outline"
            colorScheme="orange"
            borderRadius="8px"
            leftIcon={<Icon as={FaUndo} boxSize={3} />}
            onClick={() => setIsResetConfirmOpen(true)}
            isLoading={resetting}
          >
            Reset defaults
          </Button>

          <Button
            size="sm"
            colorScheme="teal"
            borderRadius="8px"
            leftIcon={<Icon as={FaSave} boxSize={3} />}
            onClick={handleSaveConfig}
            isLoading={saving}
            isDisabled={!validation.isValid || !isDirty}
            fontWeight="600"
          >
            Save Slot Settings
          </Button>
        </HStack>
      </Flex>

      {/* 4 Uniform Flat KpiCards */}
      <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} spacing={3.5} mb={6}>
        <KpiCard
          title="Advance Booking Window"
          value={`${scheduleDays} ${scheduleDays === 1 ? "Day" : "Days"}`}
          footnote={`Open up to ${scheduleDays} days ahead`}
          icon={FaCalendarAlt}
          iconBg="teal.50"
          iconColor="teal.600"
        />
        <KpiCard
          title="Daily Service Window"
          value={`${format12Time(windowStartHour)} – ${format12Time(windowEndHour)}`}
          footnote={`${validation.windowHours} operating hours/day`}
          icon={FaSun}
          iconBg="orange.50"
          iconColor="orange.600"
        />
        <KpiCard
          title="Daily Slot Count"
          value={`${slotCount} ${slotCount === 1 ? "Slot" : "Slots"}`}
          footnote="Equal intervals per day"
          icon={FaSlidersH}
          iconBg="purple.50"
          iconColor="purple.600"
        />
        <KpiCard
          title="Slot Interval Duration"
          value={
            validation.slotDurationMinutes > 0
              ? `${validation.slotDurationMinutes} mins`
              : "Invalid"
          }
          footnote={
            validation.slotDurationMinutes >= 60
              ? `${(validation.slotDurationMinutes / 60).toFixed(1).replace(".0", "")} hrs per slot (min 30m)`
              : "Minimum 30 mins required"
          }
          icon={FaClock}
          iconBg="blue.50"
          iconColor="blue.600"
        />
      </SimpleGrid>

      {/* Visual 24-Hour Operating Window Timeline */}
      <Box
        mb={6}
        p={{ base: 4, md: 5 }}
        borderRadius="12px"
        bg={isDark ? "gray.800" : "white"}
        border="1px solid"
        borderColor={isDark ? "gray.700" : "gray.200"}
        boxShadow="0 1px 3px 0 rgba(0, 0, 0, 0.03)"
      >
        <Flex justify="space-between" align="center" mb={3} flexWrap="wrap" gap={2}>
          <Box>
            <Text fontSize="sm" fontWeight="700">
              24-Hour Operating Window &amp; Slot Breakdown
            </Text>
            <Text fontSize="xs" color="gray.500">
              Visual timeline showing active appointment windows versus off-hours across a day.
            </Text>
          </Box>
          <HStack spacing={3} fontSize="2xs" color="gray.500" flexWrap="wrap">
            <HStack spacing={1}>
              <Box w="10px" h="10px" borderRadius="2px" bg={PERIOD_HEX.teal} />
              <Text>Morning</Text>
            </HStack>
            <HStack spacing={1}>
              <Box w="10px" h="10px" borderRadius="2px" bg={PERIOD_HEX.orange} />
              <Text>Afternoon</Text>
            </HStack>
            <HStack spacing={1}>
              <Box w="10px" h="10px" borderRadius="2px" bg={PERIOD_HEX.purple} />
              <Text>Evening</Text>
            </HStack>
            <HStack spacing={1}>
              <Box w="10px" h="10px" borderRadius="2px" bg={PERIOD_HEX.gray} />
              <Text>Night</Text>
            </HStack>
          </HStack>
        </Flex>

        {/* Timeline Track */}
        <Box
          position="relative"
          h="34px"
          w="100%"
          borderRadius="8px"
          bg={isDark ? "gray.900" : "gray.100"}
          border="1px solid"
          borderColor={isDark ? "gray.700" : "gray.200"}
          overflow="hidden"
        >
          {liveGeneratedSlots.map((slot) => (
            <Tooltip
              key={slot.index}
              label={`Slot #${slot.index}: ${slot.label} (${slot.durationMinutes} mins)`}
              hasArrow
              placement="top"
            >
              <Flex
                position="absolute"
                top="2px"
                bottom="2px"
                left={`${slot.startPercent}%`}
                width={`calc(${slot.widthPercent}% - 2px)`}
                ml="1px"
                bg={PERIOD_HEX[slot.periodColor] || "#0D9488"}
                color="white"
                borderRadius="6px"
                align="center"
                justify="center"
                fontSize="2xs"
                fontWeight="700"
                cursor="default"
                transition="opacity 0.15s"
                _hover={{ opacity: 0.9 }}
                overflow="hidden"
                px={1}
              >
                <Text noOfLines={1}>
                  #{slot.index} · {slot.startTime}
                </Text>
              </Flex>
            </Tooltip>
          ))}
        </Box>

        {/* Timeline Ticks */}
        <Flex justify="space-between" mt={1.5} fontSize="2xs" color="gray.400" fontFamily="mono">
          <Text>12 AM</Text>
          <Text>6 AM</Text>
          <Text>12 PM</Text>
          <Text>6 PM</Text>
          <Text>12 AM</Text>
        </Flex>
      </Box>

      {/* Main Grid: Settings Controls & Live Customer Preview */}
      <SimpleGrid columns={{ base: 1, xl: 12 }} spacing={6} alignItems="start">
        {/* Left Column: Structured FormSections (7 cols) */}
        <Box gridColumn={{ xl: "span 7" }}>
          <FormSection
            title="1. Quick Presets & Booking Horizon"
            description="Choose a recommended operating template or adjust how many days ahead customers can book"
            icon={<FaCalendarAlt />}
            mb={5}
          >
            <VStack spacing={5} align="stretch">
              {/* Quick Preset Buttons */}
              <Box
                p={3.5}
                borderRadius="10px"
                bg={isDark ? "gray.850" : "gray.50"}
                border="1px solid"
                borderColor={isDark ? "gray.700" : "gray.200"}
              >
                <Text
                  fontSize="2xs"
                  fontWeight="700"
                  color="gray.500"
                  textTransform="uppercase"
                  mb={2.5}
                >
                  Operating Templates
                </Text>
                <Flex wrap="wrap" gap={2}>
                  {PRESET_WINDOWS.map((preset) => {
                    const isActive =
                      windowStartHour === preset.start &&
                      windowEndHour === preset.end &&
                      slotCount === preset.count;
                    return (
                      <Button
                        key={preset.label}
                        size="xs"
                        variant={isActive ? "solid" : "outline"}
                        colorScheme={isActive ? "teal" : "gray"}
                        onClick={() => handleApplyPreset(preset)}
                        borderRadius="full"
                        fontWeight="600"
                      >
                        {preset.label}
                      </Button>
                    );
                  })}
                </Flex>
              </Box>

              {/* Advance Bookable Days */}
              <FormControl>
                <Flex justify="space-between" align="center" mb={1.5}>
                  <FormLabel fontSize="xs" fontWeight="700" m={0}>
                    Advance Bookable Window (Days)
                  </FormLabel>
                  <Tag size="sm" colorScheme="teal" borderRadius="full">
                    <TagLabel fontWeight="700">{scheduleDays} Days</TagLabel>
                  </Tag>
                </Flex>
                <FormHelperText fontSize="2xs" color="gray.500" mb={2.5}>
                  Number of upcoming calendar days shown to customers in the booking calendar (Range: 1 – 30 days).
                </FormHelperText>

                <HStack spacing={3}>
                  <Slider
                    min={1}
                    max={30}
                    step={1}
                    value={scheduleDays}
                    onChange={(val) => setScheduleDays(val)}
                    focusThumbOnChange={false}
                    colorScheme="teal"
                    flex="1"
                  >
                    <SliderTrack>
                      <SliderFilledTrack />
                    </SliderTrack>
                    <SliderThumb boxSize={4} />
                  </Slider>

                  <NumberInput
                    size="sm"
                    maxW="85px"
                    min={1}
                    max={30}
                    value={scheduleDays}
                    onChange={(_, val) => !isNaN(val) && setScheduleDays(val)}
                  >
                    <NumberInputField textAlign="center" fontWeight="700" borderRadius="8px" />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                </HStack>

                {/* Day presets */}
                <HStack spacing={1.5} mt={2.5} flexWrap="wrap">
                  {PRESET_DAYS.map((p) => (
                    <Button
                      key={p.label}
                      size="xs"
                      variant={scheduleDays === p.value ? "solid" : "ghost"}
                      colorScheme="teal"
                      borderRadius="full"
                      onClick={() => setScheduleDays(p.value)}
                    >
                      {p.label}
                    </Button>
                  ))}
                </HStack>
              </FormControl>
            </VStack>
          </FormSection>

          <FormSection
            title="2. Daily Operating Hours & Slot Splits"
            description="Set opening and closing hours and specify how many equal appointment intervals to create"
            icon={<FaSlidersH />}
            mb={0}
          >
            <VStack spacing={5} align="stretch">
              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="700" mb={1}>
                    Opening Hour (Start)
                  </FormLabel>
                  <Select
                    size="md"
                    borderRadius="8px"
                    value={windowStartHour}
                    onChange={(e) => setWindowStartHour(Number(e.target.value))}
                  >
                    {Array.from({ length: 23 }, (_, i) => (
                      <option key={i} value={i}>
                        {formatHourLabel(i)}
                      </option>
                    ))}
                  </Select>
                  <FormHelperText fontSize="2xs" color="gray.500">
                    Earliest service arrival window.
                  </FormHelperText>
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="700" mb={1}>
                    Closing Hour (End)
                  </FormLabel>
                  <Select
                    size="md"
                    borderRadius="8px"
                    value={windowEndHour}
                    onChange={(e) => setWindowEndHour(Number(e.target.value))}
                  >
                    {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => (
                      <option key={h} value={h}>
                        {formatHourLabel(h)}
                      </option>
                    ))}
                  </Select>
                  <FormHelperText fontSize="2xs" color="gray.500">
                    Latest service departure boundary.
                  </FormHelperText>
                </FormControl>
              </SimpleGrid>

              <FormControl>
                <Flex justify="space-between" align="center" mb={1.5}>
                  <FormLabel fontSize="xs" fontWeight="700" m={0}>
                    Daily Appointment Slots (slotCount)
                  </FormLabel>
                  <Tag size="sm" colorScheme="purple" borderRadius="full">
                    <TagLabel fontWeight="700">{slotCount} Slots</TagLabel>
                  </Tag>
                </Flex>
                <FormHelperText fontSize="2xs" color="gray.500" mb={2.5}>
                  Divides the {validation.windowHours}-hour service window evenly (Range: 1 – 12 slots).
                </FormHelperText>

                <HStack spacing={3}>
                  <Slider
                    min={1}
                    max={12}
                    step={1}
                    value={slotCount}
                    onChange={(val) => setSlotCount(val)}
                    focusThumbOnChange={false}
                    colorScheme="purple"
                    flex="1"
                  >
                    <SliderTrack>
                      <SliderFilledTrack />
                    </SliderTrack>
                    <SliderThumb boxSize={4} />
                  </Slider>

                  <NumberInput
                    size="sm"
                    maxW="85px"
                    min={1}
                    max={12}
                    value={slotCount}
                    onChange={(_, val) => !isNaN(val) && setSlotCount(val)}
                  >
                    <NumberInputField textAlign="center" fontWeight="700" borderRadius="8px" />
                    <NumberInputStepper>
                      <NumberIncrementStepper />
                      <NumberDecrementStepper />
                    </NumberInputStepper>
                  </NumberInput>
                </HStack>
              </FormControl>

              {/* Validation Feedback Banner */}
              <Box
                p={3.5}
                borderRadius="10px"
                bg={
                  validation.isValid
                    ? isDark
                      ? "teal.950"
                      : "teal.50"
                    : isDark
                    ? "red.950"
                    : "red.50"
                }
                border="1px solid"
                borderColor={
                  validation.isValid
                    ? isDark
                      ? "teal.800"
                      : "teal.200"
                    : isDark
                    ? "red.800"
                    : "red.200"
                }
              >
                <HStack spacing={2.5} align="flex-start">
                  <Icon
                    as={validation.isValid ? FaCheckCircle : FaExclamationTriangle}
                    color={validation.isValid ? "teal.500" : "red.500"}
                    boxSize={4}
                    mt={0.5}
                  />
                  <Box flex="1">
                    <Text
                      fontSize="xs"
                      fontWeight="700"
                      color={validation.isValid ? "teal.700" : "red.700"}
                    >
                      {validation.isValid
                        ? "Valid Slot Configuration"
                        : "Configuration Validation Issue"}
                    </Text>
                    <Text
                      fontSize="xs"
                      color={validation.isValid ? "teal.600" : "red.600"}
                      mt={0.5}
                    >
                      {validation.isValid
                        ? `${validation.windowHours}-hour window divides evenly into ${slotCount} slots of ${validation.slotDurationMinutes} minutes (${(
                            validation.slotDurationMinutes / 60
                          )
                            .toFixed(1)
                            .replace(".0", "")} hrs) each.`
                        : validation.errorReason}
                    </Text>
                  </Box>
                </HStack>
              </Box>

              {/* Validation Checklist */}
              <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={2} fontSize="xs">
                <HStack
                  spacing={1.5}
                  color={validation.isValidHours ? "teal.600" : "red.500"}
                >
                  <Icon
                    as={validation.isValidHours ? FaCheckCircle : FaExclamationTriangle}
                    boxSize={3}
                  />
                  <Text>End hour strictly after start hour</Text>
                </HStack>
                <HStack
                  spacing={1.5}
                  color={validation.isEvenDivision ? "teal.600" : "red.500"}
                >
                  <Icon
                    as={validation.isEvenDivision ? FaCheckCircle : FaExclamationTriangle}
                    boxSize={3}
                  />
                  <Text>Window divides evenly by slot count</Text>
                </HStack>
                <HStack
                  spacing={1.5}
                  color={validation.isMinDuration ? "teal.600" : "red.500"}
                >
                  <Icon
                    as={validation.isMinDuration ? FaCheckCircle : FaExclamationTriangle}
                    boxSize={3}
                  />
                  <Text>Slot duration &gt;= 30 minutes</Text>
                </HStack>
                <HStack
                  spacing={1.5}
                  color={validation.isValidDays ? "teal.600" : "red.500"}
                >
                  <Icon
                    as={validation.isValidDays ? FaCheckCircle : FaExclamationTriangle}
                    boxSize={3}
                  />
                  <Text>Schedule days within 1 to 30</Text>
                </HStack>
              </SimpleGrid>
            </VStack>
          </FormSection>
        </Box>

        {/* Right Column: Live Schedule & Slot Preview (5 cols) */}
        <Box gridColumn={{ xl: "span 5" }}>
          <FormSection
            title="Live Customer Slot Preview"
            description="Exact appointment windows customers will see when booking"
            icon={<FaClock />}
            badge={
              <Badge colorScheme="teal" variant="subtle" fontSize="2xs" borderRadius="full">
                {liveGeneratedSlots.length} Slots
              </Badge>
            }
            mb={0}
          >
            {/* Bookable Day Chips Selector */}
            <Box mb={4}>
              <Text
                fontSize="2xs"
                fontWeight="700"
                color="gray.500"
                textTransform="uppercase"
                mb={2}
              >
                Bookable Dates ({previewDays.length} days):
              </Text>
              <Flex overflowX="auto" pb={2} gap={1.5}>
                {previewDays.map((d) => {
                  const isSelected = selectedPreviewDayIndex === d.index;
                  return (
                    <Button
                      key={d.isoDate}
                      size="xs"
                      variant={isSelected ? "solid" : "outline"}
                      colorScheme={isSelected ? "teal" : "gray"}
                      borderRadius="8px"
                      px={3}
                      py={2}
                      h="auto"
                      flexShrink={0}
                      onClick={() => setSelectedPreviewDayIndex(d.index)}
                    >
                      <VStack spacing={0} align="center">
                        <Text fontSize="2xs" fontWeight={isSelected ? "700" : "600"}>
                          {d.weekday}
                        </Text>
                        <Text fontSize="xs" fontWeight="700">
                          {d.dateText}
                        </Text>
                      </VStack>
                    </Button>
                  );
                })}
              </Flex>
            </Box>

            <Divider mb={3.5} borderColor={isDark ? "gray.700" : "gray.200"} />

            {/* Slot Timeline Cards */}
            <VStack spacing={2.5} align="stretch" maxH="480px" overflowY="auto" pr={1}>
              {liveGeneratedSlots.length === 0 ? (
                <Center py={10}>
                  <Text fontSize="xs" color="gray.400">
                    Adjust configuration parameters to preview generated slots.
                  </Text>
                </Center>
              ) : (
                liveGeneratedSlots.map((slot) => (
                  <Box
                    key={slot.index}
                    p={3.5}
                    borderRadius="10px"
                    bg={isDark ? "gray.850" : "gray.50"}
                    border="1px solid"
                    borderColor={isDark ? "gray.700" : "gray.200"}
                    transition="border-color 0.15s ease"
                    _hover={{ borderColor: "teal.400" }}
                  >
                    <Flex justify="space-between" align="center" gap={2}>
                      <HStack spacing={3}>
                        <Flex
                          w="30px"
                          h="30px"
                          borderRadius="8px"
                          bg={isDark ? "teal.900" : "teal.100"}
                          color={isDark ? "teal.200" : "teal.700"}
                          align="center"
                          justify="center"
                          fontSize="xs"
                          fontWeight="800"
                          flexShrink={0}
                        >
                          #{slot.index}
                        </Flex>
                        <Box>
                          <Text fontSize="sm" fontWeight="700">
                            {slot.label}
                          </Text>
                          <Text fontSize="2xs" color="gray.500" fontFamily="mono">
                            {slot.startTime} – {slot.endTime} (24h)
                          </Text>
                        </Box>
                      </HStack>

                      <HStack spacing={1.5} flexShrink={0}>
                        <Badge
                          colorScheme={slot.periodColor}
                          variant="subtle"
                          fontSize="2xs"
                          borderRadius="full"
                          px={2}
                          py={0.5}
                        >
                          {slot.period}
                        </Badge>
                        <Badge
                          colorScheme="gray"
                          variant="outline"
                          fontSize="2xs"
                          borderRadius="full"
                          px={2}
                          py={0.5}
                        >
                          {slot.durationMinutes >= 60
                            ? `${(slot.durationMinutes / 60).toFixed(1).replace(".0", "")}h`
                            : `${slot.durationMinutes}m`}
                        </Badge>
                      </HStack>
                    </Flex>
                  </Box>
                ))
              )}
            </VStack>

            {/* Current Config Metadata */}
            {serverConfig && (
              <Box
                mt={4}
                pt={3}
                borderTop="1px solid"
                borderColor={isDark ? "gray.700" : "gray.200"}
              >
                <HStack
                  justify="space-between"
                  fontSize="2xs"
                  color="gray.500"
                  flexWrap="wrap"
                  gap={1}
                >
                  <Text>
                    Saved: {serverConfig.scheduleDays || 5}d •{" "}
                    {serverConfig.slotCount || 4} slots
                    {serverDefaults
                      ? ` (Default: ${serverDefaults.scheduleDays}d, ${serverDefaults.slotCount} slots)`
                      : ""}
                    {serverPreview ? " • Live synced" : ""}
                  </Text>
                  {serverConfig.updatedAt && (
                    <Text>
                      Updated{" "}
                      {new Date(serverConfig.updatedAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </Text>
                  )}
                </HStack>
              </Box>
            )}
          </FormSection>
        </Box>
      </SimpleGrid>

      {/* Confirmation Modal for Resetting to Defaults */}
      <ConfirmActionModal
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={handleConfirmReset}
        title="Reset Schedule Slot Configuration?"
        description="This will restore the standard default scheduling parameters: 5 bookable days, 09:00 - 21:00 operating window, and 4 slots of 3 hours each."
        confirmText="Reset to Defaults"
        confirmColorScheme="orange"
        icon={FaUndo}
        details={[
          "Bookable days will be set to 5 days ahead.",
          "Operating window will be set to 09:00 AM – 09:00 PM (12 hours).",
          "Daily slots will be set to 4 equal 3-hour intervals.",
        ]}
      />
    </Box>
  );
}
