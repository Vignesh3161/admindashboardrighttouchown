import React, { useState } from "react";
import PropTypes from "prop-types";
import {
  Flex,
  Box,
  Heading,
  Button,
  FormControl,
  FormLabel,
  Input,
  Textarea,
  Image,
  IconButton,
  Select,
  Text,
  SimpleGrid,
  Switch,
  HStack,
  VStack,
  Icon,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Badge,
  useColorModeValue,
} from "@chakra-ui/react";
import {
  FaArrowLeft,
  FaPlus,
  FaTrash,
  FaTag,
  FaDollarSign,
  FaListUl,
  FaImage,
  FaQuestionCircle,
  FaTools,
  FaClock,
  FaShieldAlt,
  FaPercent,
} from "react-icons/fa";
import {
  FormSection,
  FormActionBar,
  TagInput,
  MediaUploader,
  useUnsavedChangesGuard,
} from "components/common";
import FormErrorSummary from "components/feedback/FormErrorSummary";
import GstSettingsModal from "components/Settings/GstSettingsModal";
import {
  clampDiscountPercentage,
  computeServiceEditorPreview,
} from "./servicePricingPreview";

const formatInr = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const PreviewMetric = ({ label, value, helper, tone = "gray" }) => (
  <Box
    p={3}
    bg="white"
    borderRadius="10px"
    border="1px solid"
    borderColor={`${tone}.100`}
  >
    <Text fontSize="3xs" fontWeight="700" color={`${tone}.600`} textTransform="uppercase">
      {label}
    </Text>
    <Text fontSize="lg" fontWeight="800" color={`${tone}.900`} mt={0.5}>
      {value}
    </Text>
    {helper && (
      <Text fontSize="3xs" color={`${tone}.600`} mt={0.5}>
        {helper}
      </Text>
    )}
  </Box>
);

const PreviewLine = ({ label, value, helper, strong = false, tone = "gray" }) => (
  <HStack
    justify="space-between"
    align="start"
    spacing={3}
    py={1.5}
    borderBottomWidth={strong ? 0 : "1px"}
    borderColor="gray.100"
  >
    <Box>
      <Text
        fontSize="xs"
        fontWeight={strong ? "700" : "500"}
        color={strong ? "gray.800" : "gray.600"}
      >
        {label}
      </Text>
      {helper && (
        <Text fontSize="3xs" color="gray.500">
          {helper}
        </Text>
      )}
    </Box>
    <Text
      fontSize="sm"
      fontWeight={strong ? "800" : "600"}
      color={`${tone}.700`}
      whiteSpace="nowrap"
    >
      {value}
    </Text>
  </HStack>
);

/**
 * CategoryServiceEditor Component
 * Decomposed, modernized editor for Categories and Services featuring:
 * - Semantic FormSections with flat, light border styling
 * - TagInput chips for Included / Not Included / Highlights / Brands
 * - MediaUploader with deferred deletion and cover photo reordering (index 0)
 * - ₹ currency adornment on all cost and pricing inputs
 * - FormActionBar with sticky Cancel/Save and dirty-state guard (no Reset button)
 */
