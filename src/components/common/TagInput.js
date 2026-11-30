import React, { useState, useCallback } from "react";
import PropTypes from "prop-types";
import {
  Box,
  Flex,
  Input,
  Tag,
  TagLabel,
  TagCloseButton,
  Text,
  useColorModeValue,
  HStack,
} from "@chakra-ui/react";

/**
 * TagInput Component
 * Chips/Tags input for string arrays (e.g., "whatIncluded", "whatNotIncluded", "serviceHighlights").
 * - Press Enter or comma (,) to add a tag
 * - Press Backspace in an empty input to remove the last tag
 * - Automatic trimming and deduplication
 * - Strictly produces and manages string[]
 */
export default function TagInput({
  value = [],
  onChange,
  placeholder = "Type and press Enter...",
  maxTags = 30,
  isDisabled = false,
  isReadOnly = false,
  colorScheme = "teal",
  helperText,
  ...rest
}) {
  const [inputValue, setInputValue] = useState("");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const focusBorderColor = useColorModeValue("teal.500", "teal.300");
  const bg = useColorModeValue("white", "gray.800");
  const helperColor = useColorModeValue("gray.500", "gray.400");
  const countColor = useColorModeValue("gray.400", "gray.500");

  const tags = Array.isArray(value) ? value : [];

  const addTag = useCallback(
    (tagText) => {
      const clean = tagText.trim();
      if (!clean) return;
      if (tags.length >= maxTags) return;

      // Deduplicate case-insensitively
      const isDuplicate = tags.some(
        (t) => t.toLowerCase() === clean.toLowerCase()
      );
      if (!isDuplicate) {
        onChange([...tags, clean]);
      }
      setInputValue("");
    },
    [tags, maxTags, onChange]
  );

  const removeTag = useCallback(
    (indexToRemove) => {
      if (isDisabled || isReadOnly) return;
      onChange(tags.filter((_, idx) => idx !== indexToRemove));
    },
    [tags, isDisabled, isReadOnly, onChange]
  );

  const handleKeyDown = (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(inputValue);
    } else if (e.key === "Backspace" && !inputValue && tags.length > 0) {
      e.preventDefault();
      removeTag(tags.length - 1);
    }
  };

  const handleBlur = () => {
    if (inputValue.trim()) {
      addTag(inputValue);
    }
  };

  return (
    <Box w="100%" {...rest}>
      <Flex
        wrap="wrap"
        align="center"
        gap={2}
        p={2.5}
        minH="44px"
        bg={bg}
        border="1px solid"
        borderColor={borderColor}
        borderRadius="8px"
        transition="border-color 0.2s, box-shadow 0.2s"
        _focusWithin={{
          borderColor: focusBorderColor,
          boxShadow: `0 0 0 1px ${focusBorderColor}`,
        }}
        opacity={isDisabled ? 0.6 : 1}
        cursor={isDisabled ? "not-allowed" : "text"}
      >
        {tags.map((tag, idx) => (
          <Tag
            key={`${tag}-${idx}`}
            size="md"
            borderRadius="full"
            variant="subtle"
            colorScheme={colorScheme}
            py={1}
            px={2.5}
          >
            <TagLabel fontSize="xs" fontWeight="500">
              {tag}
            </TagLabel>
            {!isDisabled && !isReadOnly && (
              <TagCloseButton
                onClick={(e) => {
                  e.stopPropagation();
                  removeTag(idx);
                }}
              />
            )}
          </Tag>
        ))}

        {!isDisabled && !isReadOnly && tags.length < maxTags && (
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            placeholder={tags.length === 0 ? placeholder : "Add another..."}
            variant="unstyled"
            fontSize="sm"
            px={2}
            py={1}
            flex="1"
            minW="140px"
          />
        )}
      </Flex>

      <HStack justify="space-between" mt={1.5} px={1}>
        {helperText && (
          <Text fontSize="2xs" color={helperColor}>
            {helperText}
          </Text>
        )}
        <Text
          fontSize="2xs"
          color={countColor}
          ml="auto"
        >
          {tags.length}/{maxTags} items
        </Text>
      </HStack>
    </Box>
  );
}

TagInput.propTypes = {
  value: PropTypes.arrayOf(PropTypes.string),
  onChange: PropTypes.func.isRequired,
  placeholder: PropTypes.string,
  maxTags: PropTypes.number,
  isDisabled: PropTypes.bool,
  isReadOnly: PropTypes.bool,
  colorScheme: PropTypes.string,
  helperText: PropTypes.string,
};
