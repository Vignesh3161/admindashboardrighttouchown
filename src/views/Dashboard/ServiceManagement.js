
import React, { useState, useEffect, useCallback, useRef } from "react";
import AppModal from "components/common/AppModal";
import {
  KpiCard,
  PageHeader,
  SegmentedTabs,
  InlineStatusSwitch,
} from "components/common";
import CategoryServiceEditor from "./ServiceManagement/CategoryServiceEditor";
import GstSettingsModal from "components/Settings/GstSettingsModal";
import { getGstSetting } from "api/settings";
import { useNavigate, useLocation } from "react-router-dom";
import ReactApexChart from "react-apexcharts";
import {
  createCategories,
  createService,
  updateCategories,
  deleteCategory,
  updateService,
  deleteService,
  uploadServiceImages,
  uploadCategoryImage,
  deleteServiceImage,
  setServicePolygon,
  removeServicePolygon,
  toggleZoneRestriction,
} from "../utils/axiosInstance";
import { useAppDispatch, useAppSelector } from "store/hooks";
import store from "store/store";
import {
  fetchCategories,
  fetchServices,
  invalidateReference,
  selectCategoriesByType,
  selectServices,
} from "store/slices/referenceSlice";

import { safeJsonParse } from "utils/jsonUtils";
import {
  Flex,
  Grid,
  Stat,
  StatLabel,
  StatNumber,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
  useColorModeValue,
  Badge,
  Heading,
  Text,
  Icon,
  Button,
  IconButton,
  Box,
  Input,
  FormControl,
  FormLabel,
  Select,
  Image,
  Textarea,
  Spinner,
  Skeleton,
  Center,
  SimpleGrid,
  Checkbox,
  VStack,
  HStack,
  Stack,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Progress,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  Tooltip,
} from "@chakra-ui/react";



import Card from "components/Card/Card.js";
import CardBody from "components/Card/CardBody.js";
import CardHeader from "components/Card/CardHeader.js";
import IconBox from "components/common/IconBox";
import { MobileCard, MobileCardActions } from "components/common/MobileCard";
import DataTable from "components/common/DataTable";
import RefreshButton from "components/common/RefreshButton";
import StatusBadge from "components/common/StatusBadge";
import { TableSkeleton } from "components/common";
import ConfirmActionModal from "components/common/ConfirmActionModal";
import ErrorState from "components/feedback/ErrorState";
import { useAppToast } from "components/feedback";
import {
  getSkeuomorphicCardStyle,
  getSkeuomorphicIconBoxStyle,
  skeuomorphicIconFilter,
} from "components/common/skeuomorphicStyles";

import {
  FaUsers,
  FaArrowLeft,
  FaMapMarkedAlt,
  FaEdit,
  FaPlusCircle,
  FaTrash,
  FaSearch,
  FaCheckCircle,
  FaExclamationTriangle,
  FaChartLine,
  FaPlus,
  FaTimes,
  FaTools,
  FaTag,
  FaStar,
  FaAward,
  FaMoneyBillWave,
  FaFilter,
  FaRedo,
  FaTrophy,
  FaEllipsisV,
} from "react-icons/fa";
import { MdCategory, MdInventory, MdWarning, MdAttachMoney } from "react-icons/md";



