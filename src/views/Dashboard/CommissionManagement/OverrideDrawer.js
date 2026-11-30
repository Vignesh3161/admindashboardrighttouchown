import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  AlertDescription,
  AlertIcon,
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
  SimpleGrid,
  Text,
  Textarea,
  VStack,
} from "@chakra-ui/react";
import { useUnsavedChangesGuard } from "components/common";
import FormErrorSummary from "components/feedback/FormErrorSummary";
import { getServiceCommission } from "api/commission";
import {
  canOverrideBooking,
  formatCurrency,
  formatDate,
  formatPercent,
  isValidObjectId,
  shortId,
  validatePercentage,
} from "./normalizers";

const PRESETS = [5, 10, 12, 15, 18, 20, 25];

export default function OverrideDrawer({
  isOpen,
  onClose,
  booking,
  maxAllowedPercentage = 60,
  onSubmit,
  isSubmitting = false,
  error = null,
}) {
  const [percentage, setPercentage] = useState("");
  const [reason, setReason] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [config, setConfig] = useState(null);
  const [configError, setConfigError] = useState(null);

  const bookingId = booking?.id;
  const bookingServiceId = booking?.serviceId;
  const bookingPercentage = booking?.commissionPercentage;

  const initialPercentage = booking
    ? String(bookingPercentage ?? "")
    : "";

  const block = canOverrideBooking(booking);
  const isDirty =
    isOpen &&
    (percentage !== initialPercentage || reason.trim() !== "");

  const { confirmNavigation, DiscardDialog } = useUnsavedChangesGuard({
    isDirty,
  });

  useEffect(() => {
    if (!isOpen || !bookingId) return undefined;

    setPercentage(String(bookingPercentage ?? ""));
    setReason("");
    setFieldErrors({});
    setConfig(null);
    setConfigError(null);

    let cancelled = false;
    if (isValidObjectId(bookingServiceId)) {
      (async () => {
        const { data, error: apiError } = await getServiceCommission(
          bookingServiceId
        );
        if (cancelled) return;
        if (apiError) {
          setConfigError(new Error(apiError));
        } else {
          setConfig(data?.result || null);
        }
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, bookingId, bookingPercentage, bookingServiceId]);

  const numericPercentage = Number(percentage);
  const baseAmount = booking?.baseAmount || 0;
  const totalAmount = booking?.totalAmount || baseAmount;

  const preview = useMemo(() => {
    if (!booking) return null;
    const valid =
      percentage !== "" &&
      Number.isFinite(numericPercentage) &&
      numericPercentage >= 0 &&
      numericPercentage <= maxAllowedPercentage;
    if (!valid) return null;

    const commission = Math.min(
      (baseAmount * numericPercentage) / 100,
      baseAmount
    );
    return {
      commission,
      technician: totalAmount - commission,
      delta: commission - (booking.commissionAmount || 0),
    };
  }, [
    baseAmount,
    booking,
    maxAllowedPercentage,
    numericPercentage,
    percentage,
    totalAmount,
  ]);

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

    const percentageError = validatePercentage(
      percentage,
      maxAllowedPercentage
    );
    if (percentageError) nextErrors.percentage = percentageError;
    if (!reason.trim()) {
      nextErrors.reason = "Explain why this booking needs a different rate.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    onSubmit({
      percentage: Number(percentage),
      reason: reason.trim(),
    });
  };

  if (!booking) return null;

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
              Override booking commission
            </Text>
            <Text fontSize="xs" color="gray.500" mt={0.5}>
              #{shortId(booking.bookingRef, 8)} • {booking.serviceName}
            </Text>
            <DrawerCloseButton top={4} right={4} />
          </DrawerHeader>

          <DrawerBody p={6}>
            <VStack
              as="form"
              id="commission-override-form"
              align="stretch"
              spacing={5}
              onSubmit={handleSubmit}
            >
              {error ? (
                <FormErrorSummary
                  error={error}
                  title="Could not apply this override"
                  description="The booking may have changed. Refresh and try again."
                />
              ) : null}

              {!block.allowed ? (
                <Alert status="warning" borderRadius="10px">
                  <AlertIcon />
                  <AlertDescription fontSize="sm">
                    {block.reason}
                  </AlertDescription>
                </Alert>
              ) : null}

              <Box
                p={4}
                borderRadius="12px"
                border="1px solid"
                borderColor="gray.200"
                bg="white"
              >
                <HStack justify="space-between" align="flex-start" gap={3}>
                  <Box minW="0">
                    <Text fontSize="sm" fontWeight="800" noOfLines={1}>
                      {booking.customerName}
                    </Text>
                    <Text fontSize="xs" color="gray.500">
                      {booking.customerMobile || "No phone on record"}
                    </Text>
                  </Box>
                  <VStack align="flex-end" spacing={1}>
                    <Badge
                      colorScheme={
                        String(booking.paymentStatus).toLowerCase() === "paid"
                          ? "green"
                          : "orange"
                      }
                      fontSize="10px"
                      borderRadius="full"
                    >
                      Payment: {booking.paymentStatus}
                    </Badge>
                    <Badge
                      colorScheme={
                        String(booking.settlementStatus).toLowerCase() ===
                        "settled"
                          ? "green"
                          : "gray"
                      }
                      fontSize="10px"
                      borderRadius="full"
                    >
                      Settlement: {booking.settlementStatus}
                    </Badge>
                  </VStack>
                </HStack>
                <Divider my={3} />
                <SimpleGrid columns={3} spacing={3}>
                  <Box>
                    <Text fontSize="10px" color="gray.500">
                      Booking total
                    </Text>
                    <Text fontSize="sm" fontWeight="700">
                      {formatCurrency(totalAmount)}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="10px" color="gray.500">
                      Current commission
                    </Text>
                    <Text fontSize="sm" fontWeight="700" color="teal.700">
                      {formatPercent(booking.commissionPercentage)} •{" "}
                      {formatCurrency(booking.commissionAmount)}
                    </Text>
                  </Box>
                  <Box>
                    <Text fontSize="10px" color="gray.500">
                      Booked on
                    </Text>
                    <Text fontSize="sm" fontWeight="700">
                      {formatDate(booking.createdAt)}
                    </Text>
                  </Box>
                </SimpleGrid>
              </Box>

              <Box
                p={4}
                borderRadius="12px"
                border="1px solid"
                borderColor="blue.100"
                bg="blue.50"
              >
                <Text fontSize="xs" fontWeight="700" color="blue.700">
                  SERVICE RULE
                </Text>
                {configError ? (
                  <Text fontSize="xs" color="orange.700" mt={1}>
                    Could not load the current service rule. You can still enter
                    a rate manually.
                  </Text>
                ) : (
                  <HStack justify="space-between" mt={1}>
                    <Text fontSize="sm" fontWeight="700" color="blue.800">
                      {formatPercent(
                        config?.effectivePercentage ??
                          booking.defaultCommissionPct
                      )}{" "}
                      effective rate
                    </Text>
                    <Badge
                      colorScheme={config?.activeRule ? "teal" : "gray"}
                      fontSize="10px"
                      borderRadius="full"
                    >
                      {config?.activeRule ? "Custom rule" : "Default fallback"}
                    </Badge>
                  </HStack>
                )}
              </Box>

              <FormControl
                isInvalid={Boolean(fieldErrors.percentage)}
                isDisabled={!block.allowed}
              >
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
                    placeholder="e.g. 12"
                    isDisabled={isSubmitting || !block.allowed}
                  />
                  <InputRightAddon bg="gray.50" fontSize="sm">
                    %
                  </InputRightAddon>
                </InputGroup>
                <FormHelperText fontSize="xs">
                  Allowed range: 0%–{maxAllowedPercentage}%. The technician
                  payout adjusts automatically.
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
                        isDisabled={!block.allowed}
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
                  NEW SPLIT PREVIEW
                </Text>
                {preview ? (
                  <SimpleGrid columns={3} spacing={3}>
                    <Box>
                      <Text fontSize="10px" color="gray.500">
                        Platform commission
                      </Text>
                      <Text fontSize="sm" fontWeight="800" color="teal.700">
                        {formatCurrency(preview.commission)}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="gray.500">
                        Technician payout
                      </Text>
                      <Text fontSize="sm" fontWeight="800" color="blue.700">
                        {formatCurrency(preview.technician)}
                      </Text>
                    </Box>
                    <Box>
                      <Text fontSize="10px" color="gray.500">
                        Change
                      </Text>
                      <Text
                        fontSize="sm"
                        fontWeight="800"
                        color={preview.delta >= 0 ? "green.600" : "red.600"}
                      >
                        {preview.delta >= 0 ? "+" : "−"}
                        {formatCurrency(Math.abs(preview.delta))}
                      </Text>
                    </Box>
                  </SimpleGrid>
                ) : (
                  <Text fontSize="xs" color="gray.500">
                    Enter a valid rate to preview the new split.
                  </Text>
                )}
              </Box>

              <FormControl
                isInvalid={Boolean(fieldErrors.reason)}
                isDisabled={!block.allowed}
              >
                <FormLabel fontSize="sm" fontWeight="700">
                  Reason for override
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
                  placeholder="e.g. Service was upgraded at no extra cost"
                  isDisabled={isSubmitting || !block.allowed}
                />
                <FormHelperText fontSize="xs">
                  Required for the audit trail. {reason.length}/300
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
              form="commission-override-form"
              isLoading={isSubmitting}
              loadingText="Applying"
              isDisabled={!block.allowed}
            >
              Apply override
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
      <DiscardDialog />
    </>
  );
}
