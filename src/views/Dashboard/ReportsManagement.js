import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Box,
  Flex,
  Text,
  Button,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Select,
  SimpleGrid,
  Heading,
  VStack,
  HStack,
  Center,
  Spinner,
  Textarea,
  Icon,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalCloseButton,
  ModalBody,
  ModalFooter,
  Tooltip,
  Avatar,
  useColorMode,
} from "@chakra-ui/react";

import {
  MdStar,
  MdStarBorder,
  MdRateReview,
  MdCheckCircle,
} from "react-icons/md";
import {
  FaEye,
  FaEdit,
  FaTrash,
  FaUser,
  FaTools,
  FaBoxOpen,
  FaUserTie,
  FaExclamationTriangle,
  FaSearch,
  FaTimes,
  FaCopy,
  FaCheck,
  FaCalendarAlt,
  FaCommentDots,
} from "react-icons/fa";

import {
  KpiCard,
  PageHeader,
  RefreshButton,
  StatusBadge,
  TableSkeleton,
} from "components/common";
import TablePagination from "components/common/TablePagination";
import ConfirmActionModal from "components/common/ConfirmActionModal";
import { useAppToast } from "components/feedback";
import ErrorState from "components/feedback/ErrorState";
import { getAllRatings, updateRating, deleteRating } from "../utils/axiosInstance";
import { useAppSelector } from "store/hooks";
import { isOwnerRole, selectRole, selectUser } from "store/slices/authSlice";
import { hasActionPermission } from "config/accessPolicy";
import { ADMIN_RATING_EVENT } from "hooks/useAdminSocket";
import { useAdminLiveSync } from "hooks/useAdminLiveSync";

const GOLD = "#F59E0B";