export default function ServiceManagement() {
  const textColor = useColorModeValue("gray.700", "white");
  const toast = useAppToast();
  const navigate = useNavigate();

  // Custom color theme
  const customColor = "#008080";
  const customHoverColor = "#008080";

  // All state hooks - MUST BE IN SAME ORDER EVERY RENDER
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  const [currentUser, setCurrentUser] = useState(null);
  const dispatch = useAppDispatch();
  // Shared reference collections (CRUD page: always force-fresh on load;
  // cross-page cache invalidated after mutations below).
  const categories = useAppSelector(selectCategoriesByType("service"));
  const services = useAppSelector(selectServices);


  const [currentView, setCurrentView] = useState("categories");
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedService, setSelectedService] = useState(null);
  const [imageFiles, setImageFiles] = useState([]);
  const [deletedImages, setDeletedImages] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPolygonModalOpen, setIsPolygonModalOpen] = useState(false);
  const [isLoadingCategories, setIsLoadingCategories] = useState(false);
  const [isLoadingServices, setIsLoadingServices] = useState(false);


  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [deleteType, setDeleteType] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [polygonInput, setPolygonInput] = useState("");
  const [polygonSubmitting, setPolygonSubmitting] = useState(false);
  const [isRemovePolygonConfirmOpen, setIsRemovePolygonConfirmOpen] = useState(false);
  const [removePolygonError, setRemovePolygonError] = useState(null);
  const location = useLocation();
  const [searchTerm, setSearchTerm] = useState(() => {
    const q = new URLSearchParams(location.search).get("search");
    return q ? decodeURIComponent(q) : "";
  });
  const [categorySearch, setCategorySearch] = useState("");
  const [serviceSearch, setServiceSearch] = useState(() => {
    const q = new URLSearchParams(location.search).get("search");
    return q ? decodeURIComponent(q) : "";
  });

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("search");
    if (q !== null && q !== undefined) {
      const decoded = decodeURIComponent(q);
      setSearchTerm(decoded);
      setServiceSearch(decoded);
      setCurrentPage(1);
    }
  }, [location.search]);
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(5);
  const [whatIncludedInput, setWhatIncludedInput] = useState("");
  const [whatNotIncludedInput, setWhatNotIncludedInput] = useState("");
  const [serviceHighlightsInput, setServiceHighlightsInput] = useState("");
  // New input states for array fields
  const [faqInput, setFaqInput] = useState("");
  const [brandsInput, setBrandsInput] = useState("");
  const [rectifyInput, setRectifyInput] = useState("");
  const [faultInput, setFaultInput] = useState("");
  const [toolsInput, setToolsInput] = useState("");
  const [checklistInput, setChecklistInput] = useState("");

  // Service Analysis Filters State
  const [analysisCategoryFilter, setAnalysisCategoryFilter] = useState("");
  const [analysisTypeFilter, setAnalysisTypeFilter] = useState("");
  const [analysisStatusFilter, setAnalysisStatusFilter] = useState("");
  const [analysisPricingFilter, setAnalysisPricingFilter] = useState("");
  const [analysisSearchTerm, setAnalysisSearchTerm] = useState("");

  const resetAnalysisFilters = () => {
    setAnalysisCategoryFilter("");
    setAnalysisTypeFilter("");
    setAnalysisStatusFilter("");
    setAnalysisPricingFilter("");
    setAnalysisSearchTerm("");
  };

  // Category form
  const initialCategory = {
    category: "",
    description: "",
    image: "",
    isActive: true,
    categoryType: "service"
  };

  // Service form
  const initialService = {
    serviceName: "",
    description: "",
    categoryId: "",
    serviceType: "",
    pricingType: "fixed",
    serviceCost: 0,
    minimumVisitCharge: 0,
    serviceDiscountPercentage: 0,
    commissionPercentage: 12,
    technicianAmount: 0,
    whatIncluded: [],
    whatNotIncluded: [],
    serviceImages: [],
    serviceHighlights: [],
    serviceWarranty: "",
    requiresSpareParts: false,
    zoneRestricted: false,
    duration: "60 mins",
    durationMinutes: 60,
    siteVisitRequired: true,
    isActive: true,
    isPopular: false,
    isRecommended: false,
    frequentlyAskedQuestions: [],
    supportedBrands: [],
    rectifyMethod: [],
    faultReasons: [],
    toolsEquipments: [],
    serviceChecklist: [],
  };

  const [newCategory, setNewCategory] = useState(initialCategory);
  const [newService, setNewService] = useState(initialService);
  const [gstPercentage, setGstPercentage] = useState(0);
  const [gstModel, setGstModel] = useState("inclusive_v3");
  const [commissionGstPercentage, setCommissionGstPercentage] = useState(18);
  const [tcsPercentage, setTcsPercentage] = useState(1);
  const [tcsEnabled, setTcsEnabled] = useState(true);
  const [isGstModalOpen, setIsGstModalOpen] = useState(false);

  const applyGstConfig = useCallback((result = {}) => {
    const rate = Number(result?.gstPercentage ?? 0);
    if (Number.isFinite(rate)) setGstPercentage(rate);
    setGstModel(result?.gstModel || "inclusive_v3");

    const commissionGst = Number(result?.commissionGstPercentage ?? 18);
    setCommissionGstPercentage(Number.isFinite(commissionGst) ? commissionGst : 18);

    const tcs = Number(result?.tcsPercentage ?? 1);
    setTcsPercentage(Number.isFinite(tcs) ? tcs : 1);
    setTcsEnabled(result?.tcsEnabled !== false);
  }, []);

  useEffect(() => {
    let active = true;
    getGstSetting()
      .then(({ data, error }) => {
        if (!active || error) return;
        applyGstConfig(data?.result);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [applyGstConfig]);


  const serviceTypeOptions = ["Installation", "Maintenance", "Repair", "Inspection"];
  const pricingTypeOptions = ["fixed", "after_inspection"];

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;

  const filteredCategories = categories.filter((cat) => {
    const categoryName = (cat.category || cat.name || "").toLowerCase();
    const categoryDesc = (cat.description || "").toLowerCase();
    const searchLow = categorySearch.toLowerCase();
    return categoryName.includes(searchLow) || categoryDesc.includes(searchLow);
  });

  const filteredServices = services.filter(
    (service) =>
      service.serviceName?.toLowerCase().includes(serviceSearch.toLowerCase()) &&
      (serviceCategoryFilter ?
        (service.categoryId?._id === serviceCategoryFilter || service.categoryId === serviceCategoryFilter)
        : true)
  );

  const currentCategories = filteredCategories.slice(indexOfFirstItem, indexOfLastItem);
  const currentServices = filteredServices.slice(indexOfFirstItem, indexOfLastItem);

  const totalCategoryPages = Math.ceil(filteredCategories.length / itemsPerPage);
  const totalServicePages = Math.ceil(filteredServices.length / itemsPerPage);

  // All useCallback hooks must be defined here, before any useEffect
  const calculateServiceStatistics = useCallback(() => {
    const activeServices = services.filter(service => service.isActive).length;
    const popularServices = services.filter(service => service.isPopular).length;
    const recommendedServices = services.filter(service => service.isRecommended).length;
    const totalRevenue = services.reduce((sum, service) => sum + (service.serviceCost || 0), 0);

    return {
      activeServices,
      popularServices,
      recommendedServices,
      totalRevenue
    };
  }, [services]);

  const stats = calculateServiceStatistics();

  const getRevenueByTypeData = useCallback(() => {
    const revenueMap = services.reduce((acc, b) => {
      const type = b.serviceType || "Misc";
      acc[type] = (acc[type] || 0) + (b.serviceCost || 0);
      return acc;
    }, {});

    return {
      labels: Object.keys(revenueMap),
      series: [{
        name: 'Total Revenue',
        data: Object.values(revenueMap)
      }]
    };
  }, [services]);

  const chartData = getRevenueByTypeData();

  // Filtered Services for Service Analysis View
  const filteredAnalysisServices = services.filter((service) => {
    if (analysisCategoryFilter) {
      const catId = service.categoryId?._id || service.categoryId;
      if (catId !== analysisCategoryFilter) return false;
    }
    if (analysisTypeFilter && service.serviceType !== analysisTypeFilter) {
      return false;
    }
    if (analysisStatusFilter === "active" && !service.isActive) return false;
    if (analysisStatusFilter === "inactive" && service.isActive) return false;
    if (analysisPricingFilter && service.pricingType !== analysisPricingFilter) return false;
    if (analysisSearchTerm) {
      const query = analysisSearchTerm.toLowerCase();
      const matchesName = service.serviceName?.toLowerCase().includes(query);
      const matchesCat = (service.categoryId?.category || categories.find(c => c._id === service.categoryId)?.category || "").toLowerCase().includes(query);
      if (!matchesName && !matchesCat) return false;
    }
    return true;
  });

  const analysisStats = {
    totalCount: filteredAnalysisServices.length,
    activeServices: filteredAnalysisServices.filter((s) => s.isActive).length,
    popularServices: filteredAnalysisServices.filter((s) => s.isPopular).length,
    recommendedServices: filteredAnalysisServices.filter((s) => s.isRecommended).length,
    totalRevenue: filteredAnalysisServices.reduce((sum, s) => sum + (s.serviceCost || 0), 0),
    avgCost: filteredAnalysisServices.length > 0 
      ? Math.round(filteredAnalysisServices.reduce((sum, s) => sum + (s.serviceCost || 0), 0) / filteredAnalysisServices.length) 
      : 0,
    highestCost: filteredAnalysisServices.length > 0 
      ? Math.max(...filteredAnalysisServices.map(s => s.serviceCost || 0)) 
      : 0,
    activeFiltersCount: [analysisCategoryFilter, analysisTypeFilter, analysisStatusFilter, analysisPricingFilter, analysisSearchTerm].filter(Boolean).length
  };

  const uniqueServiceTypes = Array.from(
    new Set(services.map((s) => s.serviceType).filter(Boolean))
  );




  // Event handlers (regular functions, not hooks)
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);

    if (currentView === "categories") {
      setCategorySearch(value);
    } else if (currentView === "services") {
      setServiceSearch(value);
    }

    setCurrentPage(1);
  };

  const handleClearSearch = () => {
    setSearchTerm("");
    setCategorySearch("");
    setServiceSearch("");
    setCurrentPage(1);
  };

  const handleServiceImageUpload = async (event) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    try {
      setIsSubmitting(true);

      if (selectedService) {
        const result = await uploadServiceImages(selectedService._id, files);

        const updatedService = result.service || result.data || result.result || result;
        const updatedImages = Array.isArray(result) ? result : (
          updatedService?.serviceImages ||
          result.serviceImages ||
          (result.data && Array.isArray(result.data) ? result.data : null)
        );

        if (updatedImages && Array.isArray(updatedImages)) {
          setNewService(prev => ({
            ...prev,
            serviceImages: updatedImages
          }));
        }
      } else {
        const newImages = Array.from(files).map(file => ({
          file: file,
          preview: URL.createObjectURL(file),
          isNew: true
        }));

        setNewService(prev => ({
          ...prev,
          serviceImages: [...(prev.serviceImages || []), ...newImages]
        }));
      }

      toast({
        title: "Images Uploaded",
        description: "Service images uploaded successfully",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      toast.error(error, { title: "Upload Error", description: "Failed to upload images", duration: 3000, isClosable: true });
    } finally {
      setIsSubmitting(false);
      event.target.value = "";
    }
  };

  const handleRemoveServiceImage = async (index) => {
    const imageToDelete = newService.serviceImages[index];

    try {
      // If it's an existing image in edit mode, delete from DB
      if (selectedService && imageToDelete && !imageToDelete.isNew) {
        setIsSubmitting(true);
        // Use public_id, _id, url, or the image object itself depending on structure
        const publicId = imageToDelete.public_id ||
          imageToDelete._id ||
          imageToDelete.url ||
          (typeof imageToDelete === 'string' ? imageToDelete : null);

        if (publicId) {
          await deleteServiceImage(selectedService._id, publicId);

          toast({
            title: "Success",
            description: "Service image successfully deleted",
            status: "success",
            duration: 3000,
            isClosable: true,
            position: "top-right",
          });
        }
      } else {
        // Just for UI removal of newly added images
        toast({
          title: "Removed",
          description: "Image removed from selection",
          status: "info",
          duration: 2000,
          isClosable: true,
          position: "top-right",
        });
      }

      setNewService(prev => ({
        ...prev,
        serviceImages: prev.serviceImages.filter((_, i) => i !== index)
      }));
    } catch (error) {
      toast.error(error, { title: "Error", description: "Failed to delete image", duration: 3000, isClosable: true, position: "top-right" });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCategoryImageUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    try {
      setIsSubmitting(true);
      const previewUrl = URL.createObjectURL(file);

      setNewCategory(prev => ({
        ...prev,
        image: previewUrl,
        imageFile: file
      }));

      toast({
        title: "Image Uploaded",
        description: "Category image uploaded successfully",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
    } catch (error) {
      toast.error(error, { title: "Upload Error", description: "Failed to upload image", duration: 3000, isClosable: true });
    } finally {
      setIsSubmitting(false);
      event.target.value = "";
    }
  };

  const handleRemoveCategoryImg = () => {
    setNewCategory((prev) => ({
      ...prev,
      image: "",
      url: "",
      imageFile: null,
    }));
  };

  const handleAddWhatIncluded = () => {
    if (whatIncludedInput.trim()) {
      setNewService(prev => ({
        ...prev,
        whatIncluded: [...prev.whatIncluded, whatIncludedInput.trim()]
      }));
      setWhatIncludedInput("");
    }
  };

  const handleRemoveWhatIncluded = (index) => {
    setNewService(prev => ({
      ...prev,
      whatIncluded: prev.whatIncluded.filter((_, i) => i !== index)
    }));
  };

  const handleAddWhatNotIncluded = () => {
    if (whatNotIncludedInput.trim()) {
      setNewService(prev => ({
        ...prev,
        whatNotIncluded: [...prev.whatNotIncluded, whatNotIncludedInput.trim()]
      }));
      setWhatNotIncludedInput("");
    }
  };

  const handleRemoveWhatNotIncluded = (index) => {
    setNewService(prev => ({
      ...prev,
      whatNotIncluded: prev.whatNotIncluded.filter((_, i) => i !== index)
    }));
  };

  const handleAddServiceHighlights = () => {
    if (serviceHighlightsInput.trim()) {
      setNewService(prev => ({
        ...prev,
        serviceHighlights: [...prev.serviceHighlights, serviceHighlightsInput.trim()]
      }));
      setServiceHighlightsInput("");
    }
  };

  const handleRemoveServiceHighlights = (index) => {
    setNewService(prev => ({
      ...prev,
      serviceHighlights: prev.serviceHighlights.filter((_, i) => i !== index)
    }));
  };

  // --- Handlers for New Array Fields ---

  const handleAddArrayItem = (field, inputState, setInputState) => {
    if (inputState.trim()) {
      setNewService(prev => ({
        ...prev,
        [field]: [...(prev[field] || []), inputState.trim()]
      }));
      setInputState("");
    }
  };

  const handleRemoveArrayItem = (field, index) => {
    setNewService(prev => ({
      ...prev,
      [field]: (prev[field] || []).filter((_, i) => i !== index)
    }));
  };
  // Shared-cache invalidation after successful mutations: this page
  // force-refreshes itself via fetchData, but Dashboard/Commission/CityZones
  // reuse the cached service collections until invalidated here.
  const invalidateSharedKeys = useCallback(() => {
    dispatch(invalidateReference({ keys: ["categories:service", "services"] }));
  }, [dispatch]);

  // CRUD page: force fresh reads (identical to legacy behavior); other pages
  // reuse the cache until mutations invalidate it (see mutation handlers).
  const fetchData = useCallback(async (isRefresh = false) => {
    try {
      setLoadError(null);
      if (!isRefresh) {
        setIsLoadingData(true);
      }
      setIsLoadingCategories(true);
      setIsLoadingServices(true);

      await Promise.all([
        dispatch(fetchCategories({ categoryType: "service", force: true })).unwrap(),
        dispatch(fetchServices({ force: true })).unwrap(),
      ]);
      invalidateSharedKeys();
    } catch (err) {
      console.error("Fetch error:", err);
      setLoadError(err);
      if (!isRefresh) {
        toast.error(err, { title: "Fetch Error", description: "Failed to load dashboard data.", duration: 3000, isClosable: true });
      }
      throw err;
    } finally {
      if (isMountedRef.current) {
        setIsLoadingData(false);
        setIsLoadingCategories(false);
        setIsLoadingServices(false);
      }
    }
  }, [dispatch, invalidateSharedKeys, toast]);

  const handleRefreshAllData = useCallback(async () => {
    setIsRefreshing(true);
    setLoadError(null);
    try {
      await fetchData(true);
      toast({
        title: "Service Catalog Refreshed",
        description: "Services and categories have been updated with latest backend data.",
        status: "success",
        duration: 2500,
        isClosable: true,
      });
    } catch (err) {
      console.error("Refresh all data error:", err);
      toast.error(err, {
        title: "Refresh Failed",
        description: err?.message || "Failed to refresh service data from backend.",
        duration: 3500,
        isClosable: true,
      });
    } finally {
      if (isMountedRef.current) {
        setIsRefreshing(false);
      }
    }
  }, [fetchData, toast]);

  // All useEffect hooks must come after all useCallback hooks
  useEffect(() => {
    const storedUser = safeJsonParse(localStorage.getItem("user"));
    const role = storedUser?.role?.toLowerCase();
    if (!storedUser || (role !== "owner" && role !== "admin" && role !== "super admin")) {
      toast({
        title: "Access Denied",
        description: "Only admin, super admin, or owner can access this page.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
      navigate("/auth/signin");
      return;
    }
    setCurrentUser(storedUser);
  }, [navigate, toast]);

  useEffect(() => {
    if (currentUser) {
      fetchData().catch(() => {});
    }
  }, [currentUser, fetchData]);

  useEffect(() => {
    setCurrentPage(1);
    setSearchTerm("");
    setCategorySearch("");
    setServiceSearch("");
  }, [currentView]);

  if (!currentUser) return null;

  // More regular functions (not hooks)
  const handleBack = () => {
    setFormError(null);
    const savedTab = sessionStorage.getItem("admin_service_management_active_tab");
    setCurrentView(savedTab && ["categories", "services", "serviceAnalysis"].includes(savedTab) ? savedTab : "categories");
    setSelectedCategory(null);
    setSelectedService(null);
    setImageFiles([]);
    setDeletedImages([]);
    setNewCategory(initialCategory);
    setNewService(initialService);
    setWhatIncludedInput("");
    setWhatNotIncludedInput("");
    setServiceHighlightsInput("");
    setFaqInput("");
    setBrandsInput("");
    setRectifyInput("");
    setFaultInput("");
    setToolsInput("");
    setChecklistInput("");
  };

  const handleResetCategory = () => setNewCategory(initialCategory);
  const handleResetService = () => {
    setNewService(initialService);
    setWhatIncludedInput("");
    setWhatNotIncludedInput("");
    setServiceHighlightsInput("");
    setFaqInput("");
    setBrandsInput("");
    setRectifyInput("");
    setFaultInput("");
    setToolsInput("");
    setChecklistInput("");
  };

  const handleSubmitCategory = async () => {
    setFormError(null);
    if (!newCategory.category.trim()) {
      const valErr = new Error("Category name is required.");
      valErr.fieldErrors = { category: "Category name is required" };
      setFormError(valErr);
      return toast({
        title: "Validation Error",
        description: "Category name is required.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }

    try {
      setIsSubmitting(true);

      const categoryData = {
        category: newCategory.category.trim(),
        description: newCategory.description?.trim() || "",
        isActive: newCategory.isActive !== false,
        categoryType: "service"
      };

      const data = await createCategories(categoryData);

      const createdCategory = data.category || data.data || data.result || data;

      if (newCategory.imageFile && createdCategory?._id) {
        try {
          await uploadCategoryImage(createdCategory._id, newCategory.imageFile);
        } catch (imgError) {
          console.error("Category image upload failed:", imgError);
          toast({
            title: "Image Upload Error",
            description: "Category was created but image upload failed.",
            status: "warning",
            duration: 5000,
            isClosable: true,
          });
        }
      }

      toast({
        title: "Category Created",
        description: `"${createdCategory.category || newCategory.category}" added successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      invalidateSharedKeys();
      await fetchData();
      handleBack();
    } catch (err) {
      setFormError(err);
      toast.error(err, { title: "Error Creating Category", description: "Failed to create category", duration: 3000, isClosable: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateCategory = async () => {
    setFormError(null);
    if (!newCategory.category.trim()) {
      const valErr = new Error("Category name is required.");
      valErr.fieldErrors = { category: "Category name is required" };
      setFormError(valErr);
      return toast({
        title: "Validation Error",
        description: "Category name is required.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }

    try {
      setIsSubmitting(true);

      const categoryData = {
        category: newCategory.category.trim(),
        description: newCategory.description?.trim() || "",
        isActive: newCategory.isActive !== false,
        categoryType: "service"
      };

      await updateCategories(selectedCategory._id, categoryData);

      if (newCategory.imageFile) {
        try {
          await uploadCategoryImage(selectedCategory._id, newCategory.imageFile);
        } catch (imgError) {
          console.error("Category image upload failed:", imgError);
        }
      }

      toast({
        title: "Category Updated",
        description: `"${newCategory.category}" updated successfully.`,
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      invalidateSharedKeys();
      await fetchData();
      handleBack();
    } catch (error) {
      setFormError(error);
      toast.error(error, { title: "Error Updating Category", description: "Failed to update category", duration: 3000, isClosable: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteCategory = async (category) => {
    setItemToDelete(category);
    setDeleteType("category");
    setIsDeleteModalOpen(true);
  };

  const handleDeleteService = async (service) => {
    setItemToDelete(service);
    setDeleteType("service");
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;

    try {
      setIsDeleting(true);

      if (deleteType === "category") {
        const servicesInCategory = services.filter(
          s => s.categoryId?._id === itemToDelete._id || s.categoryId === itemToDelete._id
        );

        if (servicesInCategory.length > 0) {
          toast({
            title: "Cannot Delete Category",
            description: `This category has ${servicesInCategory.length} service(s). Please remove or reassign them first.`,
            status: "error",
            duration: 5000,
            isClosable: true,
          });
          return;
        }

        await deleteCategory(itemToDelete._id);
        toast({
          title: "Category Deleted",
          description: `"${itemToDelete.category}" has been deleted successfully.`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      } else if (deleteType === "service") {
        await deleteService(itemToDelete._id);
        toast({
          title: "Service Deleted",
          description: `"${itemToDelete.serviceName}" has been deleted successfully.`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      invalidateSharedKeys();
      await fetchData();
      closeDeleteModal();
    } catch (err) {
      toast.error(err, { title: `Error Deleting ${deleteType === "category" ? "Category" : "Service"}`, description: `Failed to delete ${deleteType}`, duration: 3000, isClosable: true });
    } finally {
      setIsDeleting(false);
    }
  };

  const closeDeleteModal = () => {
    setIsDeleteModalOpen(false);
    setItemToDelete(null);
    setDeleteType("");
    setIsDeleting(false);
  };

  const handleSubmitService = async () => {
    setFormError(null);
    if (!newService.serviceName?.trim()) {
      const valErr = new Error("Service name is required.");
      valErr.fieldErrors = { serviceName: "Service name is required" };
      setFormError(valErr);
      return toast({
        title: "Validation Error",
        description: "Service name is required.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }

    if (!newService.categoryId) {
      const valErr = new Error("Please select a category.");
      valErr.fieldErrors = { categoryId: "Please select a category" };
      setFormError(valErr);
      return toast({
        title: "Category Error",
        description: "Please select a category.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }

    if (!newService.serviceType) {
      const valErr = new Error("Please select a service type.");
      valErr.fieldErrors = { serviceType: "Please select a service type" };
      setFormError(valErr);
      return toast({
        title: "Validation Error",
        description: "Please select a service type.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }

    if (!newService.serviceCost || newService.serviceCost <= 0) {
      const valErr = new Error("Service cost must be greater than 0.");
      valErr.fieldErrors = { serviceCost: "Service cost must be greater than 0" };
      setFormError(valErr);
      return toast({
        title: "Validation Error",
        description: "Service cost must be greater than 0.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }

    try {
      setIsSubmitting(true);

      const serviceData = {
        serviceName: newService.serviceName.trim(),
        description: newService.description?.trim() || "",
        categoryId: newService.categoryId,
        serviceType: newService.serviceType,
        pricingType: newService.pricingType || "fixed",
        serviceCost: Number(newService.serviceCost),
        minimumVisitCharge: Number(newService.minimumVisitCharge || 0),
        serviceDiscountPercentage: Math.min(
          100,
          Math.max(0, Number(newService.serviceDiscountPercentage ?? 0) || 0)
        ),
        ...(selectedService &&
        newService._commissionAbsentOnLoad &&
        (newService.commissionPercentage === undefined ||
          newService.commissionPercentage === null ||
          newService.commissionPercentage === "")
          ? {}
          : { commissionPercentage: Number(newService.commissionPercentage ?? 0) }),
        whatIncluded: newService.whatIncluded || [],
        whatNotIncluded: newService.whatNotIncluded || [],
        serviceImages: newService.serviceImages?.map(img => {
          if (typeof img === 'string') return img;
          return img.url; // Never send blob/preview URLs for initial creation/update data
        }).filter(img => typeof img === 'string' && img.length > 0 && !img.startsWith('blob:')) || [],
        serviceHighlights: newService.serviceHighlights || [],
        serviceWarranty: newService.serviceWarranty?.trim() || "",
        requiresSpareParts: newService.requiresSpareParts || false,
        zoneRestricted: newService.zoneRestricted || false,
        duration: newService.duration?.trim() || (newService.durationMinutes ? `${newService.durationMinutes} mins` : "60 mins"),
        durationMinutes: parseInt(newService.durationMinutes, 10) || 60,
        siteVisitRequired: newService.siteVisitRequired !== false,
        isActive: newService.isActive !== false,
        isPopular: newService.isPopular || false,
        isRecommended: newService.isRecommended || false,
        // New fields
        frequentlyAskedQuestions: newService.frequentlyAskedQuestions || [],
        supportedBrands: newService.supportedBrands || [],
        rectifyMethod: newService.rectifyMethod || [],
        faultReasons: newService.faultReasons || [],
        toolsEquipments: newService.toolsEquipments || [],
        serviceChecklist: newService.serviceChecklist || [],
        technicianAmount: Number(newService.technicianAmount || 0), // Assuming this is calculated or manually entered
      };

      console.log("Submitting service data:", serviceData);

      let response;
      if (selectedService) {
        // Safe deferred deletion: only executed upon explicit form Save
        if (deletedImages && deletedImages.length > 0) {
          try {
            await Promise.all(
              deletedImages.map((publicId) =>
                deleteServiceImage(selectedService._id, publicId)
              )
            );
          } catch (deleteErr) {
            console.error("Failed to delete some service images:", deleteErr);
            toast({
              title: "Warning",
              description: "Service updated, but some removed images could not be deleted from server.",
              status: "warning",
              duration: 4000,
              isClosable: true,
            });
          }
          setDeletedImages([]);
        }

        response = await updateService(selectedService._id, serviceData);

        // Upload queued new files
        if (imageFiles && imageFiles.length > 0) {
          try {
            await uploadServiceImages(selectedService._id, imageFiles);
            setImageFiles([]);
          } catch (imgError) {
            console.error("Image upload failed during update:", imgError);
          }
        } else {
          const newImageFiles = newService.serviceImages
            ?.filter(img => img.isNew && img.file)
            ?.map(img => img.file) || [];

          if (newImageFiles.length > 0) {
            try {
              await uploadServiceImages(selectedService._id, newImageFiles);
            } catch (imgError) {
              console.error("Image upload failed during update:", imgError);
            }
          }
        }

        toast({
          title: "Service Updated",
          description: `"${serviceData.serviceName}" updated successfully.`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });

        if (!!newService.zoneRestricted !== !!selectedService.zoneRestricted) {
          try {
            await toggleZoneRestriction(selectedService._id, !!newService.zoneRestricted);
          } catch (zoneErr) {
            console.error("Zone restriction toggle failed:", zoneErr);
            toast({
              title: "Zone Restriction Warning",
              description: "Service saved, but the zone-restriction setting failed to sync.",
              status: "warning",
              duration: 5000,
              isClosable: true,
            });
          }
        }
      } else {
        response = await createService(serviceData);

        // Robust ID detection from various response structures
        const createdService = response.service || response.data || response.result || response;
        const serviceId = createdService?._id || createdService?.id || response._id;

        console.log("Created service response:", response);
        console.log("Detected service ID:", serviceId);

        if (imageFiles && imageFiles.length > 0 && serviceId) {
          try {
            await uploadServiceImages(serviceId, imageFiles);
            setImageFiles([]);
          } catch (imgError) {
            console.error("Image upload failed for new service:", imgError);
            toast({
              title: "Image Upload Warning",
              description: "Service created, but there was an error uploading images.",
              status: "warning",
              duration: 5000,
              isClosable: true,
            });
          }
        } else if (newService.serviceImages && newService.serviceImages.length > 0 && serviceId) {
          const newImageFiles = newService.serviceImages
            .filter(img => img.file)
            .map(img => img.file);

          if (newImageFiles.length > 0) {
            try {
              console.log(`Uploading ${newImageFiles.length} images for service ${serviceId}`);
              await uploadServiceImages(serviceId, newImageFiles);
            } catch (imgError) {
              console.error("Image upload failed for new service:", imgError);
              toast({
                title: "Image Upload Warning",
                description: "Service created, but there was an error uploading images.",
                status: "warning",
                duration: 5000,
                isClosable: true,
              });
            }
          }
        }

        toast({
          title: "Service Created",
          description: `"${serviceData.serviceName}" added successfully.`,
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      }

      invalidateSharedKeys();
      await fetchData();
      handleBack();
    } catch (err) {
      console.error("Service submission error:", err);
      setFormError(err);
      const errorTitle = selectedService ? "Error Updating Service" : "Error Creating Service";
      toast.error(err, {
        title: errorTitle,
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditService = (service) => {
    setSelectedService(service);
    setImageFiles([]);
    setDeletedImages([]);
    setPolygonInput(service.polygon ? JSON.stringify(service.polygon, null, 2) : "");
    setNewService({
      serviceName: service.serviceName || "",
      description: service.description || "",
      categoryId: service.categoryId?._id || service.categoryId || "",
      serviceType: service.serviceType || "",
      pricingType: service.pricingType || "fixed",
      serviceCost: service.serviceCost || 0,
      minimumVisitCharge: service.minimumVisitCharge || 0,
      serviceDiscountPercentage: service.serviceDiscountPercentage ?? 0,
      commissionPercentage:
        service.commissionPercentage !== undefined && service.commissionPercentage !== null
          ? Number(service.commissionPercentage)
          : undefined,
      _commissionAbsentOnLoad:
        service.commissionPercentage === undefined || service.commissionPercentage === null,
      whatIncluded: service.whatIncluded || [],
      whatNotIncluded: service.whatNotIncluded || [],
      serviceImages: service.serviceImages || [],
      serviceHighlights: service.serviceHighlights || [],
      serviceWarranty: service.serviceWarranty || "",
      requiresSpareParts: service.requiresSpareParts || false,
      zoneRestricted: service.zoneRestricted || false,
      duration: service.duration || (service.durationMinutes ? `${service.durationMinutes} mins` : "60 mins"),
      durationMinutes: service.durationMinutes || 60,
      siteVisitRequired: service.siteVisitRequired !== false,
      isActive: service.isActive !== false,
      isPopular: service.isPopular || false,
      isRecommended: service.isRecommended || false,
      // New fields population
      technicianAmount: service.technicianAmount || 0,
      frequentlyAskedQuestions: service.frequentlyAskedQuestions || [],
      supportedBrands: service.supportedBrands || [],
      rectifyMethod: service.rectifyMethod || [],
      faultReasons: service.faultReasons || [],
      toolsEquipments: service.toolsEquipments || [],
      serviceChecklist: service.serviceChecklist || [],
    });
    setCurrentView("addService");
  };

  const handleSetServicePolygon = async () => {
    if (!selectedService) return;
    if (!polygonInput.trim()) {
      return toast({
        title: "Validation Error",
        description: "Paste polygon GeoJSON before setting.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
    let polygon = null;
    try {
      const parsed = JSON.parse(polygonInput);
      if (parsed && typeof parsed === "object" && parsed.type && Array.isArray(parsed.coordinates)) {
        polygon = { type: parsed.type, coordinates: parsed.coordinates };
      } else if (Array.isArray(parsed)) {
        polygon = { type: "Polygon", coordinates: parsed };
      } else {
        return toast({
          title: "Validation Error",
          description: "Invalid polygon. Paste a GeoJSON object {type, coordinates} or a coordinate array.",
          status: "error",
          duration: 3000,
          isClosable: true,
        });
      }
    } catch {
      return toast({
        title: "Validation Error",
        description: "Invalid JSON in polygon field.",
        status: "error",
        duration: 3000,
        isClosable: true,
      });
    }
    setPolygonSubmitting(true);
    try {
      await setServicePolygon(selectedService._id, polygon);
      toast({
        title: "Polygon Set",
          description: "Service coverage polygon saved. Customers can only book inside this area.",
          status: "success",
          duration: 3000,
          isClosable: true,
        });
      invalidateSharedKeys();
      await fetchData();
      const svc = selectServices(store.getState()).find((s) => s._id === selectedService._id);
      if (svc) setSelectedService(svc);
    } catch (err) {
      toast.error(err, { title: "Polygon Error", description: "Failed to set polygon.", duration: 3000, isClosable: true });
    } finally {
      setPolygonSubmitting(false);
    }
  };

  const handleRemoveServicePolygon = () => {
    if (!selectedService) return;
    setRemovePolygonError(null);
    setIsRemovePolygonConfirmOpen(true);
  };

  const handleConfirmRemoveServicePolygon = async () => {
    if (!selectedService) return false;
    setPolygonSubmitting(true);
    setRemovePolygonError(null);
    try {
      await removeServicePolygon(selectedService._id);
      toast({
        title: "Polygon Removed",
        description: "Service coverage polygon removed. Service is now unrestricted.",
        status: "success",
        duration: 3000,
        isClosable: true,
      });
      setPolygonInput("");
      setIsRemovePolygonConfirmOpen(false);
      invalidateSharedKeys();
      await fetchData();
      const svc = selectServices(store.getState()).find((s) => s._id === selectedService._id);
      if (svc) setSelectedService(svc);
      return true;
    } catch (err) {
      setRemovePolygonError(err);
      toast.error(err, { title: "Polygon Error", description: "Failed to remove polygon.", duration: 3000, isClosable: true });
      throw err;
    } finally {
      setPolygonSubmitting(false);
    }
  };

  const handleEditCategory = (category) => {
    setSelectedCategory(category);
    setNewCategory({
      category: category.category,
      description: category.description || "",
      image: category.image || "",
      isActive: category.isActive !== false,
      categoryType: "service"
    });
    setCurrentView("editCategory");
  };

  // Loading component for tables
  const TableLoader = ({ columns = 6 }) => (
    <Tr>
      <Td colSpan={columns} p={4}>
        <TableSkeleton rows={4} columns={columns} />
      </Td>
    </Tr>
  );

  // Calculate statistics already handled at top

  // Mobile Card Component for Category
  const CategoryMobileCard = ({ cat, idx }) => (
    <MobileCard>
      <Flex justify="space-between" align="center" mb={2}>
        <HStack spacing={2}>
          <Text fontWeight="bold" color={customColor} fontSize="sm" noOfLines={1}>
            #{indexOfFirstItem + idx + 1} {cat.category || cat.name}
          </Text>
        </HStack>
        <StatusBadge
          colorScheme={cat.isActive !== false ? "green" : "red"}
          label={cat.isActive !== false ? "Active" : "Inactive"}
          variant="subtle"
        />
      </Flex>
      <Text fontSize="2xs" color="gray.600" noOfLines={2} mb={3}>
        {cat.description || "No description provided."}
      </Text>
      <MobileCardActions
        actions={[
          { label: "Edit", icon: <FaEdit />, colorScheme: "teal", onClick: () => handleEditCategory(cat) },
          { label: "Delete", icon: <FaTrash />, colorScheme: "red", onClick: () => handleDeleteCategory(cat) },
        ]}
      />
    </MobileCard>
  );

  // Mobile Card Component for Service
  const ServiceMobileCard = ({ service, idx }) => (
    <MobileCard>
      <Flex justify="space-between" align="start" mb={2}>
        <VStack align="start" spacing={0}>
          <Text fontWeight="bold" color={customColor} fontSize="sm" noOfLines={1} maxW="180px">
            #{indexOfFirstItem + idx + 1} {service.serviceName}
          </Text>
          <Text fontSize="3xs" color="gray.500">
            {service.categoryId?.category || "N/A"}
          </Text>
        </VStack>
        <StatusBadge
          colorScheme={service.isActive !== false ? "green" : "red"}
          label={service.isActive !== false ? "Active" : "Inactive"}
          variant="subtle"
        />
      </Flex>

      <HStack spacing={2} mb={3} wrap="wrap">
        <Badge colorScheme="blue" variant="subtle" fontSize="3xs">{service.serviceType}</Badge>
        <Badge colorScheme="orange" variant="outline" fontSize="3xs">{service.pricingType}</Badge>
        <Text fontWeight="bold" fontSize="xs" ml="auto">₹{service.serviceCost}</Text>
      </HStack>

      <MobileCardActions
        actions={[
          { label: "Edit", icon: <FaEdit />, colorScheme: "teal", onClick: () => handleEditService(service) },
          { label: "Delete", icon: <FaTrash />, colorScheme: "red", onClick: () => handleDeleteService(service) },
        ]}
      />
    </MobileCard>
  );

  const handleToggleServiceStatus = async (service, nextActive) => {
    try {
      await updateService(service._id, { isActive: nextActive });
      await dispatch(fetchServices({ force: true })).unwrap();
      invalidateSharedKeys();
    } catch (err) {
      console.error("Failed to toggle service status:", err);
      dispatch(fetchServices({ force: true }));
      throw err;
    }
  };

  const handleToggleCategoryStatus = async (category, nextActive) => {
    try {
      await updateCategories(category._id, {
        category: category.category || category.name,
        description: category.description || "",
        categoryType: "service",
        isActive: nextActive,
      });
      await dispatch(fetchCategories({ categoryType: "service", force: true })).unwrap();
      invalidateSharedKeys();
    } catch (err) {
      console.error("Failed to toggle category status:", err);
      dispatch(fetchCategories({ categoryType: "service", force: true }));
      throw err;
    }
  };

  const handleAddServiceToCategory = (category) => {
    setSelectedCategory(category);
    setNewService({
      ...initialService,
      categoryId: category._id,
    });
    setImageFiles([]);
    setDeletedImages([]);
    setCurrentView("addService");
  };

  // Render Form Views (Decomposed Seam)
  if (currentView === "addCategory" || currentView === "editCategory" || currentView === "addService") {
    return (
      <CategoryServiceEditor
        currentView={currentView}
        customColor={customColor}
        handleBack={handleBack}
        selectedService={selectedService}
        newCategory={newCategory}
        setNewCategory={setNewCategory}
        handleCategoryImageUpload={handleCategoryImageUpload}
        handleRemoveCategoryImg={handleRemoveCategoryImg}
        handleSubmitCategory={handleSubmitCategory}
        handleUpdateCategory={handleUpdateCategory}
        isSubmitting={isSubmitting}
        newService={newService}
        setNewService={setNewService}
        categories={categories}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        serviceTypeOptions={serviceTypeOptions}
        pricingTypeOptions={pricingTypeOptions}
        imageFiles={imageFiles}
        setImageFiles={setImageFiles}
        setDeletedImages={setDeletedImages}
        handleSubmitService={handleSubmitService}
        gstPercentage={gstPercentage}
        gstModel={gstModel}
        commissionGstPercentage={commissionGstPercentage}
        tcsPercentage={tcsPercentage}
        tcsEnabled={tcsEnabled}
        setGstPercentage={setGstPercentage}
        onGstConfigChange={applyGstConfig}
        formError={formError}
        onClearError={() => setFormError(null)}
      />
    );
  }

  // Main Dashboard View with Fixed Layout
  return (
    <Flex
      flexDirection="column"
      pt={0}
      minH="100%"
      w="100%"
     
    >
      {/* Header, KPI Cards & Navigation */}
      <Box flexShrink={0} p={{ base: 2, md: 4 }} pb={2}>
        <PageHeader
          title="Service Management"
          subtitle="Manage service categories, catalog offerings, pricing, and technician workflows"
          mb={4}
          actions={
            <HStack spacing={2}>
              <Button
                size="sm"
                variant="outline"
                borderRadius="8px"
                leftIcon={<FaMoneyBillWave />}
                fontWeight="600"
                onClick={() => setIsGstModalOpen(true)}
              >
                GST Settings
              </Button>
              <RefreshButton
                onClick={handleRefreshAllData}
                isLoading={isLoadingData || isRefreshing}
                size="sm"
                aria-label="Refresh service catalog"
              />
              <Button
                size="sm"
                colorScheme="teal"
                borderRadius="8px"
                leftIcon={<FaPlusCircle />}
                fontWeight="600"
                onClick={() => {
                  if (currentView === "categories") {
                    setCurrentView("addCategory");
                  } else {
                    setSelectedService(null);
                    setNewService(initialService);
                    setWhatIncludedInput("");
                    setWhatNotIncludedInput("");
                    setServiceHighlightsInput("");
                    setImageFiles([]);
                    setDeletedImages([]);
                    setCurrentView("addService");
                  }
                }}
              >
                {currentView === "categories" ? "Add Service Category" : "Add Service"}
              </Button>
            </HStack>
          }
        />

        {/* 4 Pure KPI Metric Cards */}
        <SimpleGrid columns={{ base: 1, sm: 2, md: 4 }} spacing={3} mb={4}>
          <KpiCard
            title="Service Categories"
            value={isLoadingCategories ? "..." : categories.length}
            footnote="Active service categories"
            icon={MdCategory}
            iconBg="teal.50"
            iconColor="teal.600"
          />
          <KpiCard
            title="Total Services"
            value={isLoadingServices ? "..." : services.length}
            footnote="Catalog service offerings"
            icon={FaCheckCircle}
            iconBg="blue.50"
            iconColor="blue.600"
          />
          <KpiCard
            title="Active Services"
            value={isLoadingServices ? "..." : stats.activeServices}
            footnote={`${stats.popularServices} flagged as popular`}
            icon={FaChartLine}
            iconBg="purple.50"
            iconColor="purple.600"
          />
          <KpiCard
            title="Platform Revenue"
            value={
              isLoadingServices
                ? "..."
                : `₹${Number(stats.totalRevenue || 0).toLocaleString("en-IN")}`
            }
            footnote="Catalog offerings value"
            icon={MdAttachMoney}
            iconBg="green.50"
            iconColor="green.600"
          />
        </SimpleGrid>

        {/* Accessible Segmented Tab Switcher */}
        <Box mb={2}>
          <SegmentedTabs
            activeTab={
              currentView === "revenueAnalysis" ? "serviceAnalysis" : currentView
            }
            onChange={(tabId) => setCurrentView(tabId)}
            storageKey="admin_service_management_active_tab"
            tabs={[
              { id: "categories", label: "Service Categories", count: categories.length },
              { id: "services", label: "Services", count: services.length },
              { id: "serviceAnalysis", label: "Service Insights" },
            ]}
          />
        </Box>
      </Box>

      {/* Scrollable Table Container */}
      <Box
        display="flex"
        flexDirection="column"
        p={4}
        pt={0}
        flex="1"
        overflow="hidden"
      >
        <Card
          shadow="lg"
          bg="white"
          display="flex"
          flexDirection="column"
          maxH="100%"
          overflow="hidden"
        >
          {/* Clean Table Toolbar (No horizontal overflow at 1280px) */}
          <CardHeader
            p="10px 16px"
            bg="white"
            flexShrink={0}
            borderBottom="1px solid"
            borderColor="gray.100"
          >
            <Flex
              direction={{ base: "column", sm: "row" }}
              justify="space-between"
              align={{ base: "stretch", sm: "center" }}
              gap={3}
            >
              <HStack spacing={2} align="center">
                <Heading size="xs" color="gray.700" fontWeight="700">
                  {currentView === "categories"
                    ? "Service Categories"
                    : currentView === "services"
                    ? "Service Offerings"
                    : "Service Insights"}
                </Heading>
                <Badge colorScheme="gray" variant="subtle" fontSize="2xs" borderRadius="full">
                  {currentView === "categories"
                    ? `${filteredCategories.length} service categories`
                    : currentView === "services"
                    ? `${filteredServices.length} services`
                    : "Analytics"}
                </Badge>
              </HStack>

              {/* Search Bar & Refresh */}
              {(currentView === "categories" || currentView === "services") && (
                <Flex
                  align="center"
                  gap={2}
                  flex={{ base: "none", sm: "1" }}
                  maxW={{ base: "100%", sm: "520px" }}
                  justify="flex-end"
                >
                  <Input
                    placeholder={
                      currentView === "categories"
                        ? "Search service categories..."
                        : "Search by service name..."
                    }
                    value={searchTerm}
                    onChange={handleSearchChange}
                    size="sm"
                    borderRadius="8px"
                    bg="white"
                    borderColor="gray.200"
                    _focus={{ borderColor: "teal.500", boxShadow: "0 0 0 1px #0F766E" }}
                    fontSize="xs"
                    maxW={{ base: "100%", sm: "240px" }}
                  />

                  {currentView === "services" && (
                    <Select
                      placeholder="All Categories"
                      value={serviceCategoryFilter}
                      onChange={(e) => setServiceCategoryFilter(e.target.value)}
                      size="sm"
                      borderRadius="8px"
                      maxW="160px"
                      borderColor="gray.200"
                      fontSize="xs"
                    >
                      {categories.map((cat) => (
                        <option key={cat._id} value={cat._id}>
                          {cat.category || cat.name}
                        </option>
                      ))}
                    </Select>
                  )}

                  {(searchTerm || serviceCategoryFilter) && (
                    <Button
                      size="sm"
                      variant="ghost"
                      colorScheme="gray"
                      onClick={() => {
                        handleClearSearch();
                        setServiceCategoryFilter("");
                      }}
                      fontSize="xs"
                      px={2}
                      h="32px"
                    >
                      Clear
                    </Button>
                  )}

                  <RefreshButton
                    iconOnly
                    isLoading={isLoadingData}
                    onClick={fetchData}
                    aria-label="Refresh services and categories"
                  />
                </Flex>
              )}
            </Flex>
          </CardHeader>

          {/* Scrollable Table Content Area */}
          <CardBody
            bg="white"
            display="flex"
            flexDirection="column"
            p={0}
            overflow="hidden"
          >
            {loadError ? (
              <Box p={4}>
                <ErrorState
                  compact
                  error={loadError}
                  title="Could not load service data"
                  onRetry={handleRefreshAllData}
                />
              </Box>
            ) : isLoadingData ? (
              <Box p={4} flex="1">
                <TableSkeleton rows={8} columns={6} />
              </Box>
            ) : (
              <Box display="flex" flexDirection="column" overflow="hidden">
                {/* Categories Table */}
                {currentView === "categories" && (
                  <>
                    {/* Table Container */}
                    <Box
                      display="flex"
                      flexDirection="column"
                      overflow="hidden"
                    >
                      {/* Desktop Table View */}
                      <Box display={{ base: "none", md: "block" }} flex={1} minH={0}>
                        <DataTable
                          showIndex
                          keyExtractor={(cat, i) => cat._id || `cat-${i}`}
                          rows={currentCategories}
                          isLoading={isLoadingData && currentCategories.length === 0}
                          emptyTitle={categories.length === 0 ? "No categories found" : "No categories match your search"}
                          pagination={
                            filteredCategories.length > 0
                              ? {
                                  page: currentPage,
                                  totalPages: totalCategoryPages || 1,
                                  totalRows: filteredCategories.length,
                                  rowsPerPage: itemsPerPage,
                                  onPageChange: setCurrentPage,
                                  showRowsPerPage: false,
                                  label: "categories",
                                }
                              : undefined
                          }
                          columns={[
                            {
                              key: "name",
                              label: "Category",
                              minWidth: "180px",
                              cell: (cat) => (
                                <Text fontWeight="medium" noOfLines={1} maxW="220px" title={cat.category || cat.name}>
                                  {cat.category || cat.name}
                                </Text>
                              ),
                            },
                            {
                              key: "description",
                              label: "Description",
                              minWidth: "220px",
                              truncate: true,
                              cell: (cat) => (
                                <Text noOfLines={1} maxW="220px" color="gray.600">
                                  {cat.description || "-"}
                                </Text>
                              ),
                            },
                            {
                              key: "status",
                              label: "Status",
                              align: "center",
                              width: "140px",
                              cell: (cat) => (
                                <InlineStatusSwitch
                                  isActive={cat.isActive !== false}
                                  onToggle={(nextActive) => handleToggleCategoryStatus(cat, nextActive)}
                                  itemName={cat.category || cat.name}
                                  itemType="category"
                                  needsConfirmationOnDeactivate={true}
                                  impactStatement="Disabling this category will hide all its services from customer booking."
                                  size="sm"
                                />
                              ),
                            },
                            {
                              key: "actions",
                              label: "Actions",
                              align: "right",
                              width: "160px",
                              thProps: { pr: 6 },
                              cell: (cat) => (
                                <HStack spacing={1.5} justify="flex-end">
                                  <Tooltip label="Edit Category" fontSize="2xs">
                                    <IconButton
                                      aria-label="Edit category"
                                      icon={<FaEdit />}
                                      bg="white"
                                      color={customColor}
                                      border="1px"
                                      borderColor={customColor}
                                      _hover={{ bg: customColor, color: "white" }}
                                      size="xs"
                                      onClick={() => handleEditCategory(cat)}
                                    />
                                  </Tooltip>
                                  <Menu isLazy placement="bottom-end">
                                    <MenuButton
                                      as={IconButton}
                                      aria-label="More actions"
                                      icon={<FaEllipsisV />}
                                      bg="white"
                                      border="1px"
                                      borderColor="gray.200"
                                      _hover={{ bg: "gray.50" }}
                                      size="xs"
                                    />
                                    <MenuList minW="180px" shadow="lg" zIndex={20}>
                                      <MenuItem
                                        icon={<FaPlus />}
                                        fontSize="xs"
                                        onClick={() => handleAddServiceToCategory(cat)}
                                      >
                                        Add service to category
                                      </MenuItem>
                                      <MenuItem
                                        icon={<FaTrash />}
                                        fontSize="xs"
                                        color="red.500"
                                        onClick={() => handleDeleteCategory(cat)}
                                      >
                                        Delete category
                                      </MenuItem>
                                    </MenuList>
                                  </Menu>
                                </HStack>
                              ),
                            },
                          ]}
                        />
                      </Box>

                      {/* Mobile Card View */}
                      <Box
                        display={{ base: "block", md: "none" }}
                        overflow="auto"
                        px={3}
                        py={1.5}
                       
                      >
                        {currentCategories.length > 0 ? (
                          currentCategories.map((cat, idx) => (
                            <CategoryMobileCard key={cat._id || idx} cat={cat} idx={idx} />
                          ))
                        ) : (
                          <Center py={10}>
                            <VStack spacing={2}>
                              <Icon as={MdCategory} color="gray.300" boxSize={10} />
                              <Text fontSize="sm" color="gray.500">No categories found</Text>
                            </VStack>
                          </Center>
                        )}
                      </Box>
                    </Box>
                  </>
                )}

                {/* Services Table */}
                {currentView === "services" && (
                  <>
                    {/* Table Container */}
                    <Box
                      display="flex"
                      flexDirection="column"
                      overflow="hidden"
                    >
                      {/* Desktop Table View */}
                      <Box display={{ base: "none", md: "block" }} flex={1} minH={0}>
                        <DataTable
                          showIndex
                          keyExtractor={(service, i) => service._id || `svc-${i}`}
                          rows={currentServices}
                          isLoading={isLoadingData && currentServices.length === 0}
                          emptyTitle={services.length === 0 ? "No services found" : "No services match your search"}
                          pagination={
                            filteredServices.length > 0
                              ? {
                                  page: currentPage,
                                  totalPages: totalServicePages || 1,
                                  totalRows: filteredServices.length,
                                  rowsPerPage: itemsPerPage,
                                  onPageChange: setCurrentPage,
                                  showRowsPerPage: false,
                                  label: "services",
                                }
                              : undefined
                          }
                          columns={[
                            {
                              key: "serviceName",
                              label: "Service Name",
                              minWidth: "180px",
                              cell: (service) => (
                                <Text fontWeight="medium" noOfLines={1} maxW="200px" title={service.serviceName}>
                                  {service.serviceName}
                                </Text>
                              ),
                            },
                            {
                              key: "category",
                              label: "Category",
                              minWidth: "140px",
                              truncate: true,
                              cell: (service) => (
                                <Text noOfLines={1} maxW="150px" color="gray.600">
                                  {service.categoryId?.category ||
                                    categories.find((c) => c._id === service.categoryId)?.category ||
                                    "N/A"}
                                </Text>
                              ),
                            },
                            {
                              key: "type",
                              label: "Type",
                              align: "center",
                              width: "130px",
                              cell: (service) => (
                                <Flex justify="center" align="center">
                                  <Badge
                                    colorScheme={
                                      service.serviceType === "Installation" ? "blue" :
                                        service.serviceType === "Maintenance" ? "green" :
                                          service.serviceType === "Repair" ? "orange" : "purple"
                                    }
                                    fontSize="2xs"
                                    px={2.5}
                                    py={0.5}
                                    borderRadius="full"
                                    fontWeight="semibold"
                                  >
                                    {service.serviceType}
                                  </Badge>
                                </Flex>
                              ),
                            },
                            {
                              key: "pricing",
                              label: "Pricing",
                              align: "center",
                              width: "160px",
                              cell: (service) => (
                                <HStack justify="center" spacing={2} align="center">
                                  <Badge
                                    colorScheme={service.pricingType === "fixed" ? "green" : "blue"}
                                    fontSize="3xs"
                                    px={2}
                                    py={0.5}
                                    borderRadius="full"
                                    textTransform="capitalize"
                                  >
                                    {service.pricingType}
                                  </Badge>
                                  <Text fontSize="xs" fontWeight="bold" color="gray.800">
                                    ₹{service.serviceCost}
                                  </Text>
                                </HStack>
                              ),
                            },
                            {
                              key: "status",
                              label: "Status",
                              align: "center",
                              width: "160px",
                              cell: (service) => (
                                <HStack justify="center" spacing={1.5} align="center">
                                  <InlineStatusSwitch
                                    isActive={service.isActive !== false}
                                    onToggle={(nextActive) => handleToggleServiceStatus(service, nextActive)}
                                    itemName={service.serviceName}
                                    itemType="service"
                                    size="sm"
                                  />
                                  {service.isPopular && (
                                    <Badge colorScheme="orange" fontSize="3xs" px={1.5} py={0.5} borderRadius="md" title="Popular">
                                      P
                                    </Badge>
                                  )}
                                  {service.isRecommended && (
                                    <Badge colorScheme="teal" fontSize="3xs" px={1.5} py={0.5} borderRadius="md" title="Recommended">
                                      R
                                    </Badge>
                                  )}
                                </HStack>
                              ),
                            },
                            {
                              key: "actions",
                              label: "Actions",
                              align: "right",
                              width: "160px",
                              thProps: { pr: 6 },
                              cell: (service) => (
                                <HStack justify="flex-end" spacing={1.5} align="center">
                                  <Tooltip label="Edit Service" fontSize="2xs">
                                    <IconButton
                                      aria-label="Edit service"
                                      icon={<FaEdit />}
                                      bg="white"
                                      color={customColor}
                                      border="1px"
                                      borderColor={`${customColor}50`}
                                      _hover={{ bg: customColor, color: "white", borderColor: customColor }}
                                      _active={{ bg: "#004d4d", color: "white", borderColor: "#004d4d" }}
                                      size="xs"
                                      h="28px"
                                      w="28px"
                                      borderRadius="md"
                                      onClick={() => handleEditService(service)}
                                    />
                                  </Tooltip>
                                  <Tooltip label="Delete Service" fontSize="2xs">
                                    <IconButton
                                      aria-label="Delete service"
                                      icon={<FaTrash />}
                                      bg="white"
                                      color="red.500"
                                      border="1px"
                                      borderColor="red.300"
                                      _hover={{ bg: "red.500", color: "white", borderColor: "red.500" }}
                                      _active={{ bg: "red.600", color: "white", borderColor: "red.600" }}
                                      size="xs"
                                      h="28px"
                                      w="28px"
                                      borderRadius="md"
                                      onClick={() => handleDeleteService(service)}
                                    />
                                  </Tooltip>
                                  <Menu isLazy placement="bottom-end">
                                    <MenuButton
                                      as={IconButton}
                                      aria-label="More actions"
                                      icon={<FaEllipsisV />}
                                      bg="white"
                                      border="1px"
                                      borderColor="gray.200"
                                      _hover={{ bg: "gray.50" }}
                                      size="xs"
                                      h="28px"
                                      w="28px"
                                    />
                                    <MenuList minW="180px" shadow="lg" zIndex={20}>
                                      <MenuItem
                                        icon={<FaMapMarkedAlt />}
                                        fontSize="xs"
                                        onClick={() => {
                                          setSelectedService(service);
                                          setPolygonInput(service.polygon ? JSON.stringify(service.polygon, null, 2) : "");
                                          setIsPolygonModalOpen(true);
                                        }}
                                      >
                                        Coverage Polygon
                                      </MenuItem>
                                    </MenuList>
                                  </Menu>
                                </HStack>
                              ),
                            },
                          ]}
                        />
                      </Box>

                      {/* Mobile Card View */}
                      <Box
                        display={{ base: "block", md: "none" }}
                        overflow="auto"
                        px={3}
                        py={1.5}
                       
                      >
                        {currentServices.length > 0 ? (
                          currentServices.map((service, idx) => (
                            <ServiceMobileCard key={service._id || idx} service={service} idx={idx} />
                          ))
                        ) : (
                          <Center py={10}>
                            <VStack spacing={2}>
                              <Icon as={MdInventory} color="gray.300" boxSize={10} />
                              <Text fontSize="sm" color="gray.500">No services found</Text>
                            </VStack>
                          </Center>
                        )}
                      </Box>
                    </Box>
                  </>
                )}

                {/* Service Analysis View */}
                {(currentView === "serviceAnalysis" || currentView === "revenueAnalysis") && (
                  <Box
                    flex="1"
                    display="flex"
                    flexDirection="column"
                    overflowY="auto"
                   
                    p={{ base: 3, md: 5 }}
                    gap={5}
                  >
                    {/* Header & Interactive Filters Control Panel */}
                    <Card bg="white" shadow="sm" borderRadius="xl" border="1px solid" borderColor="gray.100" p={4}>
                      <Flex direction={{ base: "column", lg: "row" }} justify="space-between" align={{ base: "stretch", lg: "center" }} gap={4} mb={4}>
                        <Box>
                          <HStack spacing={2} align="center">
                            <Icon as={FaChartLine} color={customColor} boxSize={5} />
                            <Heading size="md" color="gray.800">
                              Service Performance & Analytics
                            </Heading>
                            <Badge colorScheme="teal" borderRadius="full" px={2.5} py={0.5} fontSize="2xs">
                              {analysisStats.totalCount} {analysisStats.totalCount === 1 ? "Service" : "Services"}
                            </Badge>
                          </HStack>
                        </Box>

                        {analysisStats.activeFiltersCount > 0 && (
                          <Button
                            leftIcon={<FaRedo />}
                            size="xs"
                            colorScheme="red"
                            variant="light"
                            onClick={resetAnalysisFilters}
                            borderRadius="lg"
                          >
                            Reset Filters ({analysisStats.activeFiltersCount})
                          </Button>
                        )}
                      </Flex>

                      {/* Interactive Filter Grid */}
                      <Grid templateColumns={{ base: "1fr", sm: "repeat(2, 1fr)", md: "repeat(5, 1fr)" }} gap={3}>
                        {/* Search Term */}
                        <Box>
                          <Text fontSize="2xs" fontWeight="bold" color="gray.600" mb={1} textTransform="uppercase">
                            Search Service
                          </Text>
                          <InputGroup size="sm">
                            <InputLeftElement pointerEvents="none">
                              <FaSearch color="gray.400" size={12} />
                            </InputLeftElement>
                            <Input
                              placeholder="Search by name..."
                              value={analysisSearchTerm}
                              onChange={(e) => setAnalysisSearchTerm(e.target.value)}
                              borderRadius="lg"
                              borderColor="gray.200"
                              fontSize="xs"
                              _focus={{ borderColor: customColor }}
                            />
                            {analysisSearchTerm && (
                              <InputRightElement width="2rem">
                                <IconButton
                                  icon={<FaTimes />}
                                  size="xs"
                                  variant="ghost"
                                  aria-label="Clear search"
                                  onClick={() => setAnalysisSearchTerm("")}
                                />
                              </InputRightElement>
                            )}
                          </InputGroup>
                        </Box>

                        {/* Category Filter */}
                        <Box>
                          <Text fontSize="2xs" fontWeight="bold" color="gray.600" mb={1} textTransform="uppercase">
                            Category
                          </Text>
                          <Select
                            size="sm"
                            borderRadius="lg"
                            borderColor="gray.200"
                            fontSize="xs"
                            value={analysisCategoryFilter}
                            onChange={(e) => setAnalysisCategoryFilter(e.target.value)}
                            _focus={{ borderColor: customColor }}
                          >
                            <option value="">All Categories</option>
                            {categories.map((cat) => (
                              <option key={cat._id} value={cat._id}>
                                {cat.category}
                              </option>
                            ))}
                          </Select>
                        </Box>

                        {/* Service Type Filter */}
                        <Box>
                          <Text fontSize="2xs" fontWeight="bold" color="gray.600" mb={1} textTransform="uppercase">
                            Service Type
                          </Text>
                          <Select
                            size="sm"
                            borderRadius="lg"
                            borderColor="gray.200"
                            fontSize="xs"
                            value={analysisTypeFilter}
                            onChange={(e) => setAnalysisTypeFilter(e.target.value)}
                            _focus={{ borderColor: customColor }}
                          >
                            <option value="">All Types</option>
                            {uniqueServiceTypes.map((type) => (
                              <option key={type} value={type}>
                                {type}
                              </option>
                            ))}
                          </Select>
                        </Box>

                        {/* Status Filter */}
                        <Box>
                          <Text fontSize="2xs" fontWeight="bold" color="gray.600" mb={1} textTransform="uppercase">
                            Status
                          </Text>
                          <Select
                            size="sm"
                            borderRadius="lg"
                            borderColor="gray.200"
                            fontSize="xs"
                            value={analysisStatusFilter}
                            onChange={(e) => setAnalysisStatusFilter(e.target.value)}
                            _focus={{ borderColor: customColor }}
                          >
                            <option value="">All Statuses</option>
                            <option value="active">Active Only</option>
                            <option value="inactive">Inactive Only</option>
                          </Select>
                        </Box>

                        {/* Pricing Type Filter */}
                        <Box>
                          <Text fontSize="2xs" fontWeight="bold" color="gray.600" mb={1} textTransform="uppercase">
                            Pricing Model
                          </Text>
                          <Select
                            size="sm"
                            borderRadius="lg"
                            borderColor="gray.200"
                            fontSize="xs"
                            value={analysisPricingFilter}
                            onChange={(e) => setAnalysisPricingFilter(e.target.value)}
                            _focus={{ borderColor: customColor }}
                          >
                            <option value="">All Pricing</option>
                            <option value="fixed">Fixed Price</option>
                            <option value="variable">Variable / Inspection</option>
                          </Select>
                        </Box>
                      </Grid>
                    </Card>

                    {currentView === "serviceAnalysis" && (
                      <>
                        {/* Executive Metric Cards */}
                        <Grid templateColumns={{ base: "1fr", sm: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" }} gap={4}>
                          {/* Card 1: Total Services */}
                          <Card bg="white" shadow="sm" borderRadius="xl" border="1px solid" borderColor="teal.100" p={4} position="relative" overflow="hidden">
                            <Box position="absolute" top="-10px" right="-10px" w="70px" h="70px" bg="teal.50" borderRadius="full" zIndex={0} opacity={0.6} />
                            <Flex justify="space-between" align="flex-start" position="relative" zIndex={1}>
                              <Box>
                                <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                                  Total Services
                                </Text>
                                <Heading size="lg" color="teal.700" mt={1} fontWeight="extrabold">
                                  {analysisStats.totalCount}
                                </Heading>
                                <Text fontSize="3xs" color="gray.500" mt={1}>
                                  Out of {services.length} registered overall
                                </Text>
                              </Box>
                              <Flex w="40px" h="40px" bg="teal.500" color="white" borderRadius="xl" justify="center" align="center" shadow="sm">
                                <Icon as={FaTools} boxSize={5} />
                              </Flex>
                            </Flex>
                          </Card>

                          {/* Card 2: Active Services Rate */}
                          <Card bg="white" shadow="sm" borderRadius="xl" border="1px solid" borderColor="green.100" p={4} position="relative" overflow="hidden">
                            <Box position="absolute" top="-10px" right="-10px" w="70px" h="70px" bg="green.50" borderRadius="full" zIndex={0} opacity={0.6} />
                            <Flex justify="space-between" align="flex-start" position="relative" zIndex={1}>
                              <Box flex="1">
                                <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                                  Active Services
                                </Text>
                                <HStack spacing={2} align="baseline" mt={1}>
                                  <Heading size="lg" color="green.600" fontWeight="extrabold">
                                    {analysisStats.activeServices}
                                  </Heading>
                                  <Badge colorScheme="green" fontSize="3xs" borderRadius="full" px={1.5}>
                                    {analysisStats.totalCount > 0
                                      ? `${Math.round((analysisStats.activeServices / analysisStats.totalCount) * 100)}% Active`
                                      : "0%"}
                                  </Badge>
                                </HStack>
                                <Progress
                                  value={analysisStats.totalCount > 0 ? (analysisStats.activeServices / analysisStats.totalCount) * 100 : 0}
                                  size="xs"
                                  colorScheme="green"
                                  borderRadius="full"
                                  mt={2.5}
                                />
                              </Box>
                              <Flex w="40px" h="40px" bg="green.500" color="white" borderRadius="xl" justify="center" align="center" shadow="sm" ml={2}>
                                <Icon as={FaCheckCircle} boxSize={5} />
                              </Flex>
                            </Flex>
                          </Card>

                          {/* Card 3: Featured & Highlights */}
                          <Card bg="white" shadow="sm" borderRadius="xl" border="1px solid" borderColor="orange.100" p={4} position="relative" overflow="hidden">
                            <Box position="absolute" top="-10px" right="-10px" w="70px" h="70px" bg="orange.50" borderRadius="full" zIndex={0} opacity={0.6} />
                            <Flex justify="space-between" align="flex-start" position="relative" zIndex={1}>
                              <Box>
                                <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                                  Featured Highlights
                                </Text>
                                <HStack spacing={3} mt={1.5}>
                                  <VStack align="flex-start" spacing={0}>
                                    <Text fontSize="2xs" color="gray.500">Popular</Text>
                                    <Text fontSize="md" fontWeight="bold" color="orange.600">
                                      {analysisStats.popularServices}
                                    </Text>
                                  </VStack>
                                  <Box w="1px" h="24px" bg="gray.200" />
                                  <VStack align="flex-start" spacing={0}>
                                    <Text fontSize="2xs" color="gray.500">Recommended</Text>
                                    <Text fontSize="md" fontWeight="bold" color="purple.600">
                                      {analysisStats.recommendedServices}
                                    </Text>
                                  </VStack>
                                </HStack>
                              </Box>
                              <Flex w="40px" h="40px" bg="orange.400" color="white" borderRadius="xl" justify="center" align="center" shadow="sm">
                                <Icon as={FaStar} boxSize={5} />
                              </Flex>
                            </Flex>
                          </Card>

                          {/* Card 4: Total Portfolio Value */}
                          <Card bg="white" shadow="sm" borderRadius="xl" border="1px solid" borderColor="purple.100" p={4} position="relative" overflow="hidden">
                            <Box position="absolute" top="-10px" right="-10px" w="70px" h="70px" bg="purple.50" borderRadius="full" zIndex={0} opacity={0.6} />
                            <Flex justify="space-between" align="flex-start" position="relative" zIndex={1}>
                              <Box>
                                <Text fontSize="xs" fontWeight="bold" color="gray.500" textTransform="uppercase">
                                  Total Service Value
                                </Text>
                                <Heading size="lg" color="purple.700" mt={1} fontWeight="extrabold">
                                  ₹{analysisStats.totalRevenue.toLocaleString()}
                                </Heading>
                                <Text fontSize="3xs" color="gray.500" mt={1}>
                                  Avg: ₹{analysisStats.avgCost.toLocaleString()} | Max: ₹{analysisStats.highestCost.toLocaleString()}
                                </Text>
                              </Box>
                              <Flex w="40px" h="40px" bg="purple.600" color="white" borderRadius="xl" justify="center" align="center" shadow="sm">
                                <Icon as={FaMoneyBillWave} boxSize={5} />
                              </Flex>
                            </Flex>
                          </Card>
                        </Grid>
                      </>
                    )}

                    {/* Revenue Line Chart - only visible for revenue analysis */}
                    {currentView === "revenueAnalysis" && (
                      <Card bg="white" shadow="sm" borderRadius="xl" p={5}>
                        <Heading size="xs" color="gray.700" mb={4}>
                          Revenue Distribution by Service Category / Type
                        </Heading>
                        <Box height="300px">
                          <ReactApexChart
                            options={{
                              chart: {
                                type: 'line',
                                toolbar: { show: false },
                                zoom: { enabled: false }
                              },
                              stroke: {
                                curve: 'smooth',
                                width: 3,
                                colors: [customColor]
                              },
                              markers: {
                                size: 5,
                                colors: [customColor],
                                strokeColors: '#fff',
                                strokeWidth: 2,
                              },
                              xaxis: {
                                categories: chartData.labels,
                                labels: { rotate: -45, style: { colors: 'gray', fontSize: '12px' } }
                              },
                              yaxis: {
                                labels: {
                                  formatter: (val) => `₹${val.toLocaleString()}`,
                                  style: { colors: 'gray', fontSize: '12px' }
                                }
                              },
                              tooltip: {
                                theme: 'light',
                                y: { formatter: (val) => `₹${val.toLocaleString()}` }
                              },
                              grid: {
                                borderColor: '#f1f1f1',
                              },
                              colors: [customColor]
                            }}
                            series={chartData.series}
                            type="line"
                            height="100%"
                          />
                        </Box>
                      </Card>
                    )}

                    {/* Ranked Services Table */}
                    {currentView === "serviceAnalysis" && (
                      <Card bg="white" shadow="sm" borderRadius="xl" p={5} border="1px solid" borderColor="gray.100">
                        <Flex justify="space-between" align="center" mb={4}>
                          <Box>
                            <HStack spacing={2}>
                              <Icon as={FaTrophy} color="amber.500" />
                              <Heading size="xs" color="gray.800" textTransform="uppercase" letterSpacing="wide">
                                Top Services Ranked by Cost
                              </Heading>
                            </HStack>
                          </Box>
                          <Badge colorScheme="teal" px={3} py={1} borderRadius="full" fontSize="xs">
                            {filteredAnalysisServices.length} Results
                          </Badge>
                        </Flex>

                        {filteredAnalysisServices.length > 0 ? (
                          <Box overflowX="auto">
                            <Table variant="simple" size="sm">
                              <Thead bg={`${customColor}10`}>
                                <Tr verticalAlign="middle">
                                  <Th textAlign="center" w="60px" color="gray.700" py={3}>RANK</Th>
                                  <Th color="gray.700" py={3}>SERVICE NAME</Th>
                                  <Th color="gray.700" py={3}>CATEGORY</Th>
                                  <Th textAlign="center" color="gray.700" py={3}>SERVICE TYPE</Th>
                                  <Th textAlign="right" color="gray.700" py={3}>COST (₹)</Th>
                                  <Th textAlign="center" color="gray.700" py={3}>STATUS & PRICING</Th>
                                </Tr>
                              </Thead>
                              <Tbody>
                                {[...filteredAnalysisServices]
                                  .sort((a, b) => (b.serviceCost || 0) - (a.serviceCost || 0))
                                  .slice(0, 10)
                                  .map((service, index) => {
                                    const rank = index + 1;
                                    const isGold = rank === 1;
                                    const isSilver = rank === 2;
                                    const isBronze = rank === 3;

                                    return (
                                      <Tr key={service._id || index} _hover={{ bg: `${customColor}08` }} verticalAlign="middle">
                                        <Td textAlign="center" py={3}>
                                          {isGold ? (
                                            <Badge colorScheme="yellow" bg="yellow.100" color="yellow.800" fontSize="2xs" px={2} py={0.5} borderRadius="full" fontWeight="bold">
                                              🥇 #1
                                            </Badge>
                                          ) : isSilver ? (
                                            <Badge colorScheme="gray" bg="gray.200" color="gray.800" fontSize="2xs" px={2} py={0.5} borderRadius="full" fontWeight="bold">
                                              🥈 #2
                                            </Badge>
                                          ) : isBronze ? (
                                            <Badge colorScheme="orange" bg="orange.100" color="orange.800" fontSize="2xs" px={2} py={0.5} borderRadius="full" fontWeight="bold">
                                              🥉 #3
                                            </Badge>
                                          ) : (
                                            <Text fontSize="xs" fontWeight="bold" color="gray.500">
                                              #{rank}
                                            </Text>
                                          )}
                                        </Td>
                                        <Td py={3}>
                                          <Text fontWeight="bold" fontSize="xs" color="gray.800" noOfLines={1} maxW="240px">
                                            {service.serviceName}
                                          </Text>
                                        </Td>
                                        <Td py={3}>
                                          <Text fontSize="xs" color="gray.600" noOfLines={1} maxW="160px">
                                            {service.categoryId?.category ||
                                              categories.find(c => c._id === service.categoryId)?.category ||
                                              "N/A"}
                                          </Text>
                                        </Td>
                                        <Td textAlign="center" py={3}>
                                          <Badge
                                            colorScheme={
                                              service.serviceType === "Installation" ? "blue" :
                                                service.serviceType === "Maintenance" ? "green" :
                                                  service.serviceType === "Repair" ? "orange" : "purple"
                                            }
                                            fontSize="2xs"
                                            px={2.5}
                                            py={0.5}
                                            borderRadius="full"
                                          >
                                            {service.serviceType || "General"}
                                          </Badge>
                                        </Td>
                                        <Td textAlign="right" py={3}>
                                          <Text fontSize="xs" fontWeight="extrabold" color="teal.700">
                                            ₹{(service.serviceCost || 0).toLocaleString()}
                                          </Text>
                                        </Td>
                                        <Td textAlign="center" py={3}>
                                          <HStack justify="center" spacing={1.5}>
                                            <StatusBadge
                                              colorScheme={service.isActive ? "green" : "red"}
                                              label={service.isActive ? "Active" : "Inactive"}
                                              variant="subtle"
                                            />
                                            <Badge
                                              colorScheme={service.pricingType === "fixed" ? "teal" : "blue"}
                                              fontSize="3xs"
                                              px={1.5}
                                              py={0.5}
                                              borderRadius="md"
                                              textTransform="capitalize"
                                            >
                                              {service.pricingType || "fixed"}
                                            </Badge>
                                          </HStack>
                                        </Td>
                                      </Tr>
                                    );
                                  })}
                              </Tbody>
                            </Table>
                          </Box>
                        ) : (
                          <Center py={10} flexDir="column" gap={2}>
                            <Icon as={FaSearch} color="gray.300" boxSize={8} />
                            <Text fontSize="sm" color="gray.500" fontWeight="medium">
                              No services match the selected filter criteria.
                            </Text>
                            <Button size="xs" colorScheme="teal" variant="outline" onClick={resetAnalysisFilters} mt={2}>
                              Reset Filters
                            </Button>
                          </Center>
                        )}
                      </Card>
                    )}
                  </Box>
                )}
              </Box>
            )}
          </CardBody>
        </Card>
      </Box>

      {/* Coverage Polygon Modal */}
      <AppModal
        isOpen={isPolygonModalOpen}
        onClose={() => {
          setIsPolygonModalOpen(false);
          setSelectedService(null);
        }}
        size="md"
        headerColor="gray.700"
        closeButtonColor="gray.700"
        title={
          <Flex align="center" gap={2}>
            <Icon as={FaMapMarkedAlt} color="teal.500" />
            <Text fontWeight="bold" fontSize="md">
              Coverage Polygon {selectedService?.serviceName ? `— ${selectedService.serviceName}` : ""}
            </Text>
          </Flex>
        }
      >
        {selectedService && (
          <Box p={1}>
            <Flex justify="space-between" align="center" mb={2}>
              <Text fontWeight="bold" color="gray.600" fontSize="sm">
                Coverage Boundary
              </Text>
              <StatusBadge
                colorScheme={selectedService.polygon ? "green" : "gray"}
                label={selectedService.polygon ? "Defined" : "Unrestricted"}
                variant="subtle"
              />
            </Flex>
            {selectedService.polygon && (
              <Text fontSize="xs" color="gray.500" mb={2} fontFamily="monospace">
                {selectedService.polygon.type || "Polygon"} •{" "}
                {selectedService.polygon.coordinates?.length || 0} ring(s) •{" "}
                {(selectedService.polygon.coordinates?.[0]?.length || 0)} points
              </Text>
            )}
            <Textarea
              value={polygonInput}
              onChange={(e) => setPolygonInput(e.target.value)}
              placeholder={`{\n  "type": "Polygon",\n  "coordinates": [\n    [[72.83, 19.07], [72.94, 19.07], [72.94, 19.22], [72.83, 19.22], [72.83, 19.07]]\n  ]\n}`}
              size="sm"
              rows={4}
              fontFamily="monospace"
              fontSize="xs"
              bg="white"
              borderColor="gray.300"
            />
            <Flex gap={2} mt={3} justify="flex-end">
              {selectedService.polygon && (
                <Button
                  size="xs"
                  variant="outline"
                  borderColor="red.400"
                  color="red.500"
                  _hover={{ bg: "red.500", color: "white" }}
                  _active={{ bg: "red.600", color: "white" }}
                  onClick={handleRemoveServicePolygon}
                  isLoading={polygonSubmitting}
                >
                  Remove Polygon
                </Button>
              )}
              <Button
                size="xs"
                variant="brand"
                onClick={handleSetServicePolygon}
                isLoading={polygonSubmitting}
              >
                Set Polygon
              </Button>
            </Flex>
          </Box>
        )}
      </AppModal>

      {/* Delete Confirmation Modal */}
      <AppModal isOpen={isDeleteModalOpen} onClose={closeDeleteModal} size="md" headerColor="gray.700" closeButtonColor="gray.700" title={<><Flex align="center" gap={2}>
              <Icon as={FaExclamationTriangle} color="red.500" />
              Confirm Delete
            </Flex></>} footer={<><Button
              variant="outline"
              mr={3}
              onClick={closeDeleteModal}
              isDisabled={isDeleting}
              size="sm"
            >
              Cancel
            </Button>
            <Button
              bg="red.500"
              _hover={{ bg: "red.600" }}
              _active={{ bg: "red.700" }}
              color="white"
              onClick={handleConfirmDelete}
              isLoading={isDeleting}
              loadingText="Deleting..."
              size="sm"
            >
              Delete {deleteType === "category" ? "Category" : "Service"}
            </Button></>}>
            <Text fontSize="md" mb={4}>
              Are you sure you want to delete{" "}
              <Text as="span" fontWeight="bold" color={customColor}>
                "{itemToDelete?.category || itemToDelete?.serviceName}"
              </Text>
              ? This action cannot be undone.
            </Text>

            {deleteType === "category" && (
              <Box
                bg="orange.50"
                p={3}
                borderRadius="md"
                border="1px"
                borderColor="orange.200"
              >
                <Flex align="center" gap={2} mb={2}>
                  <Icon as={MdWarning} color="orange.500" />
                  <Text fontSize="sm" fontWeight="medium" color="orange.700">
                    Important Note
                  </Text>
                </Flex>
                <Text fontSize="sm" color="orange.600">
                  This category must be empty (no services) before it can be deleted.
                </Text>
              </Box>
            )}

</AppModal>

      <GstSettingsModal
        isOpen={isGstModalOpen}
        onClose={() => setIsGstModalOpen(false)}
        onSuccess={(result) => {
          if (result) {
            applyGstConfig(result);
            return;
          }
          getGstSetting()
            .then(({ data, error }) => {
              if (error) return;
              applyGstConfig(data?.result);
            })
            .catch(() => {});
        }}
      />

      <ConfirmActionModal
        isOpen={isRemovePolygonConfirmOpen}
        onClose={() => {
          if (polygonSubmitting) return;
          setIsRemovePolygonConfirmOpen(false);
          setRemovePolygonError(null);
        }}
        onConfirm={handleConfirmRemoveServicePolygon}
        title="Remove coverage polygon"
        description="Removing the polygon makes this service available everywhere. Customers will no longer be limited to the current coverage area."
        confirmText="Remove polygon"
        confirmColorScheme="red"
        isLoading={polygonSubmitting}
        error={removePolygonError}
      />
    </Flex>
  );
}