export default function CategoryServiceEditor(props) {
  const {
    currentView,
    customColor = "#008080",
    handleBack,
    selectedService,
    newCategory,
    setNewCategory,
    handleCategoryImageUpload,
    handleRemoveCategoryImg,
    handleSubmitCategory,
    handleUpdateCategory,
    isSubmitting = false,
    newService,
    setNewService,
    categories = [],
    selectedCategory,
    setSelectedCategory,
    serviceTypeOptions = ["Installation", "Maintenance", "Repair", "Inspection"],
    pricingTypeOptions = ["fixed", "after_inspection"],
    imageFiles = [],
    setImageFiles,
    setDeletedImages,
    handleSubmitService,
    gstPercentage = 0,
    gstModel = "exclusive_v4",
    commissionGstPercentage = 0,
    tcsPercentage = 0,
    tcsEnabled = false,
    setGstPercentage,
    onGstConfigChange,
    formError = null,
    fieldErrors = null,
    onClearError,
  } = props;

  const [isDirty, setIsDirty] = useState(false);
  const [isGstModalOpen, setIsGstModalOpen] = useState(false);

  // Guard against losing edits from Back button, sidebar navigation, or page reload
  const { confirmNavigation, DiscardDialog } = useUnsavedChangesGuard({
    isDirty,
    onDiscard: () => {
      setIsDirty(false);
      if (onClearError) onClearError();
    },
  });

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
    if (formError && onClearError) onClearError();
  };

  const isCategoryMode = currentView === "addCategory" || currentView === "editCategory";
  const title =
    currentView === "addCategory"
      ? "Add New Service Category"
      : currentView === "editCategory"
      ? "Edit Service Category"
      : selectedService
      ? "Edit Service"
      : "Add New Service";

  const subtitle = isCategoryMode
    ? "Define service category details and display icon"
    : "Configure service pricing, commission, deliverables, duration, and photos";

  // Category Save
  const handleCategorySave = () => {
    setIsDirty(false);
    if (currentView === "editCategory") {
      handleUpdateCategory();
    } else {
      handleSubmitCategory();
    }
  };

  // Service Save
  const handleServiceSave = () => {
    setIsDirty(false);
    handleSubmitService();
  };

  // MediaUploader change handler (deferred deletion + cover photo)
  const handleMediaChange = ({ activeImages, pendingDeletions, newFiles }) => {
    markDirty();

    // Update active images list in service state
    setNewService((prev) => ({
      ...prev,
      serviceImages: activeImages,
    }));

    // Queue client files for upload on Save
    if (setImageFiles) {
      setImageFiles(newFiles);
    }

    // Queue publicIds for server deletion on Save
    if (setDeletedImages) {
      const idsToDelete = pendingDeletions
        .map((img) => (typeof img === "object" ? img.public_id || img._id || img.url : img))
        .filter(Boolean);
      setDeletedImages(idsToDelete);
    }
  };

  // Customer price is GST-INCLUSIVE and reflects catalog discount (`sellingPrice`).
  // In v4 the entered serviceCost is the ex-GST base and GST is added on top;
  // in legacy v3 GST is extracted from the entered price. Commission and payout
  // are always computed on the post-discount ex-GST base, matching Cart, Booking
  // snapshot, and Payment calculations 1:1.
  const {
    mrpWithGst,
    discountPct,
    discountAmountGross,
    commission,
    commissionAmount,
    commissionGstPercentage: commissionGstRate,
    commissionGstAmount,
    tcsPercentage: tcsRate,
    tcsEnabled: tcsOn,
    tcsAmount,
    gstRate,
    exclusive,
    inclusiveBase,
    gstIncludedAmount,
    gstAmount,
    customerPrice,
    technicianPayout,
    technicianNetAfterGst,
    platformNetRevenue,
    platformCashRetained,
  } = computeServiceEditorPreview({
    serviceCost: newService?.serviceCost,
    serviceDiscountPercentage: newService?.serviceDiscountPercentage,
    commissionPercentage: newService?.commissionPercentage,
    gstPercentage,
    gstModel,
    commissionGstPercentage,
    tcsPercentage,
    tcsEnabled,
  });

  return (
    <Flex flexDirection="column" minH="100%" w="100%" bg={useColorModeValue("gray.50", "gray.900")}>
      <DiscardDialog />
      <GstSettingsModal
        isOpen={isGstModalOpen}
        onClose={() => setIsGstModalOpen(false)}
        onSuccess={(result) => {
          if (onGstConfigChange) {
            onGstConfigChange(result);
            return;
          }
          if (setGstPercentage && typeof result === "number") {
            setGstPercentage(result);
          }
        }}
      />

      {/* Header */}
      <Box p={{ base: 4, md: 6 }} pb={3}>
        <Flex align="center" gap={3} mb={1}>
          <Button
            variant="ghost"
            leftIcon={<FaArrowLeft />}
            onClick={() => confirmNavigation(handleBack)}
            size="sm"
            color="gray.600"
            _hover={{ bg: "gray.200" }}
          >
            Back
          </Button>
          <Heading size="md" color="gray.800" letterSpacing="-0.01em">
            {title}
          </Heading>
        </Flex>
        <Text fontSize="xs" color="gray.500" ml={{ base: 0, sm: "70px" }}>
          {subtitle}
        </Text>
      </Box>

      {/* Form Container */}
      <Box flex="1" px={{ base: 4, md: 6 }} py={2} maxW="1200px" w="100%" mx="auto">
        {(formError || (fieldErrors && Object.keys(fieldErrors).length > 0)) && (
          <Box mb={4}>
            <FormErrorSummary
              error={formError}
              fieldErrors={fieldErrors}
              onRetry={isCategoryMode ? handleCategorySave : handleServiceSave}
            />
          </Box>
        )}
        {/* ================= CATEGORY FORM ================= */}
        {isCategoryMode && (
          <Box>
            <FormSection
              title="Service Category Details"
              description="Basic information about the service category"
              icon={<FaTag />}
            >
              <VStack spacing={4} align="stretch">
                <FormControl isRequired>
                  <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                    Service Category Name
                  </FormLabel>
                  <Input
                    placeholder="e.g. AC Repair & Servicing, Plumbing"
                    value={newCategory?.category || ""}
                    onChange={(e) => {
                      markDirty();
                      setNewCategory({ ...newCategory, category: e.target.value });
                    }}
                    size="md"
                    borderRadius="8px"
                  />
                </FormControl>

                <FormControl isRequired>
                  <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                    Description
                  </FormLabel>
                  <Textarea
                    placeholder="Describe what services belong to this category..."
                    value={newCategory?.description || ""}
                    onChange={(e) => {
                      markDirty();
                      setNewCategory({ ...newCategory, description: e.target.value });
                    }}
                    rows={3}
                    borderRadius="8px"
                    fontSize="sm"
                  />
                </FormControl>
              </VStack>
            </FormSection>

            <FormSection
              title="Service Category Icon / Image"
              description="Upload an icon or photo representing this service category"
              icon={<FaImage />}
            >
              {newCategory?.image || newCategory?.url ? (
                <HStack spacing={4} align="center">
                  <Box
                    boxSize="88px"
                    borderRadius="10px"
                    overflow="hidden"
                    border="1px solid"
                    borderColor="gray.200"
                  >
                    <Image
                      src={newCategory.image || newCategory.url}
                      alt="Category"
                      boxSize="100%"
                      objectFit="cover"
                    />
                  </Box>
                  <VStack align="flex-start" spacing={1}>
                    <Text fontSize="xs" fontWeight="600">
                      Current Category Image
                    </Text>
                    <Button
                      size="xs"
                      colorScheme="red"
                      variant="outline"
                      leftIcon={<FaTrash />}
                      onClick={() => {
                        markDirty();
                        handleRemoveCategoryImg();
                      }}
                    >
                      Remove Image
                    </Button>
                  </VStack>
                </HStack>
              ) : (
                <Box
                  border="2px dashed"
                  borderColor="gray.200"
                  borderRadius="10px"
                  p={6}
                  textAlign="center"
                  position="relative"
                  _hover={{ borderColor: "teal.400", bg: "teal.50" }}
                >
                  <Input
                    type="file"
                    accept="image/*"
                    position="absolute"
                    inset={0}
                    opacity={0}
                    cursor="pointer"
                    onChange={(e) => {
                      markDirty();
                      handleCategoryImageUpload(e);
                    }}
                  />
                  <VStack spacing={2} align="center">
                    <Icon as={FaImage} boxSize={6} color="teal.500" />
                    <Text fontSize="sm" fontWeight="600">
                      Click to upload category image
                    </Text>
                    <Text fontSize="2xs" color="gray.500">
                      PNG, JPG, or WEBP up to 5MB
                    </Text>
                  </VStack>
                </Box>
              )}
            </FormSection>
          </Box>
        )}

        {/* ================= SERVICE FORM ================= */}
        {!isCategoryMode && (
          <Box>
            {/* 1. Basic Information */}
            <FormSection
              title="Basic Information"
              description="Specify service title, category association, and service classification"
              icon={<FaTag />}
            >
              <VStack spacing={4} align="stretch">
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Service Name
                    </FormLabel>
                    <Input
                      placeholder="e.g. Split AC Deep Cleaning & Foam Jet Wash"
                      value={newService?.serviceName || ""}
                      onChange={(e) => {
                        markDirty();
                        setNewService({ ...newService, serviceName: e.target.value });
                      }}
                      size="md"
                      borderRadius="8px"
                    />
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Category
                    </FormLabel>
                    <Select
                      placeholder="Select category"
                      value={
                        (typeof selectedCategory === "object"
                          ? selectedCategory?._id
                          : selectedCategory || newService?.categoryId) || ""
                      }
                      onChange={(e) => {
                        markDirty();
                        const cat = categories.find((c) => c._id === e.target.value);
                        setSelectedCategory(cat || { _id: e.target.value });
                        setNewService({ ...newService, categoryId: e.target.value });
                      }}
                      size="md"
                      borderRadius="8px"
                    >
                      {categories.map((cat) => (
                        <option key={cat._id} value={cat._id}>
                          {cat.category || cat.name}
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Service Type
                    </FormLabel>
                    <Select
                      value={newService?.serviceType || "Maintenance"}
                      onChange={(e) => {
                        markDirty();
                        setNewService({ ...newService, serviceType: e.target.value });
                      }}
                      size="md"
                      borderRadius="8px"
                    >
                      {serviceTypeOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Pricing Model
                    </FormLabel>
                    <Select
                      value={newService?.pricingType || "fixed"}
                      onChange={(e) => {
                        markDirty();
                        setNewService({ ...newService, pricingType: e.target.value });
                      }}
                      size="md"
                      borderRadius="8px"
                    >
                      {pricingTypeOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt === "fixed" ? "Fixed Price" : "Quote After Inspection"}
                        </option>
                      ))}
                    </Select>
                  </FormControl>
                </SimpleGrid>

                <FormControl isRequired>
                  <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                    Service Description
                  </FormLabel>
                  <Textarea
                    placeholder="Provide a comprehensive description of the service, process, and deliverables..."
                    value={newService?.description || ""}
                    onChange={(e) => {
                      markDirty();
                      setNewService({ ...newService, description: e.target.value });
                    }}
                    rows={3}
                    borderRadius="8px"
                    fontSize="sm"
                  />
                </FormControl>
              </VStack>
            </FormSection>

            {/* 2. Pricing & Commission */}
            <FormSection
              title="Pricing & Financial Commission"
              description="Define customer billing cost, technician payout, and platform commission"
              icon={<FaDollarSign />}
            >
              <VStack spacing={4} align="stretch">
                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      {exclusive ? "Base Price (excl. GST)" : "Customer Price (incl. GST)"}
                    </FormLabel>
                    <InputGroup size="md">
                      <InputLeftElement pointerEvents="none" color="gray.500" fontSize="sm">
                        ₹
                      </InputLeftElement>
                      <Input
                        type="number"
                        placeholder="0"
                        value={newService?.serviceCost ?? 0}
                        onChange={(e) => {
                          markDirty();
                          setNewService({
                            ...newService,
                            serviceCost: e.target.value === "" ? "" : Number(e.target.value),
                          });
                        }}
                        borderRadius="8px"
                      />
                    </InputGroup>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Minimum Visit Charge
                    </FormLabel>
                    <InputGroup size="md">
                      <InputLeftElement pointerEvents="none" color="gray.500" fontSize="sm">
                        ₹
                      </InputLeftElement>
                      <Input
                        type="number"
                        placeholder="0"
                        value={newService?.minimumVisitCharge ?? 0}
                        onChange={(e) => {
                          markDirty();
                          setNewService({
                            ...newService,
                            minimumVisitCharge: e.target.value === "" ? "" : Number(e.target.value),
                          });
                        }}
                        borderRadius="8px"
                      />
                    </InputGroup>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Platform Commission
                    </FormLabel>
                    <InputGroup size="md">
                      <Input
                        type="number"
                        min={0}
                        max={50}
                        placeholder="0"
                        value={
                          newService?.commissionPercentage === undefined ||
                          newService?.commissionPercentage === null
                            ? ""
                            : newService.commissionPercentage
                        }
                        onChange={(e) => {
                          markDirty();
                          setNewService({
                            ...newService,
                            _commissionAbsentOnLoad: false,
                            commissionPercentage:
                              e.target.value === ""
                                ? ""
                                : Math.min(50, Math.max(0, Number(e.target.value))),
                          });
                        }}
                        onBlur={() => {
                          if (newService?.commissionPercentage === "") {
                            setNewService({
                              ...newService,
                              _commissionAbsentOnLoad: false,
                              commissionPercentage: 0,
                            });
                          }
                        }}
                        borderRadius="8px"
                      />
                      <InputRightElement pointerEvents="none" color="gray.500" fontSize="sm">
                        %
                      </InputRightElement>
                    </InputGroup>
                  </FormControl>
                </SimpleGrid>

                <Box
                  p={{ base: 4, md: 5 }}
                  bg={exclusive ? "purple.50" : "blue.50"}
                  borderRadius="14px"
                  border="1px solid"
                  borderColor={exclusive ? "purple.100" : "blue.100"}
                >
                  <HStack justify="space-between" align="flex-start" spacing={3} flexWrap="wrap">
                    <Box>
                      <HStack spacing={2} flexWrap="wrap">
                        <Text
                          fontSize="sm"
                          fontWeight="800"
                          color={exclusive ? "purple.900" : "blue.900"}
                        >
                          Pricing Summary
                        </Text>
                        <Badge
                          colorScheme={exclusive ? "purple" : "blue"}
                          variant="subtle"
                          fontSize="3xs"
                        >
                          {exclusive ? "Exclusive v4" : "Inclusive v3"}
                        </Badge>
                      </HStack>
                      <Text fontSize="2xs" color="gray.600" mt={1}>
                        Live split of what the customer pays, the technician receives, and the platform earns.
                      </Text>
                    </Box>
                    <Button
                      size="xs"
                      variant="outline"
                      colorScheme={exclusive ? "purple" : "blue"}
                      leftIcon={<FaPercent />}
                      onClick={() => setIsGstModalOpen(true)}
                      flexShrink={0}
                    >
                      GST settings
                    </Button>
                  </HStack>

                  <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} spacing={3} mt={4}>
                    <PreviewMetric
                      label="Customer pays"
                      value={formatInr(customerPrice)}
                      helper="GST-inclusive service card price"
                      tone="purple"
                    />
                    <PreviewMetric
                      label="Taxable base"
                      value={formatInr(inclusiveBase)}
                      helper={exclusive ? "After discount, before GST" : "Extracted from inclusive price"}
                      tone="blue"
                    />
                    <PreviewMetric
                      label={`GST (${gstRate}%)`}
                      value={formatInr(exclusive ? gstAmount : gstIncludedAmount)}
                      helper={exclusive ? "Added on top" : "Included in price"}
                      tone="cyan"
                    />
                    <PreviewMetric
                      label="Technician payout"
                      value={formatInr(technicianPayout)}
                      helper={exclusive ? "After commission, GST and TCS" : `After ${commission}% commission`}
                      tone="teal"
                    />
                  </SimpleGrid>

                  <Box
                    mt={4}
                    bg="white"
                    borderRadius="10px"
                    border="1px solid"
                    borderColor="gray.200"
                    px={4}
                    py={2}
                  >
                    <PreviewLine
                      label="MRP (incl. GST)"
                      value={formatInr(mrpWithGst)}
                      helper={exclusive ? "Admin base + GST on MRP" : "Customer-facing list price"}
                    />
                    {discountPct > 0 && (
                      <PreviewLine
                        label={`Discount (${discountPct}%)`}
                        value={`- ${formatInr(discountAmountGross)}`}
                        helper="Applied before GST and commission"
                        tone="green"
                      />
                    )}
                    <PreviewLine label="Taxable base" value={formatInr(inclusiveBase)} />
                    <PreviewLine
                      label={exclusive ? `GST added (${gstRate}%)` : `GST included (${gstRate}%)`}
                      value={formatInr(exclusive ? gstAmount : gstIncludedAmount)}
                    />
                    <PreviewLine
                      label="Customer pays"
                      value={formatInr(customerPrice)}
                      strong
                    />
                    <PreviewLine
                      label={`Commission (${commission}%)`}
                      value={`- ${formatInr(commissionAmount)}`}
                      helper="Charged on the taxable base, not on GST or tip"
                    />
                    {exclusive && (
                      <>
                        <PreviewLine
                          label={`Commission GST (${commissionGstRate}%)`}
                          value={`- ${formatInr(commissionGstAmount)}`}
                          helper="Retained by the platform on its commission"
                        />
                        <PreviewLine
                          label={tcsOn ? `TCS withheld (${tcsRate}%)` : "TCS withheld"}
                          value={`- ${formatInr(tcsAmount)}`}
                          helper={tcsOn ? "Withheld from the technician payout" : "TCS is currently off"}
                        />
                      </>
                    )}
                    <PreviewLine
                      label="Technician receives"
                      value={formatInr(technicianPayout)}
                      strong
                      tone="teal"
                      helper={
                        exclusive
                          ? `After GST remittance: ${formatInr(technicianNetAfterGst)}`
                          : "Ex-GST payout after commission"
                      }
                    />
                    <PreviewLine
                      label="Platform commission"
                      value={formatInr(platformNetRevenue)}
                    />
                    {exclusive && (
                      <PreviewLine
                        label="Platform cash retained"
                        value={formatInr(platformCashRetained)}
                        helper="Commission + commission GST + TCS, before tax remittance"
                      />
                    )}
                  </Box>

                  <Text fontSize="2xs" color="gray.500" mt={3}>
                    {exclusive
                      ? "Customer total = base + GST. Technician payout = customer total - commission - commission GST - TCS. Tips are separate and go 100% to the technician."
                      : "Customer total already includes GST. The technician payout is the ex-GST base minus commission. GST is only split out for display."}
                  </Text>
                </Box>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Customer Discount
                    </FormLabel>
                    <InputGroup size="md">
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        placeholder="0"
                        value={newService?.serviceDiscountPercentage ?? 0}
                        onChange={(e) => {
                          markDirty();
                          setNewService({
                            ...newService,
                            serviceDiscountPercentage:
                              e.target.value === "" ? "" : clampDiscountPercentage(e.target.value),
                          });
                        }}
                        onBlur={() => {
                          if (
                            newService?.serviceDiscountPercentage === "" ||
                            newService?.serviceDiscountPercentage === undefined ||
                            newService?.serviceDiscountPercentage === null
                          ) {
                            setNewService({
                              ...newService,
                              serviceDiscountPercentage: 0,
                            });
                          }
                        }}
                        borderRadius="8px"
                      />
                      <InputRightElement pointerEvents="none" color="gray.500" fontSize="sm">
                        %
                      </InputRightElement>
                    </InputGroup>
                  </FormControl>

                  <FormControl display="flex" alignItems="center" pt={4}>
                    <FormLabel htmlFor="zone-restricted" mb="0" fontSize="xs" fontWeight="600" color="gray.700">
                      Zone Restricted?
                    </FormLabel>
                    <Switch
                      id="zone-restricted"
                      isChecked={Boolean(newService?.zoneRestricted)}
                      onChange={(e) => {
                        markDirty();
                        setNewService({ ...newService, zoneRestricted: e.target.checked });
                      }}
                      colorScheme="teal"
                      size="sm"
                    />
                  </FormControl>
                </SimpleGrid>
              </VStack>
            </FormSection>

            {/* 3. Execution & SLA Settings */}
            <FormSection
              title="Execution & SLA Details"
              description="Configure service duration, site visits, and spare parts"
              icon={<FaClock />}
            >
              <VStack spacing={4} align="stretch">
                <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={4}>
                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Duration in Minutes
                    </FormLabel>
                    <Input
                      type="number"
                      placeholder="60"
                      value={newService?.durationMinutes ?? 60}
                      onChange={(e) => {
                        markDirty();
                        const val = e.target.value === "" ? "" : Number(e.target.value);
                        setNewService({
                          ...newService,
                          durationMinutes: val,
                          duration: val ? `${val} mins` : "",
                        });
                      }}
                      borderRadius="8px"
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Duration Label
                    </FormLabel>
                    <Input
                      placeholder="e.g. 60 mins"
                      value={newService?.duration || "60 mins"}
                      onChange={(e) => {
                        markDirty();
                        setNewService({ ...newService, duration: e.target.value });
                      }}
                      borderRadius="8px"
                    />
                  </FormControl>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, sm: 2, md: 4 }} spacing={4} pt={2}>
                  <FormControl display="flex" alignItems="center">
                    <FormLabel htmlFor="site-visit" mb="0" fontSize="xs" fontWeight="600" color="gray.700">
                      Site Visit Required?
                    </FormLabel>
                    <Switch
                      id="site-visit"
                      isChecked={Boolean(newService?.siteVisitRequired ?? true)}
                      onChange={(e) => {
                        markDirty();
                        setNewService({ ...newService, siteVisitRequired: e.target.checked });
                      }}
                      colorScheme="teal"
                      size="sm"
                    />
                  </FormControl>

                  <FormControl display="flex" alignItems="center">
                    <FormLabel htmlFor="spare-parts" mb="0" fontSize="xs" fontWeight="600" color="gray.700">
                      Requires Spare Parts?
                    </FormLabel>
                    <Switch
                      id="spare-parts"
                      isChecked={Boolean(newService?.requiresSpareParts)}
                      onChange={(e) => {
                        markDirty();
                        setNewService({ ...newService, requiresSpareParts: e.target.checked });
                      }}
                      colorScheme="teal"
                      size="sm"
                    />
                  </FormControl>

                  <FormControl display="flex" alignItems="center">
                    <FormLabel htmlFor="is-popular" mb="0" fontSize="xs" fontWeight="600" color="gray.700">
                      Popular Service?
                    </FormLabel>
                    <Switch
                      id="is-popular"
                      isChecked={Boolean(newService?.isPopular)}
                      onChange={(e) => {
                        markDirty();
                        setNewService({ ...newService, isPopular: e.target.checked });
                      }}
                      colorScheme="teal"
                      size="sm"
                    />
                  </FormControl>

                  <FormControl display="flex" alignItems="center">
                    <FormLabel htmlFor="is-recommended" mb="0" fontSize="xs" fontWeight="600" color="gray.700">
                      Recommended?
                    </FormLabel>
                    <Switch
                      id="is-recommended"
                      isChecked={Boolean(newService?.isRecommended)}
                      onChange={(e) => {
                        markDirty();
                        setNewService({ ...newService, isRecommended: e.target.checked });
                      }}
                      colorScheme="teal"
                      size="sm"
                    />
                  </FormControl>
                </SimpleGrid>
              </VStack>
            </FormSection>

            {/* 4. Scope of Work (TagInputs) */}
            <FormSection
              title="Scope of Work & Deliverables"
              description="Define deliverables, checklist items, exclusions, and service highlights"
              icon={<FaListUl />}
            >
              <VStack spacing={4} align="stretch">
                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600" color="teal.700">
                    What's Included
                  </FormLabel>
                  <TagInput
                    value={Array.isArray(newService?.whatIncluded) ? newService.whatIncluded : []}
                    onChange={(tags) => {
                      markDirty();
                      setNewService({ ...newService, whatIncluded: tags });
                    }}
                    placeholder="Add included step and press Enter..."
                    colorScheme="teal"
                    helperText="Items covered by standard service fee (e.g. Foam jet wash, Filter cleaning, Gas leak inspection)."
                  />
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600" color="red.600">
                    What's Not Included
                  </FormLabel>
                  <TagInput
                    value={Array.isArray(newService?.whatNotIncluded) ? newService.whatNotIncluded : []}
                    onChange={(tags) => {
                      markDirty();
                      setNewService({ ...newService, whatNotIncluded: tags });
                    }}
                    placeholder="Add excluded item and press Enter..."
                    colorScheme="red"
                    helperText="Items that require separate payment or spare part purchases (e.g. Copper pipe replacement, Stand bracket)."
                  />
                </FormControl>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Service Highlights
                    </FormLabel>
                    <TagInput
                      value={Array.isArray(newService?.serviceHighlights) ? newService.serviceHighlights : []}
                      onChange={(tags) => {
                        markDirty();
                        setNewService({ ...newService, serviceHighlights: tags });
                      }}
                      placeholder="e.g. Verified Experts, Eco-friendly chemical..."
                      colorScheme="purple"
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Supported Brands
                    </FormLabel>
                    <TagInput
                      value={Array.isArray(newService?.supportedBrands) ? newService.supportedBrands : []}
                      onChange={(tags) => {
                        markDirty();
                        setNewService({ ...newService, supportedBrands: tags });
                      }}
                      placeholder="e.g. Daikin, Voltas, LG, Samsung..."
                      colorScheme="blue"
                    />
                  </FormControl>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Tools & Equipment Needed
                    </FormLabel>
                    <TagInput
                      value={Array.isArray(newService?.toolsEquipments) ? newService.toolsEquipments : []}
                      onChange={(tags) => {
                        markDirty();
                        setNewService({ ...newService, toolsEquipments: tags });
                      }}
                      placeholder="e.g. High pressure jet, Manifold gauge..."
                      colorScheme="orange"
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Service Checklist Points
                    </FormLabel>
                    <TagInput
                      value={Array.isArray(newService?.serviceChecklist) ? newService.serviceChecklist : []}
                      onChange={(tags) => {
                        markDirty();
                        setNewService({ ...newService, serviceChecklist: tags });
                      }}
                      placeholder="e.g. Pre-service test run, Post-service drain check..."
                      colorScheme="teal"
                    />
                  </FormControl>
                </SimpleGrid>
              </VStack>
            </FormSection>

            {/* 5. Service Photos (MediaUploader with deferred deletion) */}
            <FormSection
              title="Service Photos & Gallery"
              description="Upload up to 5 photos. The first image is set as the primary cover photo."
              icon={<FaImage />}
            >
              <MediaUploader
                existingImages={Array.isArray(newService?.serviceImages) ? newService.serviceImages : []}
                newFiles={imageFiles}
                onChange={handleMediaChange}
                maxImages={5}
              />
            </FormSection>

            {/* 6. FAQs */}
            <FormSection
              title="Frequently Asked Questions (FAQs)"
              description="Customer guidance and FAQs for this specific service"
              icon={<FaQuestionCircle />}
              action={
                <Button
                  size="xs"
                  leftIcon={<FaPlus />}
                  colorScheme="teal"
                  variant="outline"
                  onClick={() => {
                    markDirty();
                    const faqs = Array.isArray(newService?.frequentlyAskedQuestions)
                      ? [...newService.frequentlyAskedQuestions]
                      : [];
                    setNewService({
                      ...newService,
                      frequentlyAskedQuestions: [...faqs, { question: "", answer: "" }],
                    });
                  }}
                >
                  Add FAQ
                </Button>
              }
            >
              {!newService?.frequentlyAskedQuestions ||
              newService.frequentlyAskedQuestions.length === 0 ? (
                <Text fontSize="xs" color="gray.500" fontStyle="italic">
                  No FAQs added yet. Click "Add FAQ" above to add customer FAQs.
                </Text>
              ) : (
                <VStack spacing={3} align="stretch">
                  {newService.frequentlyAskedQuestions.map((faq, idx) => (
                    <Box
                      key={idx}
                      p={3.5}
                      border="1px solid"
                      borderColor="gray.200"
                      borderRadius="8px"
                      bg="gray.50"
                    >
                      <Flex justify="space-between" align="center" mb={2}>
                        <Text fontSize="2xs" fontWeight="700" color="teal.700">
                          QUESTION #{idx + 1}
                        </Text>
                        <IconButton
                          aria-label="Remove FAQ"
                          icon={<FaTrash />}
                          size="xs"
                          colorScheme="red"
                          variant="ghost"
                          onClick={() => {
                            markDirty();
                            const updated = newService.frequentlyAskedQuestions.filter(
                              (_, i) => i !== idx
                            );
                            setNewService({ ...newService, frequentlyAskedQuestions: updated });
                          }}
                        />
                      </Flex>
                      <VStack spacing={2} align="stretch">
                        <Input
                          placeholder="e.g. How long does the deep cleaning take?"
                          value={faq.question || ""}
                          onChange={(e) => {
                            markDirty();
                            const updated = [...newService.frequentlyAskedQuestions];
                            updated[idx] = { ...updated[idx], question: e.target.value };
                            setNewService({ ...newService, frequentlyAskedQuestions: updated });
                          }}
                          size="sm"
                          bg="white"
                          borderRadius="6px"
                        />
                        <Textarea
                          placeholder="e.g. Usually between 45 to 60 minutes per AC unit."
                          value={faq.answer || ""}
                          onChange={(e) => {
                            markDirty();
                            const updated = [...newService.frequentlyAskedQuestions];
                            updated[idx] = { ...updated[idx], answer: e.target.value };
                            setNewService({ ...newService, frequentlyAskedQuestions: updated });
                          }}
                          size="sm"
                          rows={2}
                          bg="white"
                          borderRadius="6px"
                        />
                      </VStack>
                    </Box>
                  ))}
                </VStack>
              )}
            </FormSection>
          </Box>
        )}
      </Box>

      {/* Sticky Bottom Action Bar (Cancel + Save, No Reset button) */}
      <FormActionBar
        onCancel={() => confirmNavigation(handleBack)}
        onSave={isCategoryMode ? handleCategorySave : handleServiceSave}
        isLoading={isSubmitting}
        isDirty={isDirty}
        saveLabel={
          isCategoryMode
            ? currentView === "editCategory"
              ? "Update Service Category"
              : "Create Service Category"
            : selectedService
            ? "Update Service"
            : "Create Service"
        }
        cancelLabel="Cancel"
      />
    </Flex>
  );
}

CategoryServiceEditor.propTypes = {
  currentView: PropTypes.string.isRequired,
  customColor: PropTypes.string,
  handleBack: PropTypes.func.isRequired,
  selectedService: PropTypes.object,
  newCategory: PropTypes.object,
  setNewCategory: PropTypes.func,
  handleCategoryImageUpload: PropTypes.func,
  handleRemoveCategoryImg: PropTypes.func,
  handleSubmitCategory: PropTypes.func,
  handleUpdateCategory: PropTypes.func,
  isSubmitting: PropTypes.bool,
  newService: PropTypes.object,
  setNewService: PropTypes.func,
  categories: PropTypes.array,
  selectedCategory: PropTypes.object,
  setSelectedCategory: PropTypes.func,
  serviceTypeOptions: PropTypes.array,
  pricingTypeOptions: PropTypes.array,
  imageFiles: PropTypes.array,
  setImageFiles: PropTypes.func,
  setDeletedImages: PropTypes.func,
  handleSubmitService: PropTypes.func,
};
