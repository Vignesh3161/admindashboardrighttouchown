import React, { useEffect, useCallback, useRef } from "react";
import PropTypes from "prop-types";
import {
  Box,
  Flex,
  HStack,
  Button,
  Badge,
  useColorModeValue,
} from "@chakra-ui/react";

/**
 * Accessible SegmentedTabs Component
 * - role="tablist" with arrow-key keyboard navigation (Left/Right/Home/End)
 * - Badge counts for each tab
 * - Persists active tab to sessionStorage or URL param so refresh/back retains state
 */
export default function SegmentedTabs({
  tabs = [],
  activeTab,
  onChange,
  storageKey,
  size = "md",
  ...rest
}) {
  const containerBg = useColorModeValue("gray.100", "gray.800");
  const activeBg = useColorModeValue("white", "gray.700");
  const activeColor = useColorModeValue("teal.700", "teal.200");
  const inactiveColor = useColorModeValue("gray.600", "gray.400");
  const activeBorderColor = useColorModeValue("gray.200", "gray.600");
  const inactiveHoverBg = useColorModeValue("blackAlpha.50", "whiteAlpha.100");
  const inactiveHoverColor = useColorModeValue("gray.800", "gray.200");
  const tabRefs = useRef([]);

  // Restore persisted tab on mount if activeTab not specified or onChange provided
  useEffect(() => {
    if (storageKey && !activeTab) {
      const saved = sessionStorage.getItem(storageKey);
      if (saved && tabs.some((t) => t.id === saved)) {
        onChange(saved);
      }
    }
  }, [storageKey, activeTab, tabs, onChange]);

  const handleTabClick = useCallback(
    (id) => {
      if (storageKey) {
        sessionStorage.setItem(storageKey, id);
      }
      onChange(id);
    },
    [onChange, storageKey]
  );

  const handleKeyDown = useCallback(
    (e, index) => {
      let targetIndex = null;
      if (e.key === "ArrowRight") {
        targetIndex = (index + 1) % tabs.length;
      } else if (e.key === "ArrowLeft") {
        targetIndex = (index - 1 + tabs.length) % tabs.length;
      } else if (e.key === "Home") {
        targetIndex = 0;
      } else if (e.key === "End") {
        targetIndex = tabs.length - 1;
      }

      if (targetIndex !== null) {
        e.preventDefault();
        const targetTab = tabs[targetIndex];
        if (targetTab && !targetTab.disabled) {
          handleTabClick(targetTab.id);
          tabRefs.current[targetIndex]?.focus();
        }
      }
    },
    [tabs, handleTabClick]
  );

  return (
    <Box
      role="tablist"
      aria-label="Section tabs"
      bg={containerBg}
      p={1}
      borderRadius="10px"
      display="inline-flex"
      maxW="100%"
      overflowX="auto"
      css={{
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
      }}
      {...rest}
    >
      <HStack spacing={1} align="center">
        {tabs.map((tab, idx) => {
          const isActive = activeTab === tab.id;
          return (
            <Button
              key={tab.id}
              ref={(el) => (tabRefs.current[idx] = el)}
              role="tab"
              aria-selected={isActive}
              aria-controls={`tabpanel-${tab.id}`}
              tabIndex={isActive ? 0 : -1}
              size={size}
              onClick={() => handleTabClick(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              isDisabled={tab.disabled}
              bg={isActive ? activeBg : "transparent"}
              color={isActive ? activeColor : inactiveColor}
              fontWeight={isActive ? "600" : "500"}
              fontSize={size === "sm" ? "xs" : "sm"}
              px={3.5}
              py={1.5}
              h="auto"
              minH={size === "sm" ? "32px" : "36px"}
              borderRadius="8px"
              boxShadow={
                isActive
                  ? "0 1px 2px rgba(0, 0, 0, 0.06), 0 1px 1px rgba(0, 0, 0, 0.04)"
                  : "none"
              }
              border="1px solid"
              borderColor={isActive ? activeBorderColor : "transparent"}
              transition="all 0.15s ease-in-out"
              _hover={{
                bg: isActive ? activeBg : inactiveHoverBg,
                color: isActive ? activeColor : inactiveHoverColor,
              }}
              _focus={{
                boxShadow: "outline",
              }}
              leftIcon={tab.icon ? <tab.icon /> : undefined}
            >
              <HStack spacing={2} align="center">
                <Box as="span">{tab.label}</Box>
                {tab.count !== undefined && tab.count !== null && (
                  <Badge
                    borderRadius="full"
                    px={2}
                    py={0.2}
                    fontSize="xs"
                    fontWeight="600"
                    colorScheme={isActive ? "teal" : "gray"}
                    variant={isActive ? "solid" : "subtle"}
                  >
                    {tab.count}
                  </Badge>
                )}
              </HStack>
            </Button>
          );
        })}
      </HStack>
    </Box>
  );
}

SegmentedTabs.propTypes = {
  tabs: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      label: PropTypes.string.isRequired,
      count: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
      icon: PropTypes.elementType,
      disabled: PropTypes.bool,
    })
  ).isRequired,
  activeTab: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  storageKey: PropTypes.string,
  size: PropTypes.oneOf(["sm", "md", "lg"]),
};
