import React, { useState, useEffect, useRef, useCallback } from "react";
import PropTypes from "prop-types";
import {
  Box,
  Flex,
  Text,
  Badge,
  HStack,
  VStack,
  Input,
  InputGroup,
  InputLeftElement,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalCloseButton,
  SimpleGrid,
  Icon,
  Spinner,
  Alert,
  AlertIcon,
  Tooltip,
} from "@chakra-ui/react";
import {
  FaSearch,
  FaWallet,
  FaCoins,
  FaEye,
  FaEyeSlash,
} from "react-icons/fa";
import { getRewardWallets, getCustomerRewardOverview } from "../../../../api/rewards";
import MaskedPhone from "../../../../components/common/MaskedPhone";
import TablePagination from "../../../../components/common/TablePagination";
import {
  formatISTDateTime,
  getTransactionSignAndColor,
} from "../rewardsHelpers";
import { paiseToRupees } from "../utils/money";

function MaskedEmail({ email }) {
  const [revealed, setRevealed] = useState(false);
  if (!email) return <Text as="span" color="gray.400" fontSize="xs">—</Text>;

  const str = String(email).trim();
  const atIdx = str.indexOf("@");
  let masked = str;
  if (atIdx > 2) {
    masked = `${str.slice(0, 2)}••••${str.slice(atIdx)}`;
  }

  return (
    <HStack spacing={1} as="span" display="inline-flex" align="center">
      <Text as="span" fontSize="xs" fontFamily="mono" color="gray.700">
        {revealed ? str : masked}
      </Text>
      <Tooltip label={revealed ? "Hide email" : "Reveal email"} fontSize="2xs" hasArrow>
        <Button
          size="xs"
          variant="ghost"
          h="16px"
          w="16px"
          minW="16px"
          p={0}
          color="gray.400"
          _hover={{ color: "teal.600" }}
          onClick={(e) => {
            e.stopPropagation();
            setRevealed((prev) => !prev);
          }}
        >
          <Icon as={revealed ? FaEyeSlash : FaEye} boxSize={2.5} />
        </Button>
      </Tooltip>
    </HStack>
  );
}

MaskedEmail.propTypes = {
  email: PropTypes.string,
};

