import React, { useState, useEffect, useCallback } from "react";
import PropTypes from "prop-types";
import {
  HStack,
  Switch,
  Spinner,
  Text,
  Tooltip,
} from "@chakra-ui/react";
import { useAppToast } from "components/feedback";
import StatusBadge from "./StatusBadge";
import ConfirmDialog from "./ConfirmDialog";

/**
 * InlineStatusSwitch Component
 * - Row-level switch with StatusBadge
 * - Optimistic UI update with rollback on error
 * - Loading lock while async onToggle is in-flight
 * - ConfirmDialog with impact statement when deactivating high-impact items
 */
export default function InlineStatusSwitch({
  isActive = true,
  onToggle,
  itemName = "item",
  itemType = "item",
  needsConfirmationOnDeactivate = false,
  impactStatement,
  isDisabled = false,
  size = "md",
  ...rest
}) {
  const [optimisticActive, setOptimisticActive] = useState(Boolean(isActive));
  const [isLoading, setIsLoading] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const toast = useAppToast();

  // Keep optimistic state in sync when parent prop changes
  useEffect(() => {
    setOptimisticActive(Boolean(isActive));
  }, [isActive]);

  const executeToggle = useCallback(
    async (nextState) => {
      const prevState = optimisticActive;
      setOptimisticActive(nextState);
      setIsLoading(true);

      try {
        await onToggle(nextState);
        toast({
          title: `${itemType.charAt(0).toUpperCase() + itemType.slice(1)} ${nextState ? "activated" : "deactivated"}`,
          description: `"${itemName}" is now ${nextState ? "Active" : "Inactive"}.`,
          status: "success",
          duration: 3000,
          isClosable: true,
          position: "top-right",
        });
      } catch (err) {
        // Rollback state on error
        setOptimisticActive(prevState);
        const errorMsg =
          err?.response?.data?.message ||
          err?.message ||
          `Failed to update ${itemType} status.`;
        toast({
          title: "Update failed",
          description: errorMsg,
          status: "error",
          duration: 4000,
          isClosable: true,
          position: "top-right",
        });
      } finally {
        setIsLoading(false);
      }
    },
    [optimisticActive, onToggle, itemType, itemName, toast]
  );

  const handleSwitchChange = (e) => {
    const nextState = e.target.checked;

    // If turning off and confirmation is required, confirm first
    if (!nextState && needsConfirmationOnDeactivate) {
      setIsConfirmOpen(true);
      return;
    }

    executeToggle(nextState);
  };

  const handleConfirmDeactivate = () => {
    setIsConfirmOpen(false);
    executeToggle(false);
  };

  const handleCancelDeactivate = () => {
    setIsConfirmOpen(false);
  };

  return (
    <>
      <HStack
        spacing={2.5}
        align="center"
        onClick={(e) => e.stopPropagation()}
        {...rest}
      >
        <Tooltip
          label={
            isDisabled
              ? "Status cannot be toggled right now"
              : optimisticActive
              ? "Click to deactivate"
              : "Click to activate"
          }
          fontSize="xs"
          placement="top"
        >
          <Switch
            isChecked={optimisticActive}
            onChange={handleSwitchChange}
            isDisabled={isDisabled || isLoading}
            colorScheme="teal"
            size={size}
            aria-label={`Toggle status for ${itemName}`}
          />
        </Tooltip>

        {isLoading ? (
          <Spinner size="xs" color="teal.500" speed="0.65s" />
        ) : (
          <StatusBadge status={optimisticActive ? "Active" : "Inactive"} />
        )}
      </HStack>

      {/* Confirmation modal before deactivating high-impact entities */}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        onClose={handleCancelDeactivate}
        onConfirm={handleConfirmDeactivate}
        title={`Deactivate ${itemType}?`}
        description={`Are you sure you want to deactivate "${itemName}"?`}
        impactStatement={
          impactStatement ||
          `Deactivating this ${itemType} will make it immediately unavailable to customers in the catalog.`
        }
        confirmLabel="Deactivate"
        confirmColorScheme="red"
        cancelLabel="Keep Active"
      />
    </>
  );
}

InlineStatusSwitch.propTypes = {
  isActive: PropTypes.bool,
  onToggle: PropTypes.func.isRequired,
  itemName: PropTypes.string,
  itemType: PropTypes.string,
  needsConfirmationOnDeactivate: PropTypes.bool,
  impactStatement: PropTypes.string,
  isDisabled: PropTypes.bool,
  size: PropTypes.oneOf(["sm", "md"]),
};
