import React, { useCallback, useEffect, useState } from "react";
import {
  Box,
  Button,
  Flex,
  HStack,
  VStack,
  Text,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Icon,
  Skeleton,
  Center,
  useColorMode,
} from "@chakra-ui/react";
import { FaDownload, FaRedo, FaSearch, FaWallet } from "react-icons/fa";
import { getWalletTransactions } from "api/wallet";
import { useAppToast } from "components/feedback";
import { formatInr } from "./FinancialBreakdown";

const SOURCES = ["job", "tip", "withdraw", "adjustment", "bonus", "penalty", "refund", "penalty_reversal"];

const formatSignedInr = (paise) => {
  if (paise == null) return "—";
  const num = Number(paise);
  if (!Number.isFinite(num)) return "—";
  if (num < 0) return `-${formatInr(Math.abs(num))}`;
  return formatInr(num);
};

const downloadCsv = (rows) => {
  const sanitize = (value) => {
    if (value == null) return "";
    let str = String(value);
    if (/^[=+@\-\t\r|]/.test(str)) str = `'${str}`;
    return `"${str.replace(/"/g, '""')}"`;
  };
  const headers = [
    "Reference ID",
    "Date",
    "Technician",
    "Phone",
    "Type",
    "Entry Type",
    "Source",
    "Gross (INR)",
    "Commission (INR)",
    "GST (INR)",
    "Net (INR)",
    "Balance After (INR)",
    "Created By",
    "Withdrawal ID",
    "Booking ID",
    "Note",
  ];
  const lines = rows.map((row) => {
    const grossPaise = row.grossAmountPaise ?? row.amountPaise ?? 0;
    const commPaise = row.commissionAmountPaise ?? 0;
    const gstPaise = row.gstAmountPaise ?? 0;
    const netPaise =
      row.netAmountPaise != null
        ? row.netAmountPaise
        : row.type === "credit"
          ? row.amountPaise
          : -(row.amountPaise || 0);
    return [
      row.referenceId || "",
      row.createdAt ? new Date(row.createdAt).toISOString() : "",
      row.technicianName,
      row.technicianPhone,
      row.type,
      row.entryType || "",
      row.source,
      (grossPaise / 100).toFixed(2),
      (commPaise / 100).toFixed(2),
      (gstPaise / 100).toFixed(2),
      (netPaise / 100).toFixed(2),
      row.balanceAfterPaise != null ? (row.balanceAfterPaise / 100).toFixed(2) : "",
      row.createdBy?.label || "SYSTEM",
      row.withdrawalId,
      row.bookingId,
      row.reasonNote || row.note || row.reason,
    ]
      .map(sanitize)
      .join(",");
  });
  const blob = new Blob([[headers.join(","), ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `RightTouch_Transactions_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

export default function WalletTransactionsTab() {
  const toast = useAppToast();
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";

  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState({ creditPaise: 0, debitPaise: 0, creditCount: 0, debitCount: 0 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [limit, setLimit] = useState(25);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [source, setSource] = useState("");
  const [preset, setPreset] = useState("");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");

  const fetchRows = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit };
      if (search.trim()) params.search = search.trim();
      if (type) params.type = type;
      if (source) params.source = source;
      if (preset) params.preset = preset;
      if (minAmount !== "" && Number.isFinite(Number(minAmount))) params.minAmount = Number(minAmount);
      if (maxAmount !== "" && Number.isFinite(Number(maxAmount))) params.maxAmount = Number(maxAmount);
      const { data, error } = await getWalletTransactions(params);
      if (error) {
        toast.error(error, { title: "Failed to load transactions" });
        setRows([]);
      } else {
        setRows(Array.isArray(data?.result) ? data.result : []);
        setTotal(Number(data?.total) || 0);
        setTotalPages(Number(data?.totalPages) || 1);
        setTotals(
          data?.meta?.totals ||
            data?.totals || {
              creditPaise: 0,
              debitPaise: 0,
              creditCount: 0,
              debitCount: 0,
            }
        );
      }
    } catch (err) {
      toast.error(err, { title: "Failed to load transactions" });
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, type, source, preset, minAmount, maxAmount, toast]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  const resetFilters = () => {
    setSearch("");
    setType("");
    setSource("");
    setPreset("");
    setMinAmount("");
    setMaxAmount("");
    setPage(1);
  };

  return (
    <VStack spacing={5} align="stretch">
      <Flex
        direction={{ base: "column", md: "row" }}
        gap={3}
        align={{ base: "stretch", md: "center" }}
        justify="space-between"
        bg={isDark ? "gray.800" : "gray.50"}
        p={3}
        borderRadius="14px"
        border="1px solid"
        borderColor={isDark ? "gray.700" : "gray.200"}
      >
        <HStack spacing={3} flexWrap="wrap" flex={1}>
          <InputGroup size="sm" maxW={{ base: "full", md: "280px" }}>
            <InputLeftElement pointerEvents="none">
              <Icon as={FaSearch} color="gray.400" />
            </InputLeftElement>
            <Input
              borderRadius="10px"
              placeholder="Search reference, note, ID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              bg={isDark ? "gray.900" : "white"}
              fontSize="xs"
            />
          </InputGroup>
          <Select
            size="sm"
            maxW="140px"
            borderRadius="10px"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            bg={isDark ? "gray.900" : "white"}
            fontSize="xs"
          >
            <option value="">All Types</option>
            <option value="credit">Credit</option>
            <option value="debit">Debit</option>
          </Select>
          <Select
            size="sm"
            maxW="170px"
            borderRadius="10px"
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setPage(1);
            }}
            bg={isDark ? "gray.900" : "white"}
            fontSize="xs"
          >
            <option value="">All Sources</option>
            {SOURCES.map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
            ))}
          </Select>
          <Select
            size="sm"
            maxW="150px"
            borderRadius="10px"
            value={preset}
            onChange={(e) => {
              setPreset(e.target.value);
              setPage(1);
            }}
            bg={isDark ? "gray.900" : "white"}
            fontSize="xs"
          >
            <option value="">All Dates</option>
            <option value="today">Today</option>
            <option value="last7days">Last 7 days</option>
            <option value="last30days">Last 30 days</option>
            <option value="thismonth">This month</option>
          </Select>
          <Input
            size="sm"
            type="number"
            min="0"
            placeholder="Min ₹"
            value={minAmount}
            onChange={(e) => {
              setMinAmount(e.target.value);
              setPage(1);
            }}
            maxW="100px"
            borderRadius="10px"
            bg={isDark ? "gray.900" : "white"}
            fontSize="xs"
          />
          <Input
            size="sm"
            type="number"
            min="0"
            placeholder="Max ₹"
            value={maxAmount}
            onChange={(e) => {
              setMaxAmount(e.target.value);
              setPage(1);
            }}
            maxW="100px"
            borderRadius="10px"
            bg={isDark ? "gray.900" : "white"}
            fontSize="xs"
          />
        </HStack>
        <HStack spacing={2}>
          {(search || type || source || preset || minAmount || maxAmount) && (
            <Button size="xs" variant="ghost" colorScheme="red" leftIcon={<FaRedo />} onClick={resetFilters}>
              Reset
            </Button>
          )}
          <Button
            size="xs"
            variant="outline"
            leftIcon={<FaDownload />}
            onClick={() => downloadCsv(rows)}
            isDisabled={rows.length === 0}
          >
            Export CSV
          </Button>
        </HStack>
      </Flex>

      <HStack spacing={4} flexWrap="wrap">
        <Badge colorScheme="green" px={3} py={1} borderRadius="full">
          Credits: {formatInr(totals.creditPaise)} ({totals.creditCount})
        </Badge>
        <Badge colorScheme="red" px={3} py={1} borderRadius="full">
          Debits: {formatInr(totals.debitPaise)} ({totals.debitCount})
        </Badge>
        <Badge colorScheme="blue" px={3} py={1} borderRadius="full">
          Records: {total}
        </Badge>
      </HStack>

      <Box
        overflowX="auto"
        borderRadius="16px"
        border="1px solid"
        borderColor={isDark ? "gray.700" : "gray.200"}
        bg={isDark ? "gray.850" : "white"}
      >
        <Table variant="simple" size="sm">
          <Thead bg={isDark ? "gray.800" : "gray.50"}>
            <Tr>
              <Th fontSize="2xs">Ref ID</Th>
              <Th fontSize="2xs">Date</Th>
              <Th fontSize="2xs">Technician</Th>
              <Th fontSize="2xs">Entry Type</Th>
              <Th fontSize="2xs" isNumeric>Gross</Th>
              <Th fontSize="2xs" isNumeric>Comm + GST</Th>
              <Th fontSize="2xs" isNumeric>Net</Th>
              <Th fontSize="2xs" isNumeric>Balance After</Th>
              <Th fontSize="2xs">Created By</Th>
              <Th fontSize="2xs">Note</Th>
            </Tr>
          </Thead>
          <Tbody>
            {loading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <Tr key={i}>
                  <Td colSpan={10}><Skeleton height="30px" /></Td>
                </Tr>
              ))
            ) : rows.length === 0 ? (
              <Tr>
                <Td colSpan={10} py={12}>
                  <Center>
                    <VStack spacing={2}>
                      <Icon as={FaWallet} boxSize={8} color="gray.400" />
                      <Text fontSize="sm" fontWeight="700" color="gray.500">No transactions match these filters</Text>
                    </VStack>
                  </Center>
                </Td>
              </Tr>
            ) : (
              rows.map((row) => {
                const isCredit = row.type === "credit";
                const grossPaise = row.grossAmountPaise ?? row.amountPaise ?? 0;
                const commGstPaise = (row.commissionAmountPaise || 0) + (row.gstAmountPaise || 0);
                const netPaise =
                  row.netAmountPaise != null
                    ? row.netAmountPaise
                    : isCredit
                      ? row.amountPaise
                      : -(row.amountPaise || 0);
                return (
                  <Tr key={row._id}>
                    <Td fontSize="2xs" fontFamily="mono">
                      {row.referenceId || (row.withdrawalId ? `W:${String(row.withdrawalId).slice(-8)}` : row.bookingId ? `B:${String(row.bookingId).slice(-8)}` : "—")}
                    </Td>
                    <Td fontSize="xs">
                      {row.createdAt ? new Date(row.createdAt).toLocaleString("en-IN") : "—"}
                    </Td>
                    <Td fontSize="xs">
                      <Text fontWeight="700">{row.technicianName}</Text>
                      {row.technicianPhone && <Text fontSize="2xs" color="gray.500">{row.technicianPhone}</Text>}
                    </Td>
                    <Td>
                      <VStack align="start" spacing={0.5}>
                        <Badge colorScheme={isCredit ? "green" : "red"} fontSize="2xs">
                          {row.entryType || row.type}
                        </Badge>
                        <Text fontSize="3xs" color="gray.500" textTransform="capitalize">
                          {String(row.source || "").replace(/_/g, " ")}
                        </Text>
                      </VStack>
                    </Td>
                    <Td fontSize="xs" isNumeric>
                      {formatInr(grossPaise)}
                    </Td>
                    <Td fontSize="xs" isNumeric color="gray.500">
                      {commGstPaise > 0 ? `-${formatInr(commGstPaise)}` : "—"}
                    </Td>
                    <Td fontSize="xs" fontWeight="800" isNumeric color={isCredit ? "green.600" : "red.600"}>
                      {netPaise >= 0 ? "+" : "-"}{formatInr(Math.abs(netPaise))}
                    </Td>
                    <Td fontSize="xs" fontWeight="700" isNumeric color={row.balanceAfterPaise < 0 ? "red.500" : undefined}>
                      {formatSignedInr(row.balanceAfterPaise)}
                    </Td>
                    <Td fontSize="2xs">
                      <Text fontWeight="600">{row.createdBy?.label || "SYSTEM"}</Text>
                    </Td>
                    <Td fontSize="2xs" color="gray.500" maxW="240px" noOfLines={2}>
                      {row.reasonNote || row.note || row.reason || "—"}
                    </Td>
                  </Tr>
                );
              })
            )}
          </Tbody>
        </Table>
      </Box>

      {total > 0 && (
        <Flex align="center" justify="space-between" flexWrap="wrap" gap={3}>
          <HStack fontSize="xs" color="gray.500">
            <Text>Page {page} of {totalPages}</Text>
            <Text>·</Text>
            <Text>Rows per page:</Text>
            <Select
              size="xs"
              w="68px"
              value={limit}
              onChange={(e) => {
                setLimit(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </Select>
          </HStack>
          <HStack spacing={2}>
            <Button size="xs" variant="outline" isDisabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <Button size="xs" variant="outline" isDisabled={page >= totalPages} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </HStack>
        </Flex>
      )}
    </VStack>
  );
}