export default function WalletsTab() {
  const [wallets, setWallets] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [balanceFilter, setBalanceFilter] = useState(0); // 0 = all, 1 = has balance, 1000 = high balance

  // Drawer / Inspection Modal State
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const reqIdRef = useRef(0);

  // Debounce search input by 400ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadWallets = useCallback(async () => {
    const currentReqId = ++reqIdRef.current;
    try {
      setLoading(true);
      setError(null);
      const res = await getRewardWallets({
        page,
        limit,
        search: debouncedSearch || undefined,
        minAvailableCoins: balanceFilter > 0 ? balanceFilter : undefined,
        sort: "availableCoins",
      });

      if (currentReqId !== reqIdRef.current) return;

      const items = res?.result?.items || res?.items || [];
      const totalCount = res?.result?.total ?? res?.total ?? items.length;
      setWallets(Array.isArray(items) ? items : []);
      setTotal(totalCount);
    } catch (err) {
      if (currentReqId === reqIdRef.current) {
        console.error("[WalletsTab] load error:", err);
        setError(err?.message || "Failed to load customer wallets");
      }
    } finally {
      if (currentReqId === reqIdRef.current) {
        setLoading(false);
      }
    }
  }, [page, limit, debouncedSearch, balanceFilter]);

  useEffect(() => {
    loadWallets();
  }, [loadWallets]);

  // Open customer inspection drawer
  const handleOpenCustomer = async (wallet) => {
    const customerId =
      typeof wallet.customerId === "object" ? wallet.customerId?._id : wallet.customerId;
    if (!customerId) return;

    setSelectedCustomer(null);
    setDetailError(null);
    setIsModalOpen(true);
    setDetailLoading(true);

    try {
      const res = await getCustomerRewardOverview(customerId);
      const data = res?.result || res || {};
      setSelectedCustomer(data);
    } catch (err) {
      console.error("[WalletsTab] overview fetch error:", err);
      setDetailError(err?.message || "Failed to load customer details");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedCustomer(null);
    setDetailError(null);
  };

  const totalPages = Math.ceil(total / limit) || 1;

  return (
    <VStack spacing={6} align="stretch">
      {/* Search and Filters Header */}
      <Box p={5} bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm">
        <Flex
          justify="space-between"
          align="center"
          flexWrap="wrap"
          gap={3}
        >
          {/* Search bar */}
          <InputGroup size="sm" maxW={{ base: "full", md: "320px" }}>
            <InputLeftElement pointerEvents="none">
              <Icon as={FaSearch} color="gray.400" boxSize={3.5} />
            </InputLeftElement>
            <Input
              placeholder="Search name, phone, email, or ID..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              borderRadius="md"
            />
          </InputGroup>

          {/* Quick Filter Pills */}
          <HStack spacing={2} overflowX="auto" py={1}>
            <Button
              size="xs"
              borderRadius="full"
              variant={balanceFilter === 0 ? "solid" : "outline"}
              colorScheme="teal"
              onClick={() => {
                setBalanceFilter(0);
                setPage(1);
              }}
            >
              All Wallets
            </Button>
            <Button
              size="xs"
              borderRadius="full"
              variant={balanceFilter === 1 ? "solid" : "outline"}
              colorScheme="teal"
              onClick={() => {
                setBalanceFilter(1);
                setPage(1);
              }}
            >
              Has Balance ({"> 0"})
            </Button>
            <Button
              size="xs"
              borderRadius="full"
              variant={balanceFilter === 1000 ? "solid" : "outline"}
              colorScheme="teal"
              onClick={() => {
                setBalanceFilter(1000);
                setPage(1);
              }}
            >
              High Balance (≥ 1,000 Coins)
            </Button>
          </HStack>
        </Flex>
      </Box>

      {/* Directory Table */}
      <Box bg="white" borderRadius="xl" border="1px solid" borderColor="gray.200" boxShadow="sm" overflow="hidden">
        {loading && wallets.length === 0 ? (
          <Flex p={10} justify="center" align="center">
            <Spinner color="teal.500" size="lg" />
            <Text ml={3} fontSize="sm" color="gray.500">
              Loading customer reward wallets...
            </Text>
          </Flex>
        ) : error ? (
          <Box p={6}>
            <Alert status="error" borderRadius="md">
              <AlertIcon />
              <Text fontSize="xs">{error}</Text>
            </Alert>
          </Box>
        ) : wallets.length === 0 ? (
          <Box p={10} textAlign="center">
            <Icon as={FaWallet} color="gray.300" boxSize={10} mb={2} />
            <Text fontSize="sm" fontWeight="bold" color="gray.600">
              No Reward Wallets Found
            </Text>
            <Text fontSize="xs" color="gray.400">
              {debouncedSearch
                ? `No customers match search "${debouncedSearch}".`
                : "No customer wallets exist matching the current filter."}
            </Text>
          </Box>
        ) : (
          <>
            <Box overflowX="auto">
              <Table size="sm" variant="simple">
                <Thead bg="gray.50">
                  <Tr>
                    <Th fontSize="2xs" color="gray.600">Customer</Th>
                    <Th fontSize="2xs" color="gray.600">Mobile Number</Th>
                    <Th fontSize="2xs" color="gray.600">Email Address</Th>
                    <Th fontSize="2xs" color="gray.600" isNumeric>Available Coins</Th>
                    <Th fontSize="2xs" color="gray.600" isNumeric>Reserved</Th>
                    <Th fontSize="2xs" color="gray.600" isNumeric>Lifetime Earned</Th>
                    <Th fontSize="2xs" color="gray.600">Last Activity</Th>
                    <Th fontSize="2xs" color="gray.600" textAlign="center">Action</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {wallets.map((w) => {
                    const cust = typeof w.customerId === "object" ? w.customerId : null;
                    const custName = cust ? `${cust.fname || ""} ${cust.lname || ""}`.trim() : "Unknown User";
                    const avail = Number(w.availableCoins || 0);
                    const reserved = Number(w.reservedCoins || 0);
                    const earned = Number(w.lifetimeEarnedCoins || 0);

                    return (
                      <Tr key={w._id} _hover={{ bg: "gray.50" }}>
                        <Td>
                          <HStack spacing={2}>
                            <Flex
                              boxSize="26px"
                              borderRadius="full"
                              bg="teal.100"
                              color="teal.800"
                              align="center"
                              justify="center"
                              fontSize="3xs"
                              fontWeight="bold"
                            >
                              {custName.slice(0, 2).toUpperCase() || "CU"}
                            </Flex>
                            <Box>
                              <Text fontSize="xs" fontWeight="bold" color="gray.800">
                                {custName}
                              </Text>
                              <Text fontSize="3xs" color="gray.400" fontFamily="mono">
                                ID: {String(cust?._id || w.customerId).slice(-8)}
                              </Text>
                            </Box>
                          </HStack>
                        </Td>
                        <Td>
                          <MaskedPhone phone={cust?.mobileNumber} />
                        </Td>
                        <Td>
                          <MaskedEmail email={cust?.email} />
                        </Td>
                        <Td isNumeric>
                          <Text fontSize="xs" fontWeight="bold" color="teal.600" fontFamily="mono">
                            {avail.toLocaleString("en-IN")}
                          </Text>
                          <Text fontSize="3xs" color="gray.500">
                            {paiseToRupees(avail)}
                          </Text>
                        </Td>
                        <Td isNumeric>
                          {reserved > 0 ? (
                            <Badge colorScheme="orange" fontSize="3xs">
                              {reserved.toLocaleString("en-IN")}
                            </Badge>
                          ) : (
                            <Text fontSize="xs" color="gray.400">—</Text>
                          )}
                        </Td>
                        <Td isNumeric fontSize="xs" fontFamily="mono" color="gray.700">
                          {earned.toLocaleString("en-IN")}
                        </Td>
                        <Td fontSize="xs" color="gray.500">
                          {formatISTDateTime(w.updatedAt || w.createdAt)}
                        </Td>
                        <Td textAlign="center">
                          <Button
                            size="xs"
                            colorScheme="teal"
                            variant="ghost"
                            onClick={() => handleOpenCustomer(w)}
                          >
                            Inspect Lots
                          </Button>
                        </Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </Box>

            <TablePagination
              page={page}
              totalPages={totalPages}
              totalRows={total}
              indexOfFirst={(page - 1) * limit}
              rowsPerPage={limit}
              onPageChange={(p) => setPage(p)}
              onRowsPerPageChange={(l) => {
                setLimit(l);
                setPage(1);
              }}
              label="wallets"
            />
          </>
        )}
      </Box>

      {/* Customer Detail & FIFO Lots Drawer/Modal */}
      <Modal isOpen={isModalOpen} onClose={handleCloseModal} size="xl" isCentered>
        <ModalOverlay bg="blackAlpha.600" backdropFilter="blur(2px)" />
        <ModalContent borderRadius="xl" maxW="720px">
          <ModalHeader pb={2}>
            <HStack spacing={2.5}>
              <Flex boxSize="32px" borderRadius="md" bg="teal.50" color="teal.600" align="center" justify="center">
                <Icon as={FaCoins} boxSize={4} />
              </Flex>
              <Box>
                <Text fontSize="md" fontWeight="bold">
                  Customer Rewards Portfolio
                </Text>
                <Text fontSize="xs" color="gray.500">
                  FIFO lot balances, countdown to expiry, and audit ledger
                </Text>
              </Box>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody pb={6}>
            {detailLoading ? (
              <Flex p={10} justify="center" align="center">
                <Spinner color="teal.500" size="lg" />
                <Text ml={3} fontSize="sm" color="gray.500">
                  Retrieving customer profile and lots...
                </Text>
              </Flex>
            ) : detailError ? (
              <Alert status="error" borderRadius="md">
                <AlertIcon />
                <Text fontSize="xs">{detailError}</Text>
              </Alert>
            ) : selectedCustomer ? (
              <VStack spacing={4} align="stretch">
                {/* Profile Banner */}
                <Box p={3} bg="gray.50" borderRadius="lg" border="1px solid" borderColor="gray.200">
                  <HStack justify="space-between" flexWrap="wrap" gap={2}>
                    <HStack spacing={2.5}>
                      <Flex boxSize="36px" borderRadius="full" bg="teal.600" color="white" align="center" justify="center" fontWeight="bold">
                        {`${selectedCustomer.customer?.fname || ""}`.slice(0, 1) || "C"}
                      </Flex>
                      <Box>
                        <Text fontSize="sm" fontWeight="bold" color="gray.800">
                          {selectedCustomer.customer
                            ? `${selectedCustomer.customer.fname || ""} ${selectedCustomer.customer.lname || ""}`.trim()
                            : "Customer"}
                        </Text>
                        <HStack spacing={2}>
                          <MaskedPhone phone={selectedCustomer.customer?.mobileNumber} />
                          <Text color="gray.300">•</Text>
                          <MaskedEmail email={selectedCustomer.customer?.email} />
                        </HStack>
                      </Box>
                    </HStack>
                    <Badge colorScheme="teal" px={2.5} py={1} borderRadius="full" fontSize="xs">
                      Customer ID: {String(selectedCustomer.customerId).slice(-8)}
                    </Badge>
                  </HStack>
                </Box>

                {/* Balances Summary */}
                <SimpleGrid columns={{ base: 2, sm: 4 }} spacing={3}>
                  <Box p={3} bg="teal.50" borderRadius="md" border="1px solid" borderColor="teal.200">
                    <Text fontSize="2xs" color="teal.700" fontWeight="bold">Available Coins</Text>
                    <Text fontSize="lg" fontWeight="extrabold" color="teal.800" fontFamily="mono">
                      {Number(selectedCustomer.wallet?.availableCoins || selectedCustomer.balance?.spendableCoins || 0).toLocaleString("en-IN")}
                    </Text>
                    <Text fontSize="3xs" color="teal.600">
                      {paiseToRupees(selectedCustomer.wallet?.availableCoins || 0)}
                    </Text>
                  </Box>

                  <Box p={3} bg="orange.50" borderRadius="md" border="1px solid" borderColor="orange.200">
                    <Text fontSize="2xs" color="orange.700" fontWeight="bold">Reserved Coins</Text>
                    <Text fontSize="lg" fontWeight="extrabold" color="orange.800" fontFamily="mono">
                      {Number(selectedCustomer.wallet?.reservedCoins || selectedCustomer.balance?.reservedCoins || 0).toLocaleString("en-IN")}
                    </Text>
                    <Text fontSize="3xs" color="orange.600">
                      In checkout hold
                    </Text>
                  </Box>

                  <Box p={3} bg="blue.50" borderRadius="md" border="1px solid" borderColor="blue.200">
                    <Text fontSize="2xs" color="blue.700" fontWeight="bold">Lifetime Earned</Text>
                    <Text fontSize="lg" fontWeight="extrabold" color="blue.800" fontFamily="mono">
                      {Number(selectedCustomer.wallet?.lifetimeEarnedCoins || 0).toLocaleString("en-IN")}
                    </Text>
                    <Text fontSize="3xs" color="blue.600">
                      All-time rewards
                    </Text>
                  </Box>

                  <Box p={3} bg="purple.50" borderRadius="md" border="1px solid" borderColor="purple.200">
                    <Text fontSize="2xs" color="purple.700" fontWeight="bold">Lifetime Redeemed</Text>
                    <Text fontSize="lg" fontWeight="extrabold" color="purple.800" fontFamily="mono">
                      {Number(selectedCustomer.wallet?.lifetimeRedeemedCoins || 0).toLocaleString("en-IN")}
                    </Text>
                    <Text fontSize="3xs" color="purple.600">
                      Saved at checkout
                    </Text>
                  </Box>
                </SimpleGrid>

                {/* FIFO Lots Table */}
                <Box>
                  <Text fontSize="xs" fontWeight="bold" color="gray.700" mb={2}>
                    Active FIFO Coin Lots ({selectedCustomer.lots?.length || 0} batches)
                  </Text>
                  {Array.isArray(selectedCustomer.lots) && selectedCustomer.lots.length > 0 ? (
                    <Box overflowX="auto" border="1px solid" borderColor="gray.100" borderRadius="md">
                      <Table size="xs" variant="simple">
                        <Thead bg="gray.50">
                          <Tr>
                            <Th fontSize="3xs">Lot ID</Th>
                            <Th fontSize="3xs" isNumeric>Remaining Coins</Th>
                            <Th fontSize="3xs">Earned On</Th>
                            <Th fontSize="3xs">Expires On</Th>
                            <Th fontSize="3xs">Expiry Status</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {selectedCustomer.lots.map((lot, idx) => {
                            const remaining = Number(lot.coinsRemaining ?? lot.remainingCoins ?? lot.coins ?? 0);
                            const expiresDate = lot.expiresAt ? new Date(lot.expiresAt) : null;
                            const now = new Date();
                            const isExpired = expiresDate && expiresDate < now;
                            const daysLeft = expiresDate ? Math.ceil((expiresDate - now) / (1000 * 60 * 60 * 24)) : 999;
                            const isNearExpiry = !isExpired && daysLeft <= 30;

                            return (
                              <Tr key={lot._id || idx}>
                                <Td fontSize="3xs" fontFamily="mono" color="gray.500">
                                  {String(lot._id || idx + 1).slice(-8)}
                                </Td>
                                <Td isNumeric fontSize="xs" fontWeight="bold" color="teal.600" fontFamily="mono">
                                  {remaining.toLocaleString("en-IN")}
                                </Td>
                                <Td fontSize="3xs" color="gray.500">
                                  {formatISTDateTime(lot.earnedAt || lot.createdAt)}
                                </Td>
                                <Td fontSize="3xs" color="gray.500">
                                  {lot.expiresAt ? formatISTDateTime(lot.expiresAt) : "Never"}
                                </Td>
                                <Td>
                                  {isExpired ? (
                                    <Badge colorScheme="red" fontSize="3xs">Expired</Badge>
                                  ) : isNearExpiry ? (
                                    <Badge colorScheme="orange" fontSize="3xs">
                                      Expires in {daysLeft}d
                                    </Badge>
                                  ) : (
                                    <Badge colorScheme="green" fontSize="3xs">Active</Badge>
                                  )}
                                </Td>
                              </Tr>
                            );
                          })}
                        </Tbody>
                      </Table>
                    </Box>
                  ) : (
                    <Text fontSize="xs" color="gray.400" py={2}>
                      No active coin lots remaining in this wallet.
                    </Text>
                  )}
                </Box>

                {/* Recent Transactions */}
                {Array.isArray(selectedCustomer.recentTransactions) && selectedCustomer.recentTransactions.length > 0 && (
                  <Box>
                    <Text fontSize="xs" fontWeight="bold" color="gray.700" mb={2}>
                      Recent Transactions
                    </Text>
                    <Box overflowX="auto" border="1px solid" borderColor="gray.100" borderRadius="md">
                      <Table size="xs" variant="simple">
                        <Thead bg="gray.50">
                          <Tr>
                            <Th fontSize="3xs">Type</Th>
                            <Th fontSize="3xs" isNumeric>Coins</Th>
                            <Th fontSize="3xs">Timestamp</Th>
                          </Tr>
                        </Thead>
                        <Tbody>
                          {selectedCustomer.recentTransactions.map((tx) => {
                            const { sign, color } = getTransactionSignAndColor(tx.type);
                            return (
                              <Tr key={tx._id}>
                                <Td>
                                  <Badge colorScheme={tx.type === "EARN" ? "green" : tx.type === "REDEEM" ? "blue" : "gray"} fontSize="3xs">
                                    {tx.type}
                                  </Badge>
                                </Td>
                                <Td isNumeric fontSize="xs" fontWeight="bold" color={color} fontFamily="mono">
                                  {sign}{Number(tx.coins || 0).toLocaleString("en-IN")}
                                </Td>
                                <Td fontSize="3xs" color="gray.500">
                                  {formatISTDateTime(tx.createdAt)}
                                </Td>
                              </Tr>
                            );
                          })}
                        </Tbody>
                      </Table>
                    </Box>
                  </Box>
                )}
              </VStack>
            ) : null}
          </ModalBody>
        </ModalContent>
      </Modal>
    </VStack>
  );
}
