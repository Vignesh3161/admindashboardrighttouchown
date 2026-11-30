import React from "react";
import PropTypes from "prop-types";
import { Box, Flex, HStack, Text, Button, Icon } from "@chakra-ui/react";
import { FaExclamationCircle, FaUndo, FaCheck } from "react-icons/fa";

export default function FormActionBar({
  isDirty,
  onReset,
  onSave,
  saving = false,
}) {
  if (!isDirty) return null;

  return (
    <Box
      position="sticky"
      bottom={4}
      zIndex={20}
      mt={6}
      p={3}
      bg="gray.900"
      color="white"
      borderRadius="xl"
      boxShadow="2xl"
      border="1px solid"
      borderColor="gray.700"
      animation="slideUp 0.25s ease-out"
    >
      <Flex
        direction={{ base: "column", sm: "row" }}
        justify="space-between"
        align="center"
        gap={3}
        px={2}
      >
        <HStack spacing={2.5}>
          <Icon as={FaExclamationCircle} color="yellow.400" boxSize={4} />
          <Box>
            <Text fontSize="sm" fontWeight="bold">
              Unsaved Policy Changes
            </Text>
            <Text fontSize="xs" color="gray.400">
              You have modified policy parameters. Changes will take effect upon publishing.
            </Text>
          </Box>
        </HStack>

        <HStack spacing={3} w={{ base: "full", sm: "auto" }} justify="flex-end">
          <Button
            size="sm"
            variant="ghost"
            color="gray.300"
            _hover={{ bg: "gray.800", color: "white" }}
            leftIcon={<Icon as={FaUndo} boxSize={3} />}
            onClick={onReset}
            isDisabled={saving}
          >
            Reset
          </Button>
          <Button
            size="sm"
            colorScheme="teal"
            bg="teal.500"
            _hover={{ bg: "teal.600" }}
            leftIcon={<Icon as={FaCheck} boxSize={3} />}
            onClick={onSave}
            isLoading={saving}
            loadingText="Saving..."
          >
            Save Changes
          </Button>
        </HStack>
      </Flex>
    </Box>
  );
}

FormActionBar.propTypes = {
  isDirty: PropTypes.bool.isRequired,
  onReset: PropTypes.func.isRequired,
  onSave: PropTypes.func.isRequired,
  saving: PropTypes.bool,
};
