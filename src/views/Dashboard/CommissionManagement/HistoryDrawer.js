import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Center,
  Drawer,
  DrawerBody,
  DrawerCloseButton,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerOverlay,
  Flex,
  HStack,
  Icon,
  Spinner,
  Text,
  VStack,
} from "@chakra-ui/react";
import { FaArrowRight, FaHistory } from "react-icons/fa";
import { getAuditLogs } from "api/audit";
import { EmptyState } from "components/common";
import ErrorState from "components/feedback/ErrorState";
import {
  actorLabel,
  formatDateTime,
  formatPercent,
  getAuditRateChange,
  isValidObjectId,
  normalizeAuditLog,
} from "./normalizers";

export default function HistoryDrawer({
  isOpen,
  onClose,
  item,
  platformFallbackPercentage = 0,
}) {
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadHistory = useCallback(async () => {
    if (!item?.id || !isValidObjectId(item.id)) return;
    setIsLoading(true);
    setError(null);

    try {
      const { data, error: apiError } = await getAuditLogs({
        targetType: "Service",
        targetId: item.id,
        action: "COMMISSION_RULE_CREATED",
        limit: 50,
      });
      if (apiError) throw new Error(apiError);

      const result = data?.result || {};
      const list = Array.isArray(result.logs)
        ? result.logs
        : Array.isArray(result)
        ? result
        : [];
      setLogs(list.map(normalizeAuditLog));
    } catch (loadError) {
      setError(loadError);
      setLogs([]);
    } finally {
      setIsLoading(false);
    }
  }, [item?.id]);

  useEffect(() => {
    if (isOpen && item?.id && isValidObjectId(item.id)) {
      loadHistory();
    } else {
      setLogs([]);
      setError(null);
    }
  }, [isOpen, item?.id, loadHistory]);

  const sortedLogs = useMemo(
    () =>
      [...logs].sort(
        (a, b) =>
          new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      ),
    [logs]
  );

  return (
    <Drawer isOpen={isOpen} placement="right" size="md" onClose={onClose}>
      <DrawerOverlay backdropFilter="blur(3px)" />
      <DrawerContent>
        <DrawerHeader borderBottomWidth="1px" borderColor="gray.100" bg="gray.50" py={4}>
          <HStack spacing={3}>
            <Flex
              w="36px"
              h="36px"
              borderRadius="10px"
              bg="blue.50"
              color="blue.600"
              align="center"
              justify="center"
            >
              <Icon as={FaHistory} boxSize={4} />
            </Flex>
            <Box>
              <Text fontSize="md" fontWeight="800">
                Rate history
              </Text>
              <Text fontSize="xs" color="gray.500">
                {item?.serviceName || "Service"}
              </Text>
            </Box>
          </HStack>
          <DrawerCloseButton top={4} right={4} />
        </DrawerHeader>

        <DrawerBody p={6}>
          <VStack align="stretch" spacing={4}>
            <Flex
              justify="space-between"
              align="center"
              p={3}
              borderRadius="10px"
              bg="teal.50"
              border="1px solid"
              borderColor="teal.100"
            >
              <Box>
                <Text fontSize="10px" color="teal.700" fontWeight="700">
                  EFFECTIVE NOW
                </Text>
                <Text fontSize="lg" fontWeight="800" color="teal.800">
                  {formatPercent(item?.effectivePercentage)}
                </Text>
              </Box>
              <Box textAlign="right">
                <Text fontSize="10px" color="gray.500" fontWeight="700">
                  PLATFORM DEFAULT
                </Text>
                <Text fontSize="sm" fontWeight="700" color="gray.700">
                  {formatPercent(platformFallbackPercentage)}
                </Text>
              </Box>
            </Flex>

            {isLoading ? (
              <Center py={10}>
                <VStack spacing={3}>
                  <Spinner size="md" color="teal.500" />
                  <Text fontSize="xs" color="gray.500">
                    Loading rate changes...
                  </Text>
                </VStack>
              </Center>
            ) : error ? (
              <ErrorState
                compact
                error={error}
                title="Could not load rate history"
                onRetry={loadHistory}
              />
            ) : sortedLogs.length === 0 ? (
              <EmptyState
                height="220px"
                icon={FaHistory}
                title="No rate changes yet"
                description="Changes to this service's commission rate will appear here."
              />
            ) : (
              <VStack align="stretch" spacing={0}>
                {sortedLogs.map((log, index) => {
                  const change = getAuditRateChange(log);
                  const isLast = index === sortedLogs.length - 1;
                  return (
                    <HStack key={log.id || index} align="flex-start" spacing={3}>
                      <VStack spacing={0} align="center" pt={1}>
                        <Box
                          w="9px"
                          h="9px"
                          borderRadius="full"
                          bg="teal.500"
                          border="2px solid"
                          borderColor="teal.100"
                        />
                        {!isLast ? (
                          <Box w="2px" flex="1" minH="48px" bg="gray.200" />
                        ) : null}
                      </VStack>
                      <Box flex="1" pb={5} minW="0">
                        <HStack spacing={2} wrap="wrap">
                          <Text fontSize="sm" fontWeight="700" color="gray.800">
                            {change.beforePercentage !== null
                              ? formatPercent(change.beforePercentage)
                              : "—"}
                          </Text>
                          <Icon as={FaArrowRight} boxSize={2.5} color="gray.400" />
                          <Text fontSize="sm" fontWeight="800" color="teal.700">
                            {change.afterPercentage !== null
                              ? formatPercent(change.afterPercentage)
                              : "—"}
                          </Text>
                          <Badge colorScheme="teal" fontSize="10px" borderRadius="full">
                            Rate update
                          </Badge>
                        </HStack>
                        {log.reason ? (
                          <Text fontSize="xs" color="gray.600" mt={1.5}>
                            {log.reason}
                          </Text>
                        ) : null}
                        <Text fontSize="10px" color="gray.400" mt={1.5}>
                          {actorLabel(log)} • {formatDateTime(log.createdAt)}
                        </Text>
                      </Box>
                    </HStack>
                  );
                })}
              </VStack>
            )}
          </VStack>
        </DrawerBody>

        <DrawerFooter borderTopWidth="1px" borderColor="gray.100" bg="gray.50">
          <Button size="sm" variant="outline" onClick={onClose}>
            Close
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