export default function ReportsManagement() {
  const { colorMode } = useColorMode();
  const isDark = colorMode === "dark";
  const toast = useAppToast();
  const currentUser = useAppSelector(selectUser);
  const userRole = useAppSelector(selectRole);
  const isOwner = isOwnerRole(userRole);
  const canEditRating = isOwner || hasActionPermission(currentUser || { role: userRole }, "ratings", "edit");

  const [ratings, setRatings] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [entityFilter, setEntityFilter] = useState("all"); // "all" | "technician" | "product" | "service"
  const [starFilter, setStarFilter] = useState("all"); // "all" | 5 | 4 | 3 | 2 | 1
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(15);
  const [copiedKey, setCopiedKey] = useState("");

  // Modals
  const [selectedRating, setSelectedRating] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editRates, setEditRates] = useState(5);
  const [editComment, setEditComment] = useState("");
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [ratingToDelete, setRatingToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const copyToClipboard = (text, key, label = "Item") => {
    if (!text) return;
    navigator.clipboard?.writeText(String(text).trim());
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 2000);
    toast({
      title: `${label} copied`,
      description: String(text).trim(),
      status: "info",
      duration: 1800,
      isClosable: true,
    });
  };

  // Fetch ratings from backend
  const fetchRatings = useCallback(async (quiet = false) => {
    try {
      if (!quiet) setIsLoading(true);
      setLoadError(null);
      const res = await getAllRatings(1, 100);
      const data = res?.result || res?.data || res || [];
      const list = Array.isArray(data?.ratings)
        ? data.ratings
        : Array.isArray(data)
        ? data
        : [];
      setRatings(list);
    } catch (err) {
      console.error("Error fetching ratings:", err);
      setLoadError(err);
      toast.error(err?.message || "Failed to load ratings");
    } finally {
      if (!quiet) setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchRatings();
  }, [fetchRatings]);

  useAdminLiveSync(
    [ADMIN_RATING_EVENT],
    () => {
      fetchRatings(true);
    },
    { debounceMs: 450 }
  );

  const handleManualRefresh = async () => {
    try {
      setIsRefreshing(true);
      await fetchRatings(true);
      toast({
        title: "Ratings refreshed",
        description: "Latest customer reviews and ratings loaded.",
        status: "success",
        duration: 2000,
        isClosable: true,
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  // Helper to resolve entity metadata
  const getEntityMeta = (item) => {
    if (!item) return { type: "service", name: "Service", label: "Service", icon: FaTools, colorScheme: "teal" };

    if (item.bookingType === "product" || item.productId) {
      const pName = typeof item.productId === "object" ? item.productId?.productName : item.productName || "Product Order";
      return { type: "product", name: pName, label: "Product", icon: FaBoxOpen, colorScheme: "purple" };
    }

    if (item.technicianId) {
      const tech = item.technicianId;
      const tName = typeof tech === "object"
        ? (tech.userId ? `${tech.userId.fname || ""} ${tech.userId.lname || ""}`.trim() || tech.userId.username || tech.fname : tech.name)
        : item.technicianName || "Assigned Technician";
      return { type: "technician", name: tName, label: "Technician", icon: FaUserTie, colorScheme: "orange" };
    }

    const sName = typeof item.serviceId === "object" ? item.serviceId?.serviceName : item.serviceName || "Service Delivery";
    return { type: "service", name: sName, label: "Service", icon: FaTools, colorScheme: "teal" };
  };

  // Helper to extract customer details
  const getCustomerName = (item) => {
    if (item.userId && typeof item.userId === "object") {
      const fname = item.userId.fname || item.userId.firstName || "";
      const lname = item.userId.lname || item.userId.lastName || "";
      const full = `${fname} ${lname}`.trim();
      return full || item.userId.email || item.userId.username || "Customer";
    }
    return item.ratedBy || item.customerName || "Customer";
  };

  const getCustomerEmail = (item) => {
    if (item.userId && typeof item.userId === "object") {
      return item.userId.email || item.userId.mobileNumber || "";
    }
    return item.customerEmail || "";
  };

  // Sentiment category from rates
  const getSentiment = (rates) => {
    const num = Number(rates) || 0;
    if (num >= 5) return { label: "Excellent", colorScheme: "green" };
    if (num >= 4) return { label: "Good", colorScheme: "teal" };
    if (num >= 3) return { label: "Average", colorScheme: "orange" };
    return { label: "Needs Improvement", colorScheme: "red" };
  };

  // Render Star Icons
  const renderStars = (rateVal, size = 16) => {
    const stars = [];
    const val = Math.max(0, Math.min(5, Math.round(Number(rateVal) || 0)));
    for (let i = 1; i <= 5; i++) {
      stars.push(
        <Icon
          key={i}
          as={i <= val ? MdStar : MdStarBorder}
          boxSize={`${size}px`}
          color={i <= val ? GOLD : isDark ? "gray.600" : "gray.300"}
        />
      );
    }
    return <HStack spacing={0.5}>{stars}</HStack>;
  };

  // Stats calculation
  const stats = useMemo(() => {
    const total = ratings.length;
    const avg = total > 0 ? (ratings.reduce((sum, r) => sum + (Number(r.rates) || 0), 0) / total).toFixed(1) : "0.0";
    const fiveStar = ratings.filter((r) => Number(r.rates) >= 5).length;
    const fiveStarPct = total > 0 ? Math.round((fiveStar / total) * 100) : 0;
    const lowCount = ratings.filter((r) => Number(r.rates) <= 2 && Number(r.rates) > 0).length;
    const serviceCount = ratings.filter((r) => r.bookingType === "service" || r.serviceId).length;
    const productCount = ratings.filter((r) => r.bookingType === "product" || r.productId).length;
    const techCount = ratings.filter((r) => Boolean(r.technicianId)).length;

    return {
      total,
      avg,
      fiveStar,
      fiveStarPct,
      lowCount,
      serviceCount,
      productCount,
      techCount,
    };
  }, [ratings]);

  // Client filtering
  const filteredRatings = useMemo(() => {
    return ratings.filter((item) => {
      // Entity Filter
      if (entityFilter === "technician" && !item.technicianId) return false;
      if (entityFilter === "product" && item.bookingType !== "product" && !item.productId) return false;
      if (entityFilter === "service" && item.bookingType !== "service" && !item.serviceId) return false;

      // Star Filter
      if (starFilter !== "all" && Math.floor(Number(item.rates) || 0) !== Number(starFilter)) return false;

      // Search Filter
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const customer = getCustomerName(item).toLowerCase();
        const email = getCustomerEmail(item).toLowerCase();
        const comment = (item.comment || "").toLowerCase();
        const content = (item.content || "").toLowerCase();
        const entityName = getEntityMeta(item).name.toLowerCase();
        const bookingId = String(item.bookingId?._id || item.bookingId || "").toLowerCase();

        return (
          customer.includes(query) ||
          email.includes(query) ||
          comment.includes(query) ||
          content.includes(query) ||
          entityName.includes(query) ||
          bookingId.includes(query)
        );
      }

      return true;
    });
  }, [ratings, entityFilter, starFilter, searchTerm]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredRatings.length / itemsPerPage));
  const pagedRatings = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredRatings.slice(start, start + itemsPerPage);
  }, [filteredRatings, currentPage, itemsPerPage]);

  const hasActiveFilters = entityFilter !== "all" || starFilter !== "all" || searchTerm.trim() !== "";

  const clearFilters = () => {
    setEntityFilter("all");
    setStarFilter("all");
    setSearchTerm("");
    setCurrentPage(1);
  };

  // Actions
  const handleOpenDetail = (rating) => {
    setSelectedRating(rating);
    setIsDetailOpen(true);
  };

  const handleOpenEdit = (rating) => {
    setSelectedRating(rating);
    setEditRates(rating.rates || 5);
    setEditComment(rating.comment || "");
    setIsEditOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!selectedRating?._id) return;
    try {
      setIsSubmittingEdit(true);
      await updateRating(selectedRating._id, {
        rates: Number(editRates),
        comment: editComment.trim(),
      });
      toast({
        title: "Review updated",
        description: "Rating score and comment modified successfully.",
        status: "success",
        duration: 2500,
        isClosable: true,
      });
      setIsEditOpen(false);
      fetchRatings(true);
    } catch (err) {
      console.error("Update rating error:", err);
      toast.error(err?.message || "Failed to update rating");
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!ratingToDelete?._id) return;
    try {
      setIsDeleting(true);
      await deleteRating(ratingToDelete._id);
      toast({
        title: "Review removed",
        description: "The rating has been deleted from public records.",
        status: "success",
        duration: 2500,
        isClosable: true,
      });
      setIsDeleteOpen(false);
      setRatingToDelete(null);
      fetchRatings(true);
    } catch (err) {
      console.error("Delete rating error:", err);
      toast.error(err?.message || "Failed to delete rating");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Box pt={0} px={0} pb="40px">
      {/* Page Header */}
      <Box p={{ base: 2, md: 4 }} pb={2}>
        <PageHeader
          title="Ratings & Reviews"
          subtitle="Monitor customer satisfaction scores, review feedback, and service ratings across all channels"
          mb={4}
          actions={
            <RefreshButton
              onClick={handleManualRefresh}
              isLoading={isLoading || isRefreshing}
              size="sm"
              aria-label="Refresh ratings"
            />
          }
        />

        {/* Top 4 Metric KPI Cards */}
        <SimpleGrid columns={{ base: 1, sm: 2, xl: 4 }} spacing={3.5} mb={5}>
          <KpiCard
            title="Average Satisfaction"
            value={`${stats.avg} ★`}
            footnote={`Calculated from ${stats.total} total ratings`}
            icon={MdStar}
            iconBg={isDark ? "gray.700" : "orange.50"}
            iconColor={isDark ? "orange.300" : "orange.500"}
            isLoading={isLoading}
          />
          <KpiCard
            title="Customer Reviews"
            value={stats.total}
            footnote={`${stats.serviceCount} service · ${stats.productCount} product reviews`}
            icon={MdRateReview}
            iconBg={isDark ? "gray.700" : "teal.50"}
            iconColor={isDark ? "teal.300" : "teal.600"}
            isLoading={isLoading}
          />
          <KpiCard
            title="5-Star Ratings"
            value={`${stats.fiveStar} (${stats.fiveStarPct}%)`}
            footnote="Top customer satisfaction ratings"
            icon={MdCheckCircle}
            iconBg={isDark ? "gray.700" : "green.50"}
            iconColor={isDark ? "green.300" : "green.600"}
            isLoading={isLoading}
          />
          <KpiCard
            title="Low Ratings (< 3★)"
            value={stats.lowCount}
            footnote={
              stats.lowCount > 0
                ? "Reviews requiring service follow-up"
                : "Zero negative reviews recorded"
            }
            icon={FaExclamationTriangle}
            iconBg={
              stats.lowCount > 0
                ? isDark
                  ? "red.900"
                  : "red.50"
                : isDark
                ? "gray.700"
                : "gray.50"
            }
            iconColor={
              stats.lowCount > 0
                ? isDark
                  ? "red.200"
                  : "red.500"
                : isDark
                ? "gray.400"
                : "gray.500"
            }
            isLoading={isLoading}
          />
        </SimpleGrid>

        {/* Filter Controls Bar */}
        <Box
          p={3.5}
          mb={4}
          borderRadius="12px"
          bg={isDark ? "gray.800" : "gray.50"}
          border="1px solid"
          borderColor={isDark ? "gray.700" : "gray.200"}
        >
          <Flex
            direction={{ base: "column", xl: "row" }}
            gap={3}
            align={{ base: "stretch", xl: "center" }}
            justify="space-between"
          >
            <Flex
              direction={{ base: "column", md: "row" }}
              gap={2.5}
              flex="1"
              wrap="wrap"
              align="center"
            >
              <InputGroup size="sm" minW={{ base: "100%", md: "260px" }} flex="1">
                <InputLeftElement pointerEvents="none">
                  <Icon as={FaSearch} color="gray.400" />
                </InputLeftElement>
                <Input
                  placeholder="Search customer, technician, service, comment..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  borderRadius="8px"
                  bg={isDark ? "gray.900" : "white"}
                />
                {searchTerm && (
                  <InputRightElement>
                    <IconButton
                      size="xs"
                      icon={<FaTimes size={10} />}
                      variant="ghost"
                      onClick={() => {
                        setSearchTerm("");
                        setCurrentPage(1);
                      }}
                      aria-label="Clear search"
                    />
                  </InputRightElement>
                )}
              </InputGroup>

              {/* Entity Scope Filter */}
              <Select
                size="sm"
                w={{ base: "100%", sm: "auto" }}
                minW="180px"
                value={entityFilter}
                onChange={(e) => {
                  setEntityFilter(e.target.value);
                  setCurrentPage(1);
                }}
                borderRadius="8px"
                bg={isDark ? "gray.900" : "white"}
                aria-label="Filter by evaluated entity"
              >
                <option value="all">All Entity Ratings</option>
                <option value="service">Service-wise Ratings ({stats.serviceCount})</option>
                <option value="product">Product-wise Ratings ({stats.productCount})</option>
                <option value="technician">Technician-wise Ratings ({stats.techCount})</option>
              </Select>

              {/* Star Rating Filter */}
              <Select
                size="sm"
                w={{ base: "100%", sm: "auto" }}
                minW="150px"
                value={starFilter}
                onChange={(e) => {
                  setStarFilter(e.target.value);
                  setCurrentPage(1);
                }}
                borderRadius="8px"
                bg={isDark ? "gray.900" : "white"}
                aria-label="Filter by star score"
              >
                <option value="all">All Stars</option>
                <option value="5">5 Stars (★★★★★)</option>
                <option value="4">4 Stars (★★★★)</option>
                <option value="3">3 Stars (★★★)</option>
                <option value="2">2 Stars (★★)</option>
                <option value="1">1 Star (★)</option>
              </Select>

              {hasActiveFilters && (
                <Button
                  size="sm"
                  variant="ghost"
                  colorScheme="red"
                  leftIcon={<FaTimes size={10} />}
                  onClick={clearFilters}
                >
                  Clear filters
                </Button>
              )}
            </Flex>

            <HStack spacing={2} justify={{ base: "space-between", xl: "flex-end" }} flexShrink={0}>
              <Badge colorScheme="teal" variant="subtle" borderRadius="full" px={2.5} py={1} fontSize="xs">
                Showing {pagedRatings.length} of {filteredRatings.length} reviews
              </Badge>
            </HStack>
          </Flex>
        </Box>

        {/* Content Section: Table / Skeletons / Empty */}
        <Box
          bg={isDark ? "gray.800" : "white"}
          borderRadius="14px"
          border="1px solid"
          borderColor={isDark ? "gray.700" : "gray.200"}
          overflow="hidden"
          boxShadow="sm"
        >
          {loadError ? (
            <Box p={6}>
              <ErrorState
                error={loadError}
                title="Could not load ratings"
                onRetry={() => fetchRatings(false)}
              />
            </Box>
          ) : isLoading && ratings.length === 0 ? (
            <Box p={4}>
              <TableSkeleton rows={8} columns={6} />
            </Box>
          ) : filteredRatings.length === 0 ? (
            <Center py={16}>
              <VStack spacing={3}>
                <Box
                  p={4}
                  bg={isDark ? "gray.700" : "gray.50"}
                  borderRadius="full"
                  color={hasActiveFilters ? "gray.400" : "teal.500"}
                >
                  <Icon as={hasActiveFilters ? FaSearch : MdRateReview} boxSize={7} />
                </Box>
                <Text fontWeight="800" color={isDark ? "gray.200" : "gray.700"}>
                  {hasActiveFilters
                    ? "No reviews match active filter criteria"
                    : "No customer reviews recorded yet"}
                </Text>
                <Text fontSize="sm" color="gray.500" maxW="380px" textAlign="center">
                  {hasActiveFilters
                    ? "Try adjusting search terms or clearing the entity and star filters."
                    : "Customer reviews for completed bookings and delivered products will appear here."}
                </Text>
                {hasActiveFilters && (
                  <Button size="sm" variant="outline" onClick={clearFilters}>
                    Reset filters
                  </Button>
                )}
              </VStack>
            </Center>
          ) : (
            <>
              {/* Desktop Table View */}
              <Box display={{ base: "none", md: "block" }} overflowX="auto">
                <Table variant="simple" size="sm">
                  <Thead bg={isDark ? "gray.750" : "gray.50"}>
                    <Tr>
                      <Th py={3.5} fontSize="2xs">CUSTOMER &amp; DATE</Th>
                      <Th py={3.5} fontSize="2xs">RATED ENTITY</Th>
                      <Th py={3.5} fontSize="2xs">SCORE &amp; SENTIMENT</Th>
                      <Th py={3.5} fontSize="2xs">CUSTOMER REVIEW</Th>
                      <Th py={3.5} fontSize="2xs">BOOKING REF</Th>
                      <Th py={3.5} fontSize="2xs" textAlign="right">ACTIONS</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {pagedRatings.map((r, idx) => {
                      const entity = getEntityMeta(r);
                      const customerName = getCustomerName(r);
                      const customerEmail = getCustomerEmail(r);
                      const sentiment = getSentiment(r.rates);
                      const bookingId = String(r.bookingId?._id || r.bookingId || "");
                      const shortBId = bookingId ? bookingId.slice(-8) : "—";
                      const id = r._id || `rating-${idx}`;

                      return (
                        <Tr
                          key={id}
                          _hover={{ bg: isDark ? "gray.750" : "gray.50" }}
                          transition="background 0.15s ease"
                        >
                          {/* Customer & Date */}
                          <Td py={3.5}>
                            <HStack spacing={2.5}>
                              <Avatar
                                size="xs"
                                name={customerName}
                                bg="teal.500"
                                color="white"
                                fontSize="2xs"
                              />
                              <VStack align="flex-start" spacing={0} minW={0}>
                                <Text fontSize="xs" fontWeight="700" noOfLines={1}>
                                  {customerName}
                                </Text>
                                {customerEmail && (
                                  <Text fontSize="2xs" color="gray.500" fontFamily="mono" noOfLines={1}>
                                    {customerEmail}
                                  </Text>
                                )}
                                <Text fontSize="3xs" color="gray.400">
                                  {r.createdAt
                                    ? new Date(r.createdAt).toLocaleDateString("en-IN", {
                                        day: "numeric",
                                        month: "short",
                                        year: "numeric",
                                      })
                                    : "—"}
                                </Text>
                              </VStack>
                            </HStack>
                          </Td>

                          {/* Rated Entity */}
                          <Td py={3.5}>
                            <VStack align="flex-start" spacing={1} minW={0}>
                              <HStack spacing={1.5}>
                                <Badge
                                  colorScheme={entity.colorScheme}
                                  variant="subtle"
                                  fontSize="3xs"
                                  px={2}
                                  py={0.5}
                                  borderRadius="full"
                                  fontWeight="700"
                                >
                                  <HStack spacing={1}>
                                    <Icon as={entity.icon} boxSize={2.5} />
                                    <Text>{entity.label}</Text>
                                  </HStack>
                                </Badge>
                              </HStack>
                              <Text fontSize="xs" fontWeight="700" noOfLines={1} maxW="190px">
                                {entity.name}
                              </Text>
                            </VStack>
                          </Td>

                          {/* Score & Sentiment */}
                          <Td py={3.5}>
                            <VStack align="flex-start" spacing={1}>
                              <HStack spacing={1.5}>
                                {renderStars(r.rates, 14)}
                                <Text fontSize="xs" fontWeight="800">
                                  {Number(r.rates || 0).toFixed(1)}
                                </Text>
                              </HStack>
                              <Badge
                                colorScheme={sentiment.colorScheme}
                                variant="subtle"
                                fontSize="3xs"
                                px={1.5}
                                borderRadius="md"
                              >
                                {sentiment.label}
                              </Badge>
                            </VStack>
                          </Td>

                          {/* Customer Review Comment */}
                          <Td py={3.5} maxW="280px">
                            <Text
                              fontSize="xs"
                              color={isDark ? "gray.300" : "gray.700"}
                              fontStyle={r.comment ? "italic" : "normal"}
                              noOfLines={2}
                            >
                              {r.comment ? `"${r.comment}"` : "No written review comment."}
                            </Text>
                          </Td>

                          {/* Booking Ref */}
                          <Td py={3.5}>
                            <HStack spacing={1}>
                              <Badge
                                colorScheme="gray"
                                variant="outline"
                                fontFamily="mono"
                                fontSize="2xs"
                                px={1.5}
                                borderRadius="md"
                              >
                                #{shortBId}
                              </Badge>
                              {bookingId && (
                                <Tooltip label="Copy booking ID" hasArrow>
                                  <IconButton
                                    size="2xs"
                                    variant="ghost"
                                    icon={
                                      <Icon
                                        as={copiedKey === `bid_${id}` ? FaCheck : FaCopy}
                                        boxSize={2.5}
                                      />
                                    }
                                    onClick={() => copyToClipboard(bookingId, `bid_${id}`, "Booking ID")}
                                    aria-label="Copy ID"
                                  />
                                </Tooltip>
                              )}
                            </HStack>
                          </Td>

                          {/* Actions */}
                          <Td py={3.5} textAlign="right">
                            <HStack spacing={1} justify="flex-end">
                              <Tooltip label="View detailed review dossier" hasArrow>
                                <IconButton
                                  size="xs"
                                  variant="outline"
                                  colorScheme="teal"
                                  icon={<FaEye size={11} />}
                                  onClick={() => handleOpenDetail(r)}
                                  aria-label="View review"
                                />
                              </Tooltip>
                              {canEditRating && (
                                <Tooltip label="Edit rating score / comment" hasArrow>
                                  <IconButton
                                    size="xs"
                                    variant="ghost"
                                    icon={<FaEdit size={11} />}
                                    onClick={() => handleOpenEdit(r)}
                                    aria-label="Edit review"
                                  />
                                </Tooltip>
                              )}
                              {isOwner && (
                                <Tooltip label="Delete rating record" hasArrow>
                                  <IconButton
                                    size="xs"
                                    variant="ghost"
                                    colorScheme="red"
                                    icon={<FaTrash size={10} />}
                                    onClick={() => {
                                      setRatingToDelete(r);
                                      setIsDeleteOpen(true);
                                    }}
                                    aria-label="Delete review"
                                  />
                                </Tooltip>
                              )}
                            </HStack>
                          </Td>
                        </Tr>
                      );
                    })}
                  </Tbody>
                </Table>
              </Box>

              {/* Mobile Card View */}
              <VStack
                display={{ base: "flex", md: "none" }}
                spacing={3}
                p={3}
                align="stretch"
              >
                {pagedRatings.map((r, idx) => {
                  const entity = getEntityMeta(r);
                  const customerName = getCustomerName(r);
                  const sentiment = getSentiment(r.rates);
                  const id = r._id || `mobile-rating-${idx}`;

                  return (
                    <Box
                      key={id}
                      p={4}
                      borderRadius="12px"
                      border="1px solid"
                      borderColor={isDark ? "gray.700" : "gray.200"}
                      bg={isDark ? "gray.750" : "white"}
                      boxShadow="0 1px 3px 0 rgba(0, 0, 0, 0.04)"
                    >
                      <Flex justify="space-between" align="flex-start" gap={2}>
                        <HStack spacing={2}>
                          <Avatar size="xs" name={customerName} bg="teal.500" color="white" />
                          <Box>
                            <Text fontSize="xs" fontWeight="800">
                              {customerName}
                            </Text>
                            <Text fontSize="3xs" color="gray.400">
                              {r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-IN") : ""}
                            </Text>
                          </Box>
                        </HStack>
                        <HStack spacing={1}>
                          {renderStars(r.rates, 12)}
                          <Text fontSize="xs" fontWeight="800">{Number(r.rates || 0).toFixed(1)}</Text>
                        </HStack>
                      </Flex>

                      <HStack spacing={2} mt={2}>
                        <Badge colorScheme={entity.colorScheme} fontSize="3xs" px={2} borderRadius="full">
                          {entity.label}: {entity.name}
                        </Badge>
                        <Badge colorScheme={sentiment.colorScheme} fontSize="3xs" borderRadius="md">
                          {sentiment.label}
                        </Badge>
                      </HStack>

                      <Box
                        mt={2}
                        p={2.5}
                        borderRadius="8px"
                        bg={isDark ? "gray.850" : "gray.50"}
                        border="1px solid"
                        borderColor={isDark ? "gray.700" : "gray.200"}
                      >
                        <Text fontSize="xs" color={isDark ? "gray.300" : "gray.700"} fontStyle={r.comment ? "italic" : "normal"}>
                          {r.comment ? `"${r.comment}"` : "No comment provided."}
                        </Text>
                      </Box>

                      <Flex justify="flex-end" align="center" gap={2} mt={3}>
                        <Button size="xs" variant="outline" leftIcon={<FaEye size={10} />} onClick={() => handleOpenDetail(r)}>
                          Details
                        </Button>
                        {canEditRating && (
                          <IconButton
                            size="xs"
                            variant="ghost"
                            icon={<FaEdit size={10} />}
                            onClick={() => handleOpenEdit(r)}
                            aria-label="Edit"
                          />
                        )}
                        {isOwner && (
                          <IconButton
                            size="xs"
                            variant="ghost"
                            colorScheme="red"
                            icon={<FaTrash size={10} />}
                            onClick={() => {
                              setRatingToDelete(r);
                              setIsDeleteOpen(true);
                            }}
                            aria-label="Delete"
                          />
                        )}
                      </Flex>
                    </Box>
                  );
                })}
              </VStack>

              {/* Pagination */}
              {filteredRatings.length > 0 && (
                <Box p={3} borderTop="1px solid" borderColor={isDark ? "gray.700" : "gray.200"}>
                  <TablePagination
                    page={currentPage}
                    totalPages={totalPages}
                    totalRows={filteredRatings.length}
                    indexOfFirst={(currentPage - 1) * itemsPerPage}
                    indexOfLast={Math.min(currentPage * itemsPerPage, filteredRatings.length)}
                    rowsPerPage={itemsPerPage}
                    onPageChange={setCurrentPage}
                    onRowsPerPageChange={(v) => {
                      setItemsPerPage(v);
                      setCurrentPage(1);
                    }}
                    label="reviews"
                  />
                </Box>
              )}
            </>
          )}
        </Box>
      </Box>

      {/* ================= REVIEW DETAIL MODAL ================= */}
      <Modal isOpen={isDetailOpen} onClose={() => setIsDetailOpen(false)} size="lg">
        <ModalOverlay />
        <ModalContent bg={isDark ? "gray.900" : "white"}>
          <ModalHeader borderBottomWidth="1px" borderColor={isDark ? "gray.800" : "gray.100"}>
            <HStack spacing={2}>
              <Icon as={MdRateReview} color="teal.500" boxSize={5} />
              <Text fontSize="md" fontWeight="bold">Customer Review Dossier</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py={4}>
            {selectedRating && (
              <VStack spacing={4} align="stretch">
                {/* Rating Banner */}
                <Box
                  p={4}
                  borderRadius="xl"
                  bg={isDark ? "gray.800" : "orange.50"}
                  border="1px solid"
                  borderColor={isDark ? "gray.700" : "orange.200"}
                >
                  <Flex justify="space-between" align="center" flexWrap="wrap" gap={2}>
                    <HStack spacing={2}>
                      {renderStars(selectedRating.rates, 20)}
                      <Text fontSize="lg" fontWeight="900" color={GOLD}>
                        {Number(selectedRating.rates || 0).toFixed(1)} / 5.0
                      </Text>
                    </HStack>
                    <Badge colorScheme={getSentiment(selectedRating.rates).colorScheme} fontSize="xs" px={2} py={0.5} borderRadius="full">
                      {getSentiment(selectedRating.rates).label}
                    </Badge>
                  </Flex>
                </Box>

                {/* Comment Box */}
                <Box>
                  <Text fontSize="xs" fontWeight="800" color="gray.500" textTransform="uppercase" mb={1.5}>
                    Customer Comment &amp; Feedback
                  </Text>
                  <Box
                    p={4}
                    borderRadius="lg"
                    bg={isDark ? "gray.850" : "gray.50"}
                    border="1px solid"
                    borderColor={isDark ? "gray.700" : "gray.200"}
                  >
                    <HStack spacing={2} align="flex-start">
                      <Icon as={FaCommentDots} color="teal.500" boxSize={4} mt={0.5} />
                      <Text fontSize="sm" color={isDark ? "gray.200" : "gray.800"} fontStyle="italic">
                        {selectedRating.comment ? `"${selectedRating.comment}"` : "No written comment provided."}
                      </Text>
                    </HStack>
                  </Box>
                </Box>

                {/* Target Entity & Associated Parties */}
                <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                  <Box p={3} borderRadius="lg" bg={isDark ? "gray.800" : "gray.50"} border="1px solid" borderColor={isDark ? "gray.700" : "gray.200"}>
                    <Text fontSize="2xs" color="gray.500" fontWeight="bold" textTransform="uppercase" mb={1}>
                      Evaluated Entity
                    </Text>
                    <Badge colorScheme={getEntityMeta(selectedRating).colorScheme} fontSize="3xs" mb={1}>
                      {getEntityMeta(selectedRating).label}
                    </Badge>
                    <Text fontSize="sm" fontWeight="700">
                      {getEntityMeta(selectedRating).name}
                    </Text>
                  </Box>

                  <Box p={3} borderRadius="lg" bg={isDark ? "gray.800" : "gray.50"} border="1px solid" borderColor={isDark ? "gray.700" : "gray.200"}>
                    <Text fontSize="2xs" color="gray.500" fontWeight="bold" textTransform="uppercase" mb={1}>
                      Customer (Reviewer)
                    </Text>
                    <Text fontSize="sm" fontWeight="700">
                      {getCustomerName(selectedRating)}
                    </Text>
                    <Text fontSize="xs" color="gray.500">
                      {getCustomerEmail(selectedRating) || "No email on file"}
                    </Text>
                  </Box>
                </SimpleGrid>

                {/* Booking ID reference */}
                {selectedRating.bookingId && (
                  <Box p={3} borderRadius="lg" bg={isDark ? "gray.800" : "gray.50"} border="1px solid" borderColor={isDark ? "gray.700" : "gray.200"}>
                    <Flex justify="space-between" align="center">
                      <Box>
                        <Text fontSize="2xs" color="gray.500" fontWeight="bold" textTransform="uppercase">
                          Related Booking ID
                        </Text>
                        <Text fontSize="xs" fontFamily="mono" fontWeight="700">
                          #{String(selectedRating.bookingId?._id || selectedRating.bookingId)}
                        </Text>
                      </Box>
                      <Button
                        size="xs"
                        variant="outline"
                        leftIcon={<FaCopy size={10} />}
                        onClick={() => copyToClipboard(String(selectedRating.bookingId?._id || selectedRating.bookingId), "modal_bid", "Booking ID")}
                      >
                        Copy ID
                      </Button>
                    </Flex>
                  </Box>
                )}
              </VStack>
            )}
          </ModalBody>
          <ModalFooter borderTopWidth="1px" borderColor={isDark ? "gray.800" : "gray.100"}>
            <Button size="sm" variant="outline" onClick={() => setIsDetailOpen(false)}>
              Close
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ================= EDIT REVIEW MODAL ================= */}
      <Modal isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} size="md">
        <ModalOverlay />
        <ModalContent bg={isDark ? "gray.900" : "white"}>
          <ModalHeader>Edit Customer Review</ModalHeader>
          <ModalCloseButton />
          <ModalBody py={4}>
            <VStack spacing={4} align="stretch">
              <Box>
                <Text fontSize="xs" fontWeight="700" mb={1}>
                  Rating Score (Stars)
                </Text>
                <HStack spacing={2}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Button
                      key={s}
                      size="sm"
                      variant={editRates === s ? "solid" : "outline"}
                      colorScheme={editRates === s ? "orange" : "gray"}
                      onClick={() => setEditRates(s)}
                    >
                      {s} ★
                    </Button>
                  ))}
                </HStack>
              </Box>

              <Box>
                <Text fontSize="xs" fontWeight="700" mb={1}>
                  Review Comment Text
                </Text>
                <Textarea
                  value={editComment}
                  onChange={(e) => setEditComment(e.target.value)}
                  placeholder="Enter revised review comment..."
                  rows={4}
                  borderRadius="8px"
                />
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter borderTopWidth="1px" borderColor={isDark ? "gray.800" : "gray.100"}>
            <HStack spacing={2}>
              <Button size="sm" variant="ghost" onClick={() => setIsEditOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                colorScheme="teal"
                isLoading={isSubmittingEdit}
                onClick={handleSaveEdit}
              >
                Save Changes
              </Button>
            </HStack>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* ================= DELETE CONFIRM MODAL ================= */}
      <ConfirmActionModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Customer Rating?"
        description="Are you sure you want to permanently delete this customer review? This will remove the rating score from public aggregates."
        confirmText="Delete Review"
        confirmColorScheme="red"
        icon={FaTrash}
        isLoading={isDeleting}
      />
    </Box>
  );
}
