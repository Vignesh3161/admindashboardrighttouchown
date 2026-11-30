import React from "react";
import PropTypes from "prop-types";
import {
  Box,
  Flex,
  Heading,
  Text,
  HStack,
  useColorModeValue,
} from "@chakra-ui/react";

/**
 * FormSection Component
 * A clean, flat card container for organizing form fields into semantic sections
 * (e.g., Basic Information, Pricing & Inventory, Media, Scope of Work).
 */
export default function FormSection({
  title,
  description,
  badge,
  action,
  children,
  icon,
  ...rest
}) {
  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");
  const titleColor = useColorModeValue("gray.900", "white");
  const descColor = useColorModeValue("gray.500", "gray.400");
  const headerBorderColor = useColorModeValue("gray.100", "gray.700");
  const headerBg = useColorModeValue("gray.50", "gray.850");
  const iconBg = useColorModeValue("teal.50", "teal.900");
  const iconColor = useColorModeValue("teal.700", "teal.200");

  return (
    <Box
      bg={cardBg}
      borderRadius="12px"
      border="1px solid"
      borderColor={borderColor}
      boxShadow="0 1px 3px 0 rgba(0, 0, 0, 0.03)"
      mb={6}
      overflow="hidden"
      {...rest}
    >
      {(title || description || action) && (
        <Flex
          justify="space-between"
          align="flex-start"
          px={{ base: 4, md: 6 }}
          py={4}
          borderBottom="1px solid"
          borderColor={headerBorderColor}
          bg={headerBg}
          gap={3}
        >
          <Box flex="1">
            <HStack spacing={2.5} align="center">
              {icon && (
                <Box
                  p={1.5}
                  borderRadius="6px"
                  bg={iconBg}
                  color={iconColor}
                  display="flex"
                  alignItems="center"
                  justifyContent="center"
                >
                  {icon}
                </Box>
              )}
              <Heading
                as="h3"
                fontSize="md"
                fontWeight="700"
                color={titleColor}
                letterSpacing="-0.01em"
              >
                {title}
              </Heading>
              {badge}
            </HStack>
            {description && (
              <Text fontSize="xs" color={descColor} mt={1} lineHeight="tall">
                {description}
              </Text>
            )}
          </Box>
          {action && <Box flexShrink={0}>{action}</Box>}
        </Flex>
      )}

      <Box p={{ base: 4, md: 6 }}>{children}</Box>
    </Box>
  );
}

FormSection.propTypes = {
  title: PropTypes.string,
  description: PropTypes.string,
  badge: PropTypes.node,
  action: PropTypes.node,
  children: PropTypes.node.isRequired,
  icon: PropTypes.node,
};
