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
  useColorModeValue,
} from "@chakra-ui/react";
import {
  FaArrowLeft,
  FaPlus,
  FaTrash,
  FaInfoCircle,
  FaTag,
  FaDollarSign,
  FaListUl,
  FaImage,
  FaQuestionCircle,
} from "react-icons/fa";
import {
  FormSection,
  FormActionBar,
  TagInput,
  MediaUploader,
  useUnsavedChangesGuard,
} from "components/common";
import FormErrorSummary from "components/feedback/FormErrorSummary";

/**
 * CategoryProductEditor Component
 * Modernized editor for Categories and Products featuring:
 * - Semantic FormSections with flat, light border styling
 * - TagInput chips for Included / Not Included items (serializing to string[])
 * - MediaUploader with deferred deletion and cover photo reordering (index 0)
 * - InputLeftElement with ₹ currency adornment
 * - Sticky FormActionBar with Cancel/Save and dirty-state guard (no confusing Reset button)
 */
export default function CategoryProductEditor(props) {
  const {
    currentView,
    customColor = "#008080",
    handleBack,
    selectedProduct,
    newCategory,
    setNewCategory,
    handleCategoryImageUpload,
    handleRemoveCategoryImg,
    handleSubmitCategory,
    handleUpdateCategory,
    isSubmitting = false,
    newProduct,
    setNewProduct,
    categories = [],
    selectedCategory,
    setSelectedCategory,
    statusOptions = ["Available", "Out of Stock", "Discontinued"],
    imageFiles = [],
    setImageFiles,
    setDeletedImageIds,
    handleSubmitProduct,
    formError = null,
    fieldErrors = null,
    onClearError,
  } = props;

  const [isDirty, setIsDirty] = useState(false);

  // Unsaved changes guard: intercepts back button, route navigation, and window beforeunload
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
      ? "Add New Product Category"
      : currentView === "editCategory"
      ? "Edit Product Category"
      : selectedProduct
      ? "Edit Product"
      : "Add New Product";

  const subtitle = isCategoryMode
    ? "Define product category details and display icon"
    : "Configure catalog specifications, pricing boundaries, deliverables, and media";

  // Category Save Handler
  const handleCategorySave = () => {
    setIsDirty(false);
    if (currentView === "editCategory") {
      handleUpdateCategory();
    } else {
      handleSubmitCategory();
    }
  };

  // Product Save Handler
  const handleProductSave = () => {
    setIsDirty(false);
    handleSubmitProduct();
  };

  // Image change handler from MediaUploader
  const handleMediaChange = ({ activeImages, pendingDeletions, newFiles }) => {
    markDirty();

    // Update active images list in product state (cover is index 0)
    setNewProduct((prev) => ({
      ...prev,
      images: activeImages,
    }));

    // Queue new File objects for upload on Save
    if (setImageFiles) {
      setImageFiles(newFiles);
    }

    // Queue pending deletion publicIds for server removal on Save
    if (setDeletedImageIds) {
      const idsToDelete = pendingDeletions
        .map((img) => (typeof img === "object" ? img.public_id || img.url : img))
        .filter(Boolean);
      setDeletedImageIds(idsToDelete);
    }
  };

  return (
    <Flex flexDirection="column" minH="100%" w="100%" bg={useColorModeValue("gray.50", "gray.900")}>
      <DiscardDialog />

      {/* Top Header */}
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

      {/* Scrollable Form Body */}
      <Box flex="1" px={{ base: 4, md: 6 }} py={2} maxW="1200px" w="100%" mx="auto">
        {(formError || (fieldErrors && Object.keys(fieldErrors).length > 0)) && (
          <Box mb={4}>
            <FormErrorSummary
              error={formError}
              fieldErrors={fieldErrors}
              onRetry={isCategoryMode ? handleCategorySave : handleProductSave}
            />
          </Box>
        )}
        {/* ================= CATEGORY FORM ================= */}
        {isCategoryMode && (
          <Box>
            <FormSection
              title="Product Category Details"
              description="Basic information about the product category"
              icon={<FaTag />}
            >
              <VStack spacing={4} align="stretch">
                <FormControl isRequired>
                  <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                    Product Category Name
                  </FormLabel>
                  <Input
                    placeholder="e.g. Water Purifiers, Smart Home Appliances"
                    value={newCategory?.name || ""}
                    onChange={(e) => {
                      markDirty();
                      setNewCategory({
                        ...newCategory,
                        name: e.target.value,
                        categoryType: "product",
                      });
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
                    placeholder="Describe what products belong to this category..."
                    value={newCategory?.description || ""}
                    onChange={(e) => {
                      markDirty();
                      setNewCategory({
                        ...newCategory,
                        description: e.target.value,
                        categoryType: "product",
                      });
                    }}
                    rows={3}
                    borderRadius="8px"
                    fontSize="sm"
                  />
                </FormControl>
              </VStack>
            </FormSection>

            <FormSection
              title="Product Category Icon / Image"
              description="Upload a high-resolution icon or photo representing this product category"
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

        {/* ================= PRODUCT FORM ================= */}
        {!isCategoryMode && (
          <Box>
            {/* 1. Basic Information */}
            <FormSection
              title="Basic Information"
              description="Specify product identity, category grouping, and catalog availability"
              icon={<FaTag />}
            >
              <VStack spacing={4} align="stretch">
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Product Name
                    </FormLabel>
                    <Input
                      placeholder="e.g. Daikin Inverter 1.5 Ton AC"
                      value={newProduct?.name || ""}
                      onChange={(e) => {
                        markDirty();
                        setNewProduct({ ...newProduct, name: e.target.value });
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
                          : selectedCategory) || ""
                      }
                      onChange={(e) => {
                        markDirty();
                        const cat = categories.find((c) => c._id === e.target.value);
                        setSelectedCategory(cat || { _id: e.target.value });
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

                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Catalog Status
                    </FormLabel>
                    <Select
                      value={newProduct?.status || "Available"}
                      onChange={(e) => {
                        markDirty();
                        setNewProduct({ ...newProduct, status: e.target.value });
                      }}
                      size="md"
                      borderRadius="8px"
                    >
                      {statusOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </Select>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Product Type
                    </FormLabel>
                    <Select
                      value={newProduct?.productType || "Hardware"}
                      onChange={(e) => {
                        markDirty();
                        setNewProduct({ ...newProduct, productType: e.target.value });
                      }}
                      size="md"
                      borderRadius="8px"
                    >
                      <option value="Hardware">Hardware</option>
                      <option value="Appliance">Appliance</option>
                      <option value="Equipment">Equipment</option>
                      <option value="Accessory">Accessory</option>
                      {newProduct?.productType === "Service" && (
                        <option value="Service">Service</option>
                      )}
                    </Select>
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Usage Type
                    </FormLabel>
                    <Select
                      value={newProduct?.usageType || "Residential"}
                      onChange={(e) => {
                        markDirty();
                        setNewProduct({ ...newProduct, usageType: e.target.value });
                      }}
                      size="md"
                      borderRadius="8px"
                    >
                      <option value="Residential">Residential</option>
                      <option value="Commercial">Commercial</option>
                      <option value="Industrial">Industrial</option>
                    </Select>
                  </FormControl>
                </SimpleGrid>

                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                    Product Description
                  </FormLabel>
                  <Textarea
                    placeholder="Provide a comprehensive product overview, key benefits, and specifications..."
                    value={newProduct?.description || ""}
                    onChange={(e) => {
                      markDirty();
                      setNewProduct({ ...newProduct, description: e.target.value });
                    }}
                    rows={3}
                    borderRadius="8px"
                    fontSize="sm"
                  />
                </FormControl>
              </VStack>
            </FormSection>

            {/* 2. Pricing & Inspection */}
            <FormSection
              title="Pricing & Quotation Settings"
              description="Configure customer estimated price bounds and inspection requirements"
              icon={<FaDollarSign />}
            >
              <VStack spacing={4} align="stretch">
                <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Pricing Model
                    </FormLabel>
                    <Select
                      value={newProduct?.pricingModel || "fixed"}
                      onChange={(e) => {
                        markDirty();
                        setNewProduct({ ...newProduct, pricingModel: e.target.value });
                      }}
                      size="md"
                      borderRadius="8px"
                    >
                      <option value="fixed">Fixed Price</option>
                      <option value="quote">Quote on Inspection</option>
                      <option value="starting_from">Starting From</option>
                    </Select>
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Estimated Price From
                    </FormLabel>
                    <InputGroup size="md">
                      <InputLeftElement pointerEvents="none" color="gray.500" fontSize="sm">
                        ₹
                      </InputLeftElement>
                      <Input
                        type="number"
                        placeholder="0"
                        value={newProduct?.estimatedPriceFrom ?? 0}
                        onChange={(e) => {
                          markDirty();
                          setNewProduct({
                            ...newProduct,
                            estimatedPriceFrom: e.target.value === "" ? "" : Number(e.target.value),
                          });
                        }}
                        borderRadius="8px"
                      />
                    </InputGroup>
                  </FormControl>

                  <FormControl isRequired>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Estimated Price To
                    </FormLabel>
                    <InputGroup size="md">
                      <InputLeftElement pointerEvents="none" color="gray.500" fontSize="sm">
                        ₹
                      </InputLeftElement>
                      <Input
                        type="number"
                        placeholder="0"
                        value={newProduct?.estimatedPriceTo ?? 0}
                        onChange={(e) => {
                          markDirty();
                          setNewProduct({
                            ...newProduct,
                            estimatedPriceTo: e.target.value === "" ? "" : Number(e.target.value),
                          });
                        }}
                        borderRadius="8px"
                      />
                    </InputGroup>
                  </FormControl>
                </SimpleGrid>

                <SimpleGrid columns={{ base: 1, sm: 2, md: 3 }} spacing={4} pt={2}>
                  <FormControl display="flex" alignItems="center">
                    <FormLabel htmlFor="site-inspection" mb="0" fontSize="xs" fontWeight="600" color="gray.700">
                      Site Inspection Required?
                    </FormLabel>
                    <Switch
                      id="site-inspection"
                      isChecked={Boolean(newProduct?.siteInspectionRequired)}
                      onChange={(e) => {
                        markDirty();
                        setNewProduct({
                          ...newProduct,
                          siteInspectionRequired: e.target.checked,
                        });
                      }}
                      colorScheme="teal"
                      size="sm"
                    />
                  </FormControl>

                  <FormControl display="flex" alignItems="center">
                    <FormLabel htmlFor="amc-available" mb="0" fontSize="xs" fontWeight="600" color="gray.700">
                      AMC Available?
                    </FormLabel>
                    <Switch
                      id="amc-available"
                      isChecked={Boolean(newProduct?.amcAvailable)}
                      onChange={(e) => {
                        markDirty();
                        setNewProduct({ ...newProduct, amcAvailable: e.target.checked });
                      }}
                      colorScheme="teal"
                      size="sm"
                    />
                  </FormControl>

                  {newProduct?.amcAvailable && (
                    <FormControl>
                      <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                        AMC Price / Year
                      </FormLabel>
                      <InputGroup size="sm">
                        <InputLeftElement pointerEvents="none" color="gray.500" fontSize="xs">
                          ₹
                        </InputLeftElement>
                        <Input
                          type="number"
                          value={newProduct?.amcPricePerYear || 0}
                          onChange={(e) => {
                            markDirty();
                            setNewProduct({
                              ...newProduct,
                              amcPricePerYear: Number(e.target.value),
                            });
                          }}
                          borderRadius="8px"
                        />
                      </InputGroup>
                    </FormControl>
                  )}
                </SimpleGrid>
              </VStack>
            </FormSection>

            {/* 3. Scope of Work & Deliverables */}
            <FormSection
              title="Scope of Work & Deliverables"
              description="Specify what is covered or excluded in this product purchase"
              icon={<FaListUl />}
            >
              <VStack spacing={4} align="stretch">
                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Installation Duration
                    </FormLabel>
                    <Input
                      placeholder="e.g. 2-3 hours"
                      value={newProduct?.installationDuration || ""}
                      onChange={(e) => {
                        markDirty();
                        setNewProduct({ ...newProduct, installationDuration: e.target.value });
                      }}
                      size="sm"
                      borderRadius="8px"
                    />
                  </FormControl>

                  <FormControl>
                    <FormLabel fontSize="xs" fontWeight="600" color="gray.700">
                      Warranty Period
                    </FormLabel>
                    <Input
                      placeholder="e.g. 2 years comprehensive"
                      value={newProduct?.warrantyPeriod || ""}
                      onChange={(e) => {
                        markDirty();
                        setNewProduct({ ...newProduct, warrantyPeriod: e.target.value });
                      }}
                      size="sm"
                      borderRadius="8px"
                    />
                  </FormControl>
                </SimpleGrid>

                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600" color="teal.700">
                    What's Included
                  </FormLabel>
                  <TagInput
                    value={Array.isArray(newProduct?.whatIncluded) ? newProduct.whatIncluded : []}
                    onChange={(tags) => {
                      markDirty();
                      setNewProduct({ ...newProduct, whatIncluded: tags });
                    }}
                    placeholder="Type an included deliverable and press Enter..."
                    colorScheme="teal"
                    helperText="Chips represent individual included deliverables (e.g. Copper piping, Mounting brackets)."
                  />
                </FormControl>

                <FormControl>
                  <FormLabel fontSize="xs" fontWeight="600" color="red.600">
                    What's Not Included
                  </FormLabel>
                  <TagInput
                    value={Array.isArray(newProduct?.whatNotIncluded) ? newProduct.whatNotIncluded : []}
                    onChange={(tags) => {
                      markDirty();
                      setNewProduct({ ...newProduct, whatNotIncluded: tags });
                    }}
                    placeholder="Type an excluded item and press Enter..."
                    colorScheme="red"
                    helperText="Exclusions set customer expectations (e.g. Civil masonry work, Electrical board cabling)."
                  />
                </FormControl>
              </VStack>
            </FormSection>

            {/* 4. Product Images (MediaUploader with deferred deletion) */}
            <FormSection
              title="Product Photos & Gallery"
              description="Upload up to 5 photos. The first photo is automatically set as the cover image."
              icon={<FaImage />}
            >
              <MediaUploader
                existingImages={Array.isArray(newProduct?.images) ? newProduct.images : []}
                newFiles={imageFiles}
                onChange={handleMediaChange}
                maxImages={5}
              />
            </FormSection>

            {/* 5. FAQs */}
            <FormSection
              title="Frequently Asked Questions (FAQs)"
              description="Provide answers to common customer questions about this product"
              icon={<FaQuestionCircle />}
              action={
                <Button
                  size="xs"
                  leftIcon={<FaPlus />}
                  colorScheme="teal"
                  variant="outline"
                  onClick={() => {
                    markDirty();
                    const currentFaqs = Array.isArray(newProduct?.faqs) ? [...newProduct.faqs] : [];
                    setNewProduct({
                      ...newProduct,
                      faqs: [...currentFaqs, { question: "", answer: "" }],
                    });
                  }}
                >
                  Add FAQ
                </Button>
              }
            >
              {!newProduct?.faqs || newProduct.faqs.length === 0 ? (
                <Text fontSize="xs" color="gray.500" fontStyle="italic">
                  No FAQs added yet. Click "Add FAQ" above to add customer guidance.
                </Text>
              ) : (
                <VStack spacing={3} align="stretch">
                  {newProduct.faqs.map((faq, idx) => (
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
                            const updated = newProduct.faqs.filter((_, i) => i !== idx);
                            setNewProduct({ ...newProduct, faqs: updated });
                          }}
                        />
                      </Flex>
                      <VStack spacing={2} align="stretch">
                        <Input
                          placeholder="e.g. Is outdoor bracket included?"
                          value={faq.question || ""}
                          onChange={(e) => {
                            markDirty();
                            const updated = [...newProduct.faqs];
                            updated[idx] = { ...updated[idx], question: e.target.value };
                            setNewProduct({ ...newProduct, faqs: updated });
                          }}
                          size="sm"
                          bg="white"
                          borderRadius="6px"
                        />
                        <Textarea
                          placeholder="e.g. Yes, heavy-duty powder-coated bracket is included."
                          value={faq.answer || ""}
                          onChange={(e) => {
                            markDirty();
                            const updated = [...newProduct.faqs];
                            updated[idx] = { ...updated[idx], answer: e.target.value };
                            setNewProduct({ ...newProduct, faqs: updated });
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
        onSave={isCategoryMode ? handleCategorySave : handleProductSave}
        isLoading={isSubmitting}
        isDirty={isDirty}
        saveLabel={
          isCategoryMode
            ? currentView === "editCategory"
              ? "Update Product Category"
              : "Create Product Category"
            : selectedProduct
            ? "Update Product"
            : "Create Product"
        }
        cancelLabel="Cancel"
      />
    </Flex>
  );
}

CategoryProductEditor.propTypes = {
  currentView: PropTypes.string.isRequired,
  customColor: PropTypes.string,
  handleBack: PropTypes.func.isRequired,
  selectedProduct: PropTypes.object,
  newCategory: PropTypes.object,
  setNewCategory: PropTypes.func,
  handleCategoryImageUpload: PropTypes.func,
  handleRemoveCategoryImg: PropTypes.func,
  handleSubmitCategory: PropTypes.func,
  handleUpdateCategory: PropTypes.func,
  isSubmitting: PropTypes.bool,
  newProduct: PropTypes.object,
  setNewProduct: PropTypes.func,
  categories: PropTypes.array,
  selectedCategory: PropTypes.object,
  setSelectedCategory: PropTypes.func,
  statusOptions: PropTypes.array,
  imageFiles: PropTypes.array,
  setImageFiles: PropTypes.func,
  setDeletedImageIds: PropTypes.func,
  handleSubmitProduct: PropTypes.func,
};
