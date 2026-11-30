import React, { useEffect, useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Divider,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  FormControl,
  FormHelperText,
  FormLabel,
  HStack,
  Input,
  InputGroup,
  InputRightAddon,
  Select,
  SimpleGrid,
  Text,
  Textarea,
  VStack,
} from "@chakra-ui/react";
import { useUnsavedChangesGuard } from "components/common";
import FormErrorSummary from "components/feedback/FormErrorSummary";
import {
  formatCurrency,
  formatPercent,
  validatePercentage,
} from "./normalizers";

const PRESETS = [5, 10, 12, 15, 18, 20, 25];

export default function RuleDrawer({
  isOpen,
  onClose,
  item,
  serviceOptions,
  maxAllowedPercentage = 60,
  platformFallbackPercentage = 0,
  onSubmit,
  isSubmitting = false,
  error = null,
}) {
  const isEditing = Boolean(item);

  const [serviceId, setServiceId] = useState("");
  const [percentage, setPercentage] = useState("");
  const [reason, setReason] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const initialServiceId = item?.id || serviceOptions[0]?.id || "";
  const initialPercentage = item
    ? String(item.effectivePercentage)
    : String(platformFallbackPercentage ?? "");

  const isDirty =
    isOpen &&
    (serviceId !== initialServiceId ||
      percentage !== initialPercentage ||
      reason.trim() !== "");

  const { confirmNavigation, DiscardDialog } = useUnsavedChangesGuard({
    isDirty,
  });

  useEffect(() => {
    if (!isOpen) return;
    setServiceId(initialServiceId);
    setPercentage(initialPercentage);
    setReason("");
    setFieldErrors({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, item?.id]);

  const selectedService =
    item || serviceOptions.find((service) => service.id === serviceId) || null;

  const sortedOptions = useMemo(
    () =>
      [...serviceOptions].sort((a, b) =>
        a.serviceName.localeCompare(b.serviceName)
      ),
    [serviceOptions]
  );

  const numericPercentage = Number(percentage);
  const validPercentage =
    percentage !== "" &&
    Number.isFinite(numericPercentage) &&
    numericPercentage >= 0 &&
    numericPercentage <= maxAllowedPercentage;

  const previewBase = selectedService
    ? selectedService.discountedPrice || selectedService.serviceCost || 0
    : 0;

  const preview = useMemo(() => {
    if (!previewBase || !validPercentage) return null;
    const commission = (previewBase * numericPercentage) / 100;
    return {
      base: previewBase,
      commission,
      technician: previewBase - commission,
    };
  }, [previewBase, numericPercentage, validPercentage]);

  const handleRequestClose = () => {
    if (isSubmitting) return;
    if (isDirty) {
      confirmNavigation(onClose);
      return;
    }
    onClose();
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const nextErrors = {};

    if (!isEditing && !serviceId) {
      nextErrors.serviceId = "Select a service to set a rate.";
    }

    const percentageError = validatePercentage(
      percentage,
      maxAllowedPercentage
    );
    if (percentageError) nextErrors.percentage = percentageError;

    if (!reason.trim()) {
      nextErrors.reason = "Add a short reason for this change.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    onSubmit({
      serviceId: item?.id || serviceId,
      percentage: Number(percentage),
      reason: reason.trim(),
    });
  };

  return (
    <>
      <Drawer
        isOpen={isOpen}
        placement="right"
        size="md"
        onClose={handleRequestClose}
        closeOnOverlayClick={!isSubmitting}
        closeOnEsc={!isSubmitting}
      >
        <DrawerOverlay backdropFilter="blur(3px)" />
        <DrawerContent>
          <DrawerHeader
            borderBottomWidth="1px"
            borderColor="gray.100"
            bg="gray.50"
            py={4}
          >
            <Text fontSize="md" fontWeight="800">
              {isEditing ? "Edit commission rate" : "Set commission rate"}
            </Text>
            <Text fontSize="xs" color="gray.500" mt={0.5}>
              {selectedService?.serviceName ||
                "Choose a service and define the platform rate."}
            </Text>
            <DrawerCloseButton top={4} right={4} />
          </DrawerHeader>

          <DrawerBody p={6}>
            <VStack
              as="form"
              id="commission-rate-form"
              align="stretch"
              spacing={5}
              onSubmit={handleSubmit}
            >
              {error ? (
                <FormErrorSummary
                  error={error}
                  title="Could not save this rate"
                  description="Please review the form and try again."
                />
              ) : null}

              {isEditing ? (
                <Box
                  p={4}
                  borderRadius="12px"
                  border="1px solid"
                  borderColor="gray.200"
                  bg="white"
                >
                  <Text fontSize="xs" color="gray.500" fontWeight="600">
                    SERVICE
                  </Text>
                  <Text fontSize="sm" fontWeight="800" mt={1}>
                    {item.serviceName}
                  </Text>
                  <Text fontSize="xs" color="gray.500">
                    {item.category}
                  </Text>
                </Box>
              ) : (
                <FormControl isInvalid={Boolean(fieldErrors.serviceId)}>
                  <FormLabel fontSize="sm" fontWeight="700">
                    Service
                  </FormLabel>
                  <Select
                    size="sm"
                    borderRadius="8px"
                    value={serviceId}
                    onChange={(event) => {
                      setServiceId(event.target.value);
                      setFieldErrors((previous) => ({
                        ...previous,
                        serviceId: undefined,
                      }));
                    }}
                    placeholder="Select a service"
                  >
                    {sortedOptions.map((service) => (
                      <option key={service.id} value={service.id}>
                        {service.serviceName}
                      </option>
                    ))}
                  </Select>
                  {fieldErrors.serviceId ? (
                    <FormHelperText color="red.500" fontSize="xs">
                      {fieldErrors.serviceId}
                    </FormHelperText>
                  ) : null}
                </FormControl>
              )}

              <Box
                p={4}
                borderRadius="12px"
                border="1px solid"
                borderColor="teal.100"
                bg="teal.50"
              >
                <HStack justify="space-between" align="center">
                  <Box>
                    <Text fontSize="xs" color="teal.700" fontWeight="600">
                      CURRENT EFFECTIVE RATE
                    </Text>
                    <Text fontSize="2xl" fontWeight="800" color="teal.800">
                      {formatPercent(
                        selectedService?.effectivePercentage ??
                          platformFallbackPercentage
                      )}
                    </Text>
                  </Box>
                  <Badge
                    colorScheme={selectedService?.isCustom ? "teal" : "gray"}
                    borderRadius="full"
                    px={2.5}
                    py={1}
                  >
                    {selectedService?.isCustom
                      ? "Custom rule"
                      : "Default fallback"}
                  </Badge>
                </HStack>
              </Box>

              <FormControl isInvalid={Boolean(fieldErrors.percentage)}>
                <FormLabel fontSize="sm" fontWeight="700">
                  New commission rate
                </FormLabel>
                <InputGroup size="sm">
                  <Input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={maxAllowedPercentage}
                    step={0.5}
                    value={percentage}
                    onChange={(event) => {
                      setPercentage(event.target.value);
                      setFieldErrors((previous) => ({
                        ...previous,
                        percentage: undefined,
                      }));
                    }}
                    borderRadius="8px"
                    placeholder="e.g. 15"
                    isDisabled={isSubmitting}
                  />
                  <InputRightAddon bg="gray.50" fontSize="sm">
                    %
                  </InputRightAddon>
                </InputGroup>
                <FormHelperText fontSize="xs">
                  Enter a value between 0% and {maxAllowedPercentage}%. The
                  platform default is {formatPercent(platformFallbackPercentage)}.
                </FormHelperText>
                {fieldErrors.percentage ? (
                  <FormHelperText color="red.500" fontSize="xs">
                    {fieldErrors.percentage}
                  </FormHelperText>
                ) : null}
                <HStack spacing={2} mt={3} wrap="wrap">
                  {PRESETS.filter((preset) => preset <= maxAllowedPercentage).map(
                    (preset) => (
                      <Button
                        key={preset}
                        size="xs"
                        variant={
                          Number(percentage) === preset ? "solid" : "outline"
                        }
                        colorScheme="teal"
                        borderRadius="full"
                        onClick={() => {
                          setPercentage(String(preset));
                          setFieldErrors((previous) => ({
                            ...previous,
                            percentage: undefined,
                          }));
                        }}
                      >
                        {preset}%
                      </Button>
                    )
                  )}
                </HStack>
              </FormControl>

              <Box
                p={4}
                borderRadius="12px"
                border="1px dashed"
                borderColor="gray.200"
                bg="gray.50"
              >
                <Text fontSize="xs" fontWeight="700" color="gray.600" mb={2}>
                  EARNINGS PREVIEW
                </Text>
                {preview ? (
                  <SimpleGrid columns={3} spacing={3}>
                    <Box>
                      <Text fontSize="10px" color="gray.500">
                        Service price
                      </Text>
                      <Text fontSize="sm" fontWeight="700">
                        {formatCurrency(preview.base)}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="gray.500">
                        Platform earns
                      </Text>
                      <Text fontSize="sm" fontWeight="700" color="teal.700">
                        {formatCurrency(preview.commission)}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="gray.500">
                        Technician gets
                      </Text>
                      <Text fontSize="sm" fontWeight="700" color="blue.700">
                        {formatCurrency(preview.technician)}
                      </Text>
                    </Box>
                  </SimpleGrid>
                ) : (
                  <Text fontSize="xs" color="gray.500">
                    Enter a valid rate to preview the split.
                  </Text>
                )}
              </Box>

              <Divider />

              <FormControl isInvalid={Boolean(fieldErrors.reason)}>
                <FormLabel fontSize="sm" fontWeight="700">
                  Reason for change
                </FormLabel>
                <Textarea
                  size="sm"
                  rows={3}
                  borderRadius="8px"
                  value={reason}
                  maxLength={300}
                  onChange={(event) => {
                    setReason(event.target.value);
                    setFieldErrors((previous) => ({
                      ...previous,
                      reason: undefined,
                    }));
                  }}
                  placeholder="e.g. Updated margin for AC repair services"
                  isDisabled={isSubmitting}
                />
                <FormHelperText fontSize="xs">
                  This reason is stored in the audit trail. {reason.length}/300
                </FormHelperText>
                {fieldErrors.reason ? (
                  <FormHelperText color="red.500" fontSize="xs">
                    {fieldErrors.reason}
                  </FormHelperText>
                ) : null}
              </FormControl>
            </VStack>
          </DrawerBody>

          <DrawerFooter borderTopWidth="1px" borderColor="gray.100" bg="gray.50">
            <Button
              size="sm"
              variant="ghost"
              mr={3}
              onClick={handleRequestClose}
              isDisabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              colorScheme="teal"
              type="submit"
              form="commission-rate-form"
              isLoading={isSubmitting}
              loadingText="Saving"
            >
              {isEditing ? "Save rate" : "Set rate"}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
      <DiscardDialog />
    </>
  );
}
