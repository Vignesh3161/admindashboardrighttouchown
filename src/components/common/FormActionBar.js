import React from "react";
import PropTypes from "prop-types";
import {
  Box,
  Flex,
  HStack,
  Button,
  Text,
  Badge,
  useColorModeValue,
} from "@chakra-ui/react";
import { FaCheck, FaTimes } from "react-icons/fa";

/**
 * FormActionBar Component
 * A sticky bottom bar for forms providing:
 * - Cancel / Back button
 * - Primary Save / Update button with loading state
 * - Unsaved changes indicator
 */
export default function FormActionBar({
  onCancel,
  onSave,
  isLoading = false,
  isDirty = false,
  saveLabel = "Save Changes",
  cancelLabel = "Cancel",
  saveDisabled = false,
  statusText,
  extraActions,
  ...rest
}) {
  const bg = useColorModeValue("rgba(255, 255, 255, 0.92)", "rgba(26, 32, 44, 0.92)");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const helperColor = useColorModeValue("gray.500", "gray.400");

  return (
    <Box
      position="sticky"
      bottom={0}
      left={0}
      right={0}
      zIndex={20}
      bg={bg}
      backdropFilter="blur(8px)"
      borderTop="1px solid"
      borderColor={borderColor}
      py={3.5}
      px={{ base: 4, md: 6 }}
      mt={8}
      boxShadow="0 -2px 10px rgba(0, 0, 0, 0.05)"
      {...rest}
    >
      <Flex
        justify="space-between"
        align="center"
        maxW="1400px"
        mx="auto"
        flexWrap="wrap"
        gap={3}
      >
        {/* Left: Status / Unsaved indicator */}
        <HStack spacing={3} align="center">
          {isDirty && (
            <Badge
              colorScheme="orange"
              variant="subtle"
              px={2.5}
              py={1}
              borderRadius="full"
              fontSize="xs"
              fontWeight="600"
            >
              Unsaved Changes
            </Badge>
          )}
          {statusText ? (
            <Text fontSize="xs" color={helperColor}>
              {statusText}
            </Text>
          ) : isDirty ? (
            <Text fontSize="xs" color={helperColor} display={{ base: "none", sm: "block" }}>
              Remember to save before leaving this page
            </Text>
          ) : null}
        </HStack>

        {/* Right: Actions */}
        <HStack spacing={3} align="center">
          {extraActions}

          {onCancel && (
            <Button
              variant="outline"
              size="md"
              onClick={onCancel}
              isDisabled={isLoading}
              borderRadius="8px"
              fontWeight="600"
              fontSize="sm"
              leftIcon={<FaTimes />}
            >
              {cancelLabel}
            </Button>
          )}

          {onSave && (
            <Button
              colorScheme="teal"
              size="md"
              onClick={onSave}
              isLoading={isLoading}
              isDisabled={saveDisabled}
              loadingText="Saving..."
              borderRadius="8px"
              fontWeight="600"
              fontSize="sm"
              leftIcon={<FaCheck />}
              boxShadow="0 1px 2px rgba(15, 118, 110, 0.2)"
            >
              {saveLabel}
            </Button>
          )}
        </HStack>
      </Flex>
    </Box>
  );
}

FormActionBar.propTypes = {
  onCancel: PropTypes.func,
  onSave: PropTypes.func,
  isLoading: PropTypes.bool,
  isDirty: PropTypes.bool,
  saveLabel: PropTypes.string,
  cancelLabel: PropTypes.string,
  saveDisabled: PropTypes.bool,
  statusText: PropTypes.string,
  extraActions: PropTypes.node,
};
