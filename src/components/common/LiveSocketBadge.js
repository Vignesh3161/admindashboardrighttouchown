import React from "react";
import PropTypes from "prop-types";
import { Badge, Box, HStack, Text, useColorModeValue } from "@chakra-ui/react";
import { useAppSelector } from "store/hooks";
import { selectSocketStatus } from "store/slices/notificationsSlice";

const STATUS_META = {
  connected: {
    label: "Live",
    colorScheme: "green",
    dotColor: "#22C55E",
  },
  connecting: {
    label: "Connecting",
    colorScheme: "yellow",
    dotColor: "#EAB308",
  },
  reconnecting: {
    label: "Reconnecting",
    colorScheme: "orange",
    dotColor: "#F97316",
  },
  disconnected: {
    label: "Offline",
    colorScheme: "red",
    dotColor: "#EF4444",
  },
  idle: {
    label: "Standby",
    colorScheme: "gray",
    dotColor: "#94A3B8",
  },
};

export default function LiveSocketBadge({ compact = false, ariaLabel }) {
  const socketStatus = useAppSelector(selectSocketStatus);
  const meta = STATUS_META[socketStatus] || STATUS_META.idle;
  const bg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.700");

  if (compact) {
    return (
      <Badge
        colorScheme={meta.colorScheme}
        variant="subtle"
        borderRadius="full"
        px={2}
        py={0.5}
        fontSize="2xs"
        display="inline-flex"
        alignItems="center"
        gap={1.5}
        aria-label={ariaLabel || `Socket status: ${meta.label}`}
      >
        <Box
          w="6px"
          h="6px"
          borderRadius="full"
          bg={meta.dotColor}
          aria-hidden="true"
        />
        <Text as="span" fontWeight="700">
          {meta.label}
        </Text>
      </Badge>
    );
  }

  return (
    <HStack
      spacing={1.5}
      px={2.5}
      py={1}
      border="1px solid"
      borderColor={borderColor}
      borderRadius="full"
      bg={bg}
      aria-label={ariaLabel || `Live socket connection: ${meta.label}`}
    >
      <Box
        w="7px"
        h="7px"
        borderRadius="full"
        bg={meta.dotColor}
        boxShadow={socketStatus === "connected" ? `0 0 0 2px rgba(34, 197, 94, 0.2)` : "none"}
        aria-hidden="true"
      />
      <Text fontSize="2xs" fontWeight="700" color={socketStatus === "connected" ? "green.700" : "gray.600"}>
        {meta.label}
      </Text>
    </HStack>
  );
}

LiveSocketBadge.propTypes = {
  compact: PropTypes.bool,
  ariaLabel: PropTypes.string,
};
