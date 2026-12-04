import React, { useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import {
  Alert,
  AlertIcon,
  Badge,
  Box,
  Button,
  Checkbox,
  Divider,
  Flex,
  FormControl,
  FormErrorMessage,
  FormLabel,
  HStack,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  SimpleGrid,
  Switch,
  Tag,
  TagCloseButton,
  TagLabel,
  Text,
  Tooltip,
  VStack,
  VisuallyHidden,
  Wrap,
  WrapItem,
  useColorModeValue,
} from "@chakra-ui/react";
import { CheckIcon, CloseIcon, SearchIcon } from "@chakra-ui/icons";
import {
  ADMIN_PERMISSION_MODULES,
  ADMIN_PRESETS,
  OWNER_ONLY_MODULES,
  buildAdminPresetPermissions,
  buildViewOnlyAdminPermissions,
  countEnabledModules,
  detectMatchingAdminPreset,
  normalizeAdminPermissions,
} from "config/accessPolicy";

const PRESET_COUNTS = Object.freeze({
  full_district: ADMIN_PERMISSION_MODULES.length,
  dispatch_ops: 3,
  tech_zone_ops: 3,
  support_complaints: 4,
});

const DistrictCheckboxCard = React.memo(function DistrictCheckboxCard({
  distId,
  label,
  code,
  isInactive,
  checked,
  onToggle,
}) {
  const cardBg = useColorModeValue("white", "gray.800");
  const activeBg = useColorModeValue("teal.50", "rgba(0, 128, 128, 0.2)");
  const borderColor = useColorModeValue("gray.200", "gray.600");

  return (
    <Checkbox
      isChecked={checked}
      onChange={() => onToggle(distId)}
      colorScheme="teal"
      size="sm"
      bg={checked ? activeBg : cardBg}
      px={3}
      py={2}
      borderRadius="10px"
      border="1px solid"
      borderColor={checked ? "teal.400" : borderColor}
      _hover={{ borderColor: "teal.300" }}
      sx={{
        "& input:focus-visible + .chakra-checkbox__control": {
          outline: "2px solid #008080",
          outlineOffset: "2px",
        },
      }}
    >
      <HStack spacing={1.5} minW={0}>
        <Text fontSize="xs" fontWeight={checked ? "700" : "500"} noOfLines={1}>
          {label}
          {isInactive ? " (Inactive)" : ""}
        </Text>
        {code && (
          <Badge fontSize="3xs" colorScheme="gray" variant="subtle" borderRadius="sm">
            {code}
          </Badge>
        )}
      </HStack>
    </Checkbox>
  );
});

DistrictCheckboxCard.propTypes = {
  distId: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  code: PropTypes.string,
  isInactive: PropTypes.bool,
  checked: PropTypes.bool.isRequired,
  onToggle: PropTypes.func.isRequired,
};

let editorInstanceSeq = 0;

export default function AdminAccessEditor({
  districts = [],
  assignedDistricts = [],
  onChangeDistricts,
  adminPermissions,
  onChangePermissions,
  preset = "custom",
  onPresetChange,
  districtError = "",
  permissionError = "",
  modulesMeta = ADMIN_PERMISSION_MODULES,
  ownerOnlyMeta = OWNER_ONLY_MODULES,
  compact = false,
}) {
  const idPrefixRef = useRef(null);
  if (!idPrefixRef.current) {
    editorInstanceSeq += 1;
    idPrefixRef.current = `admin-access-${editorInstanceSeq}`;
  }
  const idPrefix = idPrefixRef.current;

  const [districtSearch, setDistrictSearch] = useState("");
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [moduleSearch, setModuleSearch] = useState("");

  const surfaceBg = useColorModeValue("white", "gray.800");
  const mutedBg = useColorModeValue("gray.50", "gray.900");
  const borderCol = useColorModeValue("gray.200", "gray.700");
  const activePresetBg = useColorModeValue("teal.50", "rgba(0, 128, 128, 0.22)");
  const activeModBg = useColorModeValue("rgba(230, 255, 250, 0.55)", "rgba(0, 128, 128, 0.14)");
  const stepBadgeBg = useColorModeValue("teal.100", "teal.900");
  const stepBadgeColor = useColorModeValue("teal.800", "teal.200");
  const exclusionBg = useColorModeValue("purple.50", "rgba(128, 90, 213, 0.14)");
  const exclusionBorder = useColorModeValue("purple.200", "purple.700");

  const normalizedPerms = useMemo(
    () => normalizeAdminPermissions(adminPermissions),
    [adminPermissions]
  );

  const effectivePreset = useMemo(() => {
    if (preset && preset !== "custom") return preset;
    return detectMatchingAdminPreset(normalizedPerms);
  }, [preset, normalizedPerms]);

  const districtLookup = useMemo(() => {
    const map = new Map();
    (districts || []).forEach((d) => {
      const id = String(d._id || d.id || "");
      if (id) {
        map.set(id, {
          id,
          label: d.name || d.districtName || d.city || id,
          code: d.code || "",
          isInactive: d.active === false,
        });
      }
    });
    return map;
  }, [districts]);

  const selectedDistrictSet = useMemo(
    () => new Set((assignedDistricts || []).map((id) => String(id))),
    [assignedDistricts]
  );

  const selectedDistrictList = useMemo(
    () =>
      Array.from(selectedDistrictSet).map(
        (id) => districtLookup.get(id) || { id, label: id, code: "", isInactive: false }
      ),
    [selectedDistrictSet, districtLookup]
  );

  const enabledCount = useMemo(
    () => countEnabledModules(normalizedPerms),
    [normalizedPerms]
  );

  const filteredDistricts = useMemo(() => {
    const q = districtSearch.trim().toLowerCase();
    return (districts || []).filter((dist) => {
      const distId = String(dist._id || dist.id);
      if (selectedOnly && !selectedDistrictSet.has(distId)) return false;
      if (!q) return true;
      const haystack = [dist.name, dist.districtName, dist.city, dist.code, distId]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [districts, districtSearch, selectedOnly, selectedDistrictSet]);

  const filteredModules = useMemo(() => {
    const q = moduleSearch.trim().toLowerCase();
    if (!q) return modulesMeta;
    return (modulesMeta || []).filter((mod) => {
      const parts = [
        mod.label,
        mod.description,
        mod.key,
        ...(Array.isArray(mod.actions)
          ? mod.actions.flatMap((a) => [a.label, a.description, a.key])
          : []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return parts.includes(q);
    });
  }, [modulesMeta, moduleSearch]);

  const handleToggleDistrict = React.useCallback(
    (districtId) => {
      const idStr = String(districtId);
      const next = new Set(selectedDistrictSet);
      if (next.has(idStr)) {
        next.delete(idStr);
      } else {
        next.add(idStr);
      }
      onChangeDistricts(Array.from(next));
    },
    [selectedDistrictSet, onChangeDistricts]
  );

  const handleSelectAllFilteredDistricts = () => {
    const next = new Set(selectedDistrictSet);
    filteredDistricts.forEach((d) => {
      const id = String(d._id || d.id || "");
      if (id) next.add(id);
    });
    onChangeDistricts(Array.from(next));
  };

  const handleClearDistricts = () => {
    onChangeDistricts([]);
  };

  const handleApplyPreset = (presetKey) => {
    if (onPresetChange) onPresetChange(presetKey);
    if (presetKey !== "custom") {
      onChangePermissions(buildAdminPresetPermissions(presetKey));
    }
  };

  const handleToggleModule = (mod, nextEnabled) => {
    if (onPresetChange) onPresetChange("custom");
    const next = { ...normalizedPerms };
    if (nextEnabled) {
      next[mod.key] = {
        enabled: true,
        actions: mod.actions.map((a) => a.key),
      };
    } else {
      next[mod.key] = {
        enabled: false,
        actions: [],
      };
    }
    onChangePermissions(next);
  };

  const handleSetModuleViewOnly = (mod) => {
    if (onPresetChange) onPresetChange("custom");
    const hasView = mod.actions.some((a) => a.key === "view");
    const next = {
      ...normalizedPerms,
      [mod.key]: {
        enabled: true,
        actions: hasView ? ["view"] : [mod.actions[0]?.key].filter(Boolean),
      },
    };
    onChangePermissions(next);
  };

  const handleToggleAction = (mod, actionKey) => {
    if (onPresetChange) onPresetChange("custom");
    const next = { ...normalizedPerms };
    const current = next[mod.key] || { enabled: false, actions: [] };

    if (!current.enabled) {
      const actions = actionKey === "view" ? ["view"] : ["view", actionKey];
      next[mod.key] = { enabled: true, actions };
      onChangePermissions(next);
      return;
    }

    if (actionKey === "view") {
      next[mod.key] = { enabled: false, actions: [] };
      onChangePermissions(next);
      return;
    }

    const actionSet = new Set(current.actions || []);
    if (actionSet.has(actionKey)) {
      actionSet.delete(actionKey);
    } else {
      actionSet.add(actionKey);
    }
    if (!actionSet.has("view")) actionSet.add("view");
    next[mod.key] = {
      enabled: true,
      actions: Array.from(actionSet),
    };
    onChangePermissions(next);
  };

  const presetEntries = useMemo(
    () => Object.entries(ADMIN_PRESETS).filter(([key]) => key !== "custom"),
    []
  );

  return (
    <VStack spacing={5} align="stretch">
      {/* Step 1: Operational District Assignment */}
      <FormControl isRequired isInvalid={Boolean(districtError)}>
        <Flex justify="space-between" align="flex-start" mb={2.5} wrap="wrap" gap={2}>
          <HStack align="flex-start" spacing={2.5}>
            <Flex
              w="22px"
              h="22px"
              borderRadius="full"
              bg={stepBadgeBg}
              color={stepBadgeColor}
              align="center"
              justify="center"
              fontSize="xs"
              fontWeight="800"
              flexShrink={0}
              mt={0.5}
            >
              1
            </Flex>
            <Box>
              <FormLabel htmlFor={`${idPrefix}-district-search`} fontSize="sm" fontWeight="800" mb={0}>
                Assigned Operational Districts ({selectedDistrictSet.size} of {districts.length} selected)
              </FormLabel>
              <Text fontSize="xs" color="gray.500">
                Admins can only view and operate within these selected districts.
              </Text>
            </Box>
          </HStack>

          <HStack spacing={1.5}>
            <Button
              type="button"
              size="xs"
              variant={selectedOnly ? "solid" : "outline"}
              colorScheme={selectedOnly ? "teal" : "gray"}
              aria-pressed={selectedOnly}
              onClick={() => setSelectedOnly((v) => !v)}
            >
              Selected ({selectedDistrictSet.size})
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={handleSelectAllFilteredDistricts}
              isDisabled={filteredDistricts.length === 0}
            >
              {districtSearch.trim() ? "Select Matching" : "Select All"}
            </Button>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={handleClearDistricts}
              isDisabled={selectedDistrictSet.size === 0}
            >
              Clear
            </Button>
          </HStack>
        </Flex>

        {selectedDistrictList.length > 0 && (
          <Wrap spacing={1.5} mb={2.5} aria-label="Selected operational districts">
            {selectedDistrictList.map((item) => (
              <WrapItem key={item.id}>
                <Tag
                  size="sm"
                  borderRadius="full"
                  variant="subtle"
                  colorScheme="teal"
                >
                  <TagLabel fontSize="2xs" fontWeight="700">
                    {item.label}
                  </TagLabel>
                  <TagCloseButton
                    aria-label={`Remove ${item.label}`}
                    onClick={() => handleToggleDistrict(item.id)}
                  />
                </Tag>
              </WrapItem>
            ))}
          </Wrap>
        )}

        {districts.length > 0 && (
          <Box role="search" aria-label="Search operational districts" mb={2}>
            <InputGroup size="sm">
              <InputLeftElement pointerEvents="none">
                <SearchIcon color="gray.400" boxSize={3} />
              </InputLeftElement>
              <Input
                id={`${idPrefix}-district-search`}
                name="districtSearch"
                type="search"
                value={districtSearch}
                onChange={(e) => setDistrictSearch(e.target.value)}
                placeholder="Search districts by name or code…"
                bg={surfaceBg}
                borderRadius="8px"
                autoComplete="off"
                spellCheck={false}
              />
              {districtSearch && (
                <InputRightElement>
                  <IconButton
                    type="button"
                    size="xs"
                    variant="ghost"
                    aria-label="Clear district search"
                    icon={<CloseIcon boxSize={2.5} />}
                    onClick={() => setDistrictSearch("")}
                  />
                </InputRightElement>
              )}
            </InputGroup>
          </Box>
        )}

        {districts.length === 0 ? (
          <Alert status="warning" borderRadius="10px" py={2}>
            <AlertIcon />
            <Text fontSize="xs">No operational districts found. Create a district first in City Zones.</Text>
          </Alert>
        ) : filteredDistricts.length === 0 ? (
          <Box p={4} border="1px dashed" borderColor={borderCol} borderRadius="10px" bg={mutedBg} textAlign="center">
            <Text fontSize="xs" color="gray.600">
              No districts match {selectedOnly ? "your selected filter" : `“${districtSearch.trim()}”`}.
            </Text>
            <Button
              type="button"
              size="xs"
              variant="link"
              colorScheme="teal"
              mt={1}
              onClick={() => {
                setDistrictSearch("");
                setSelectedOnly(false);
              }}
            >
              Show all districts
            </Button>
          </Box>
        ) : (
          <Box
            role="group"
            aria-label="Operational districts list"
            p={3}
            border="1px solid"
            borderColor={districtError ? "red.300" : borderCol}
            borderRadius="12px"
            bg={mutedBg}
            maxH={compact ? "160px" : "210px"}
            overflowY="auto"
          >
            <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={2}>
              {filteredDistricts.map((dist) => {
                const distId = String(dist._id || dist.id);
                return (
                  <DistrictCheckboxCard
                    key={distId}
                    distId={distId}
                    label={dist.name || dist.districtName || dist.city || distId}
                    code={dist.code || ""}
                    isInactive={dist.active === false}
                    checked={selectedDistrictSet.has(distId)}
                    onToggle={handleToggleDistrict}
                  />
                );
              })}
            </SimpleGrid>
          </Box>
        )}
        <FormErrorMessage>{districtError}</FormErrorMessage>
      </FormControl>

      <Divider />

      {/* Step 2: Role Access Presets & Fine-Grained Screen Controls */}
      <FormControl isInvalid={Boolean(permissionError)}>
        <Flex justify="space-between" align="flex-start" mb={2.5} wrap="wrap" gap={2}>
          <HStack align="flex-start" spacing={2.5}>
            <Flex
              w="22px"
              h="22px"
              borderRadius="full"
              bg={stepBadgeBg}
              color={stepBadgeColor}
              align="center"
              justify="center"
              fontSize="xs"
              fontWeight="800"
              flexShrink={0}
              mt={0.5}
            >
              2
            </Flex>
            <Box>
              <FormLabel fontSize="sm" fontWeight="800" mb={0}>
                Screen &amp; Action Access ({enabledCount} / {modulesMeta.length} screens enabled)
              </FormLabel>
              <Text fontSize="xs" color="gray.500">
                Start with a role template or toggle individual screens and capabilities below.
              </Text>
            </Box>
          </HStack>

          <HStack spacing={1.5}>
            <Button
              type="button"
              size="xs"
              variant="outline"
              colorScheme="teal"
              onClick={() => handleApplyPreset("full_district")}
              isDisabled={effectivePreset === "full_district"}
            >
              Full Access
            </Button>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => {
                if (onPresetChange) onPresetChange("custom");
                onChangePermissions(buildViewOnlyAdminPermissions());
              }}
            >
              View-Only All
            </Button>
            <Button
              type="button"
              size="xs"
              colorScheme="gray"
              variant="ghost"
              onClick={() => {
                if (onPresetChange) onPresetChange("custom");
                onChangePermissions(buildAdminPresetPermissions("custom"));
              }}
              isDisabled={enabledCount === 0}
            >
              Disable All
            </Button>
          </HStack>
        </Flex>

        {/* Role Templates */}
        <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={2} mb={3} role="group" aria-label="Permission presets">
          {presetEntries.map(([key, meta]) => {
            const isActivePreset = effectivePreset === key;
            const modCount = PRESET_COUNTS[key] || modulesMeta.length;
            return (
              <Box
                key={key}
                as="button"
                type="button"
                textAlign="left"
                p={3}
                borderRadius="12px"
                border="1.5px solid"
                borderColor={isActivePreset ? "teal.500" : borderCol}
                bg={isActivePreset ? activePresetBg : surfaceBg}
                aria-pressed={isActivePreset}
                _hover={{ borderColor: "teal.300" }}
                _focusVisible={{ outline: "2px solid #008080", outlineOffset: "2px" }}
                transition="border-color 0.15s ease, background 0.15s ease"
                onClick={() => handleApplyPreset(key)}
              >
                <Flex justify="space-between" align="center" gap={2} mb={0.5}>
                  <HStack spacing={1.5} minW={0}>
                    {isActivePreset && <CheckIcon color="teal.600" boxSize={3} />}
                    <Text fontSize="xs" fontWeight="800" color={isActivePreset ? "teal.900" : "gray.800"} noOfLines={1}>
                      {meta.label}
                    </Text>
                  </HStack>
                  <Badge colorScheme={isActivePreset ? "teal" : "gray"} fontSize="2xs" borderRadius="full">
                    {modCount}/{modulesMeta.length}
                  </Badge>
                </Flex>
                <Text fontSize="2xs" color="gray.600" noOfLines={2}>
                  {meta.description}
                </Text>
              </Box>
            );
          })}
        </SimpleGrid>

        {/* Search screens / actions */}
        <Box role="search" aria-label="Search screens and actions" mb={3}>
          <InputGroup size="sm">
            <InputLeftElement pointerEvents="none">
              <SearchIcon color="gray.400" boxSize={3} />
            </InputLeftElement>
            <Input
              id={`${idPrefix}-module-search`}
              name="moduleSearch"
              type="search"
              value={moduleSearch}
              onChange={(e) => setModuleSearch(e.target.value)}
              placeholder="Find screen or action (e.g. KYC, penalty, dispatch, ratings)…"
              bg={surfaceBg}
              borderRadius="8px"
              autoComplete="off"
              spellCheck={false}
            />
            {moduleSearch && (
              <InputRightElement>
                <IconButton
                  type="button"
                  size="xs"
                  variant="ghost"
                  aria-label="Clear screen search"
                  icon={<CloseIcon boxSize={2.5} />}
                  onClick={() => setModuleSearch("")}
                />
              </InputRightElement>
            )}
          </InputGroup>
        </Box>

        {filteredModules.length === 0 ? (
          <Box p={4} border="1px dashed" borderColor={borderCol} borderRadius="10px" bg={mutedBg} textAlign="center">
            <Text fontSize="xs" color="gray.600">
              No screens or actions match “{moduleSearch.trim()}”.
            </Text>
            <Button type="button" size="xs" variant="link" colorScheme="teal" mt={1} onClick={() => setModuleSearch("")}>
              Show all screens
            </Button>
          </Box>
        ) : (
          <VStack spacing={2.5} align="stretch">
            {filteredModules.map((mod) => {
              const state = normalizedPerms[mod.key] || { enabled: false, actions: [] };
              const panelId = `${idPrefix}-actions-${mod.key}`;
              const hasMultipleActions = Array.isArray(mod.actions) && mod.actions.length > 1;
              const allActionsSelected =
                hasMultipleActions && state.actions.length === mod.actions.length;
              const isViewOnly = state.enabled && state.actions.length === 1 && state.actions[0] === "view";

              const statusBadgeText = !state.enabled
                ? "Disabled"
                : allActionsSelected || (!hasMultipleActions && state.enabled)
                ? "Full access"
                : isViewOnly
                ? "View only"
                : `View + ${Math.max(0, state.actions.length - 1)} action${state.actions.length - 1 === 1 ? "" : "s"}`;

              return (
                <Box
                  key={mod.key}
                  p={3}
                  borderRadius="12px"
                  border="1px solid"
                  borderColor={state.enabled ? "teal.200" : borderCol}
                  borderLeftWidth="4px"
                  borderLeftColor={state.enabled ? "teal.500" : borderCol}
                  bg={state.enabled ? activeModBg : surfaceBg}
                  transition="border-color 0.15s ease, background 0.15s ease"
                >
                  <Flex justify="space-between" align="flex-start" gap={3}>
                    <Box flex="1" minW={0}>
                      <HStack spacing={2} flexWrap="wrap">
                        <Text fontSize="xs" fontWeight="800" color="gray.800">
                          {mod.label}
                        </Text>
                        <Badge
                          colorScheme={
                            !state.enabled ? "gray" : allActionsSelected || !hasMultipleActions ? "teal" : "blue"
                          }
                          variant={state.enabled ? "subtle" : "outline"}
                          fontSize="2xs"
                          borderRadius="full"
                          px={2}
                        >
                          {statusBadgeText}
                        </Badge>
                      </HStack>
                      <Text fontSize="2xs" color="gray.600" mt={0.5}>
                        {mod.description}
                      </Text>
                    </Box>

                    <HStack spacing={2} flexShrink={0}>
                      {state.enabled && hasMultipleActions && (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          colorScheme="teal"
                          fontSize="2xs"
                          h="24px"
                          px={2}
                          onClick={() =>
                            allActionsSelected
                              ? handleSetModuleViewOnly(mod)
                              : handleToggleModule(mod, true)
                          }
                        >
                          {allActionsSelected ? "View only" : "Grant all"}
                        </Button>
                      )}
                      <Switch
                        size="sm"
                        colorScheme="teal"
                        isChecked={state.enabled}
                        onChange={(e) => handleToggleModule(mod, e.target.checked)}
                        aria-label={`Enable ${mod.label}`}
                        aria-expanded={state.enabled}
                        aria-controls={panelId}
                      />
                    </HStack>
                  </Flex>

                  {state.enabled && Array.isArray(mod.actions) && mod.actions.length > 0 && (
                    <Box
                      as="fieldset"
                      id={panelId}
                      mt={2.5}
                      pt={2.5}
                      borderTop="1px solid"
                      borderColor="teal.100"
                    >
                      <VisuallyHidden as="legend">{mod.label} actions</VisuallyHidden>
                      <SimpleGrid columns={{ base: 1, md: compact ? 1 : 2 }} spacing={2}>
                        {mod.actions.map((act) => {
                          const isChecked = state.actions.includes(act.key);
                          const isViewKey = act.key === "view";
                          return (
                            <Tooltip
                              key={act.key}
                              label={
                                isViewKey
                                  ? "Required base permission. Unchecking turns off the whole screen."
                                  : act.description
                              }
                              hasArrow
                              openDelay={250}
                            >
                              <Box
                                bg={surfaceBg}
                                px={2.5}
                                py={2}
                                borderRadius="8px"
                                border="1px solid"
                                borderColor={isChecked ? "teal.300" : borderCol}
                              >
                                <Checkbox
                                  size="sm"
                                  colorScheme="teal"
                                  isChecked={isChecked}
                                  onChange={() => handleToggleAction(mod, act.key)}
                                  alignItems="flex-start"
                                >
                                  <Box mt="-1px">
                                    <HStack spacing={1.5} flexWrap="wrap">
                                      <Text fontSize="xs" fontWeight="700" color="gray.800">
                                        {act.label}
                                      </Text>
                                      {isViewKey && (
                                        <Badge colorScheme="gray" fontSize="3xs" variant="subtle">
                                          Base
                                        </Badge>
                                      )}
                                    </HStack>
                                    {!compact && act.description && (
                                      <Text fontSize="2xs" color="gray.500" mt={0.5} lineHeight="short">
                                        {act.description}
                                      </Text>
                                    )}
                                  </Box>
                                </Checkbox>
                              </Box>
                            </Tooltip>
                          );
                        })}
                      </SimpleGrid>
                    </Box>
                  )}
                </Box>
              );
            })}
          </VStack>
        )}
        <FormErrorMessage>{permissionError}</FormErrorMessage>
      </FormControl>

      {/* Step 3: Collapsed Owner-Only Governance Boundary */}
      <Box
        as="details"
        p={3}
        borderRadius="10px"
        bg={exclusionBg}
        border="1px solid"
        borderColor={exclusionBorder}
      >
        <Box
          as="summary"
          fontSize="xs"
          fontWeight="800"
          color="purple.800"
          cursor="pointer"
          _focusVisible={{ outline: "2px solid #5a189a", outlineOffset: "2px" }}
        >
          Always Restricted to Owner ({ownerOnlyMeta.length} global modules — never delegated)
        </Box>
        <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={2} mt={2.5}>
          {ownerOnlyMeta.map((item) => (
            <Box
              key={item.key}
              p={2}
              borderRadius="8px"
              bg={surfaceBg}
              border="1px solid"
              borderColor={exclusionBorder}
            >
              <Text fontSize="xs" fontWeight="700" color="purple.800">
                {item.label}
              </Text>
              {item.reason && (
                <Text fontSize="2xs" color="gray.600" mt={0.5}>
                  {item.reason}
                </Text>
              )}
            </Box>
          ))}
        </SimpleGrid>
      </Box>
    </VStack>
  );
}

AdminAccessEditor.propTypes = {
  districts: PropTypes.array,
  assignedDistricts: PropTypes.array,
  onChangeDistricts: PropTypes.func.isRequired,
  adminPermissions: PropTypes.object,
  onChangePermissions: PropTypes.func.isRequired,
  preset: PropTypes.string,
  onPresetChange: PropTypes.func,
  districtError: PropTypes.string,
  permissionError: PropTypes.string,
  modulesMeta: PropTypes.array,
  ownerOnlyMeta: PropTypes.array,
  compact: PropTypes.bool,
};
