import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  AlertIcon,
  Avatar,
  Badge,
  Box,
  Button,
  Center,
  Collapse,
  Flex,
  FormControl,
  FormLabel,
  HStack,
  Heading,
  Icon,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Menu,
  MenuButton,
  MenuItem,
  MenuList,
  Select,
  SimpleGrid,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Table,
  TableContainer,
  Tabs,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  VStack,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import { CheckCircleIcon, ChevronDownIcon, ChevronUpIcon, CloseIcon, CopyIcon, SearchIcon } from "@chakra-ui/icons";
import { FaUserShield, FaShieldAlt, FaMapMarkedAlt, FaEye, FaCopy } from "react-icons/fa";
import { Link as RouterLink, useNavigate, useSearchParams } from "react-router-dom";
import Card from "components/Card/Card.js";
import CardBody from "components/Card/CardBody.js";
import CardHeader from "components/Card/CardHeader.js";
import SharedStatCard from "components/common/StatCard";
import RefreshButton from "components/common/RefreshButton";
import StatusBadge from "components/common/StatusBadge";
import ConfirmActionModal from "components/common/ConfirmActionModal";
import AdminAccessEditor from "components/AdminAccess/AdminAccessEditor";
import { PageSkeleton } from "components/common";
import FormErrorSummary from "components/feedback/FormErrorSummary";
import { useAppToast } from "components/feedback";
import { useAppSelector } from "store/hooks";
import { selectAuthInitialized, selectIsOwner } from "store/slices/authSlice";
import {
  getAdminAccessCatalog,
  listPrivilegedUsers,
  updatePrivilegedUserAccess,
} from "api/adminUsers";
import { listDistricts } from "api/districts";
import { ADMIN_ACCESS_EVENT } from "hooks/useAdminSocket";
import { useAdminLiveSync } from "hooks/useAdminLiveSync";
import {
  ADMIN_MODULE_KEYS,
  ADMIN_PERMISSION_MODULES,
  ADMIN_PRESETS,
  OWNER_ONLY_MODULES,
  buildFullDistrictAdminPermissions,
  countEnabledModules,
  detectMatchingAdminPreset,
  normalizeAdminPermissions,
} from "config/accessPolicy";

const BRAND = "#008080";

const CAPABILITY_MATRIX = [
  {
    area: "Global Governance (Credentials & Permissions)",
    owner: "Full access — create Owners/Admins, assign districts & screens",
    admin: "Restricted — cannot create Admins or alter permissions",
  },
  {
    area: "Districts & Micro-Zones",
    owner: "Create/delete top-level Districts, zones, mappings & reviews globally",
    admin: "Create/edit Zones, Service Availability & Flags inside assigned districts only (Delete stays Owner-only)",
  },
  {
    area: "Technicians & Work Status",
    owner: "Full global access including Payouts, Wallet Freeze & Delete",
    admin: "Approve KYC, Training, Work Status, Base Location & Coverage inside assigned districts",
  },
  {
    area: "Customers, Scheduling & Dispatch",
    owner: "Full global access including Pool Config & Dispatch Worker Restart/Stop",
    admin: "Assign/Dispatch, Reschedule, Cancel, Archive & No-Show review inside assigned districts",
  },
  {
    area: "Complaints & Penalties",
    owner: "Full access including Cash Refunds execution, Settings & Audit Logs",
    admin: "Investigate, update status, recommend/approve/reject/waive penalties inside assigned districts",
  },
  {
    area: "Ratings & Reviews",
    owner: "View, moderate/edit & delete reviews globally",
    admin: "View & edit ratings inside assigned districts (Delete stays Owner-only)",
  },
  {
    area: "Products, Services, Finance, Payouts, Commissions & Rewards",
    owner: "Full unrestricted global access",
    admin: "Restricted to Owner — never exposed to District Admins",
  },
];

const extractDistrictIds = (adminUser) =>
  Array.isArray(adminUser?.assignedDistricts)
    ? adminUser.assignedDistricts.map((d) => String(d?._id || d || "")).filter(Boolean)
    : [];

export const computeAccessDiff = (savedAdmin, editDistricts, editPermissions, editStatus) => {
  if (!savedAdmin) return { isDirty: false, summaryParts: [] };

  const savedDistrictSet = new Set(extractDistrictIds(savedAdmin));
  const nextDistrictSet = new Set((editDistricts || []).map(String));
  let addedDists = 0;
  let removedDists = 0;
  nextDistrictSet.forEach((id) => {
    if (!savedDistrictSet.has(id)) addedDists += 1;
  });
  savedDistrictSet.forEach((id) => {
    if (!nextDistrictSet.has(id)) removedDists += 1;
  });

  const savedPerms = savedAdmin.adminPermissions
    ? normalizeAdminPermissions(savedAdmin.adminPermissions)
    : buildFullDistrictAdminPermissions();
  const nextPerms = normalizeAdminPermissions(editPermissions);

  let changedModules = 0;
  for (const modKey of ADMIN_MODULE_KEYS) {
    const a = savedPerms[modKey] || { enabled: false, actions: [] };
    const b = nextPerms[modKey] || { enabled: false, actions: [] };
    const actionsA = [...(a.actions || [])].sort().join(",");
    const actionsB = [...(b.actions || [])].sort().join(",");
    if (a.enabled !== b.enabled || actionsA !== actionsB) {
      changedModules += 1;
    }
  }

  const savedStatus = savedAdmin.status || "Active";
  const statusChanged = savedStatus !== editStatus;

  const summaryParts = [];
  if (addedDists > 0) summaryParts.push(`+${addedDists} district${addedDists > 1 ? "s" : ""}`);
  if (removedDists > 0) summaryParts.push(`-${removedDists} district${removedDists > 1 ? "s" : ""}`);
  if (changedModules > 0) {
    summaryParts.push(`${changedModules} screen rule${changedModules > 1 ? "s" : ""} modified`);
  }
  if (statusChanged) summaryParts.push(`status → ${editStatus}`);

  return {
    isDirty: summaryParts.length > 0,
    summaryParts,
  };
};

export default function PermissionsManagement() {
  const toast = useAppToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isOwner = useAppSelector(selectIsOwner);

  const [users, setUsers] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [catalog, setCatalog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [adminSearch, setAdminSearch] = useState("");
  const [rosterFilter, setRosterFilter] = useState("all"); // all | active | attention
  const [showLivePreview, setShowLivePreview] = useState(false);

  const [selectedAdminId, setSelectedAdminId] = useState(
    () => searchParams.get("adminId") || ""
  );
  const [pendingSwitchAdmin, setPendingSwitchAdmin] = useState(null);

  const [editDistricts, setEditDistricts] = useState([]);
  const [editPermissions, setEditPermissions] = useState(
    buildFullDistrictAdminPermissions
  );
  const [editStatus, setEditStatus] = useState("Active");
  const [editPreset, setEditPreset] = useState("custom");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [districtError, setDistrictError] = useState("");

  useEffect(() => {
    if (authInitialized && !isOwner) {
      navigate("/access-denied", { replace: true });
    }
  }, [authInitialized, isOwner, navigate]);

  const hydrateEditorFromAdmin = useCallback((adminUser) => {
    if (!adminUser) return;
    const idStr = String(adminUser._id);
    const normalized = adminUser.adminPermissions
      ? normalizeAdminPermissions(adminUser.adminPermissions)
      : buildFullDistrictAdminPermissions();
    setSelectedAdminId(idStr);
    setEditDistricts(extractDistrictIds(adminUser));
    setEditPermissions(normalized);
    setEditStatus(adminUser.status || "Active");
    setEditPreset(detectMatchingAdminPreset(normalized));
    setSaveError("");
    setDistrictError("");
  }, []);

  const fetchData = useCallback(
    async (preferredAdminId = "") => {
      setLoading(true);
      setLoadError("");
      const [usersRes, distRes, catRes] = await Promise.all([
        listPrivilegedUsers(),
        listDistricts(),
        getAdminAccessCatalog(),
      ]);

      if (usersRes.error) {
        setLoadError(usersRes.error);
        setUsers([]);
      } else {
        const list = Array.isArray(usersRes.data?.result) ? usersRes.data.result : [];
        setUsers(list);
        const adminsList = list.filter((u) => u.role === "Admin");
        if (adminsList.length > 0) {
          const targetId =
            preferredAdminId || searchParams.get("adminId") || "";
          const match = adminsList.find((a) => String(a._id) === String(targetId));
          hydrateEditorFromAdmin(match || adminsList[0]);
        } else {
          setSelectedAdminId("");
        }
      }

      const rawDistricts =
        distRes?.data?.result ||
        distRes?.data?.districts ||
        distRes?.data ||
        [];
      setDistricts(Array.isArray(rawDistricts) ? rawDistricts : []);
      if (catRes?.data?.result) {
        setCatalog(catRes.data.result);
      }
      setLoading(false);
    },
    [hydrateEditorFromAdmin, searchParams]
  );

  useEffect(() => {
    if (isOwner) {
      fetchData(searchParams.get("adminId") || "");
    }
    // Initial fetch runs when Owner becomes active; manual refresh passes current selection
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner]);

  const admins = useMemo(
    () => users.filter((u) => u.role === "Admin"),
    [users]
  );
  const owners = useMemo(
    () => users.filter((u) => u.role === "Owner"),
    [users]
  );
  const selectedAdmin = useMemo(
    () => admins.find((a) => String(a._id) === String(selectedAdminId)) || null,
    [admins, selectedAdminId]
  );
  const otherAdmins = useMemo(
    () => admins.filter((a) => String(a._id) !== String(selectedAdminId)),
    [admins, selectedAdminId]
  );

  const { isDirty, summaryParts } = useMemo(
    () => computeAccessDiff(selectedAdmin, editDistricts, editPermissions, editStatus),
    [selectedAdmin, editDistricts, editPermissions, editStatus]
  );

  useAdminLiveSync(
    [ADMIN_ACCESS_EVENT],
    () => {
      if (!isOwner || isDirty) return;
      fetchData(selectedAdminId);
    },
    { debounceMs: 450, enabled: Boolean(isOwner) }
  );

  const attentionAdminsCount = useMemo(
    () =>
      admins.filter(
        (a) =>
          (a.assignedDistricts || []).length === 0 ||
          countEnabledModules(a.adminPermissions) === 0 ||
          a.status !== "Active"
      ).length,
    [admins]
  );

  const filteredAdmins = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return admins.filter((a) => {
      const hasDistricts = Array.isArray(a.assignedDistricts) && a.assignedDistricts.length > 0;
      const modCount = countEnabledModules(a.adminPermissions);
      const isActive = (a.status || "Active") === "Active";

      if (rosterFilter === "active" && (!isActive || !hasDistricts)) return false;
      if (rosterFilter === "attention" && isActive && hasDistricts && modCount > 0) return false;

      if (!q) return true;
      const name = `${a.fname || ""} ${a.lname || ""}`.trim().toLowerCase();
      const mobile = String(a.mobileNumber || "").toLowerCase();
      const distText = (a.assignedDistricts || [])
        .map((d) => String(d?.name || d?.city || d || ""))
        .join(" ")
        .toLowerCase();
      return name.includes(q) || mobile.includes(q) || distText.includes(q);
    });
  }, [admins, adminSearch, rosterFilter]);

  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const selectAdminSafely = (admin) => {
    if (!admin || String(admin._id) === String(selectedAdminId)) return;
    if (isDirty) {
      setPendingSwitchAdmin(admin);
      return;
    }
    hydrateEditorFromAdmin(admin);
    setSearchParams({ adminId: String(admin._id) }, { replace: true });
  };

  const confirmDiscardAndSwitch = () => {
    if (!pendingSwitchAdmin) return;
    const target = pendingSwitchAdmin;
    setPendingSwitchAdmin(null);
    hydrateEditorFromAdmin(target);
    setSearchParams({ adminId: String(target._id) }, { replace: true });
  };

  const handleCopyFromAdmin = (sourceAdmin) => {
    if (!sourceAdmin) return;
    const copied = sourceAdmin.adminPermissions
      ? normalizeAdminPermissions(sourceAdmin.adminPermissions)
      : buildFullDistrictAdminPermissions();
    setEditPermissions(copied);
    setEditPreset(detectMatchingAdminPreset(copied));
    toast({
      title: "Permissions copied",
      description: `Copied screen & action rules from ${
        `${sourceAdmin.fname || ""} ${sourceAdmin.lname || ""}`.trim() || sourceAdmin.mobileNumber
      }. Click Save Permissions to apply.`,
      status: "info",
      duration: 2800,
      isClosable: true,
    });
  };

  const modulesMeta = catalog?.modules || ADMIN_PERMISSION_MODULES;
  const ownerOnlyMeta = catalog?.ownerOnlyModules || OWNER_ONLY_MODULES;

  const previewDistrictNames = useMemo(() => {
    const map = new Map(
      (districts || []).map((d) => [
        String(d._id || d.id),
        d.name || d.districtName || d.city || String(d._id || d.id),
      ])
    );
    return (editDistricts || []).map((id) => map.get(String(id)) || String(id));
  }, [districts, editDistricts]);

  const previewEnabledModules = useMemo(() => {
    const norm = normalizeAdminPermissions(editPermissions);
    return modulesMeta.filter((m) => norm[m.key]?.enabled);
  }, [editPermissions, modulesMeta]);

  const selectedPresetMeta = ADMIN_PRESETS[editPreset] || ADMIN_PRESETS.custom;

  const handleSavePermissions = async () => {
    if (!selectedAdmin) return;
    if (editDistricts.length === 0) {
      setDistrictError("Assign at least one operational district to this Admin.");
      return;
    }
    setDistrictError("");
    setSaveError("");
    setSaving(true);

    const { error, code } = await updatePrivilegedUserAccess(selectedAdmin._id, {
      assignedDistricts: editDistricts,
      adminPermissions: normalizeAdminPermissions(editPermissions),
      status: editStatus,
    });

    if (error) {
      if (code === "DISTRICT_ASSIGNMENT_REQUIRED") {
        setDistrictError(error);
      }
      setSaveError(error);
      setSaving(false);
      return;
    }

    toast({
      title: "Admin permissions updated",
      description: `Updated district assignment and screen access for ${
        selectedAdmin.fname || selectedAdmin.mobileNumber
      }.`,
      status: "success",
      duration: 3000,
      isClosable: true,
    });
    setSaving(false);
    fetchData(String(selectedAdmin._id));
  };

  if (!authInitialized || !isOwner) {
    return <PageSkeleton type="form" />;
  }

  return (
    <Box pt={0}>
      {/* Header */}
      <Flex
        justify="space-between"
        align={{ base: "flex-start", md: "center" }}
        direction={{ base: "column", md: "row" }}
        gap={4}
        mb={5}
      >
        <HStack spacing={3}>
          <Flex
            align="center"
            justify="center"
            w="42px"
            h="42px"
            borderRadius="12px"
            bg="teal.50"
            color={BRAND}
            flexShrink={0}
          >
            <FaUserShield size={20} />
          </Flex>
          <Box>
            <Heading size="md" color="gray.800">
              Admin Permissions &amp; District Governance
            </Heading>
            <Text fontSize="xs" color="gray.500">
              Assign operational districts, apply role templates, and control screen access per Admin.
            </Text>
          </Box>
        </HStack>

        <HStack spacing={2}>
          <RefreshButton
            iconOnly
            aria-label="Refresh permissions data"
            onClick={() => fetchData(selectedAdminId)}
            isLoading={loading}
          />
          <Button
            as={RouterLink}
            to="/owner/credentials"
            size="sm"
            bg={BRAND}
            color="white"
            _hover={{ bg: "#006666" }}
          >
            Create / Manage Credentials
          </Button>
        </HStack>
      </Flex>

      {/* Summary Stats */}
      <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4} mb={5}>
        <SharedStatCard
          label="Owner Accounts"
          value={owners.length}
          subtitle="Unrestricted global control"
          icon={FaShieldAlt}
          colorScheme="purple"
        />
        <SharedStatCard
          label="District Admins"
          value={admins.length}
          subtitle={
            attentionAdminsCount > 0
              ? `${attentionAdminsCount} need district or screen review`
              : `${admins.filter((a) => (a.assignedDistricts || []).length > 0).length} active with districts`
          }
          icon={FaUserShield}
          colorScheme={attentionAdminsCount > 0 ? "orange" : "teal"}
        />
        <SharedStatCard
          label="Operational Districts"
          value={districts.length}
          subtitle="Available for Admin scoping"
          icon={FaMapMarkedAlt}
          colorScheme="blue"
        />
      </SimpleGrid>

      {loadError && (
        <Box mb={4}>
          <FormErrorSummary
            error={loadError}
            title="Unable to load Admin accounts"
            onRetry={() => fetchData(selectedAdminId)}
          />
        </Box>
      )}

      <Tabs variant="soft-rounded" colorScheme="teal" size="sm" isLazy>
        <TabList mb={4} gap={2} flexWrap="wrap">
          <Tab fontWeight="700" px={4} borderRadius="10px">
            Manage Admin Access ({admins.length})
          </Tab>
          <Tab fontWeight="700" px={4} borderRadius="10px">
            Role Guide: Owner vs. Admin
          </Tab>
        </TabList>

        <TabPanels>
          <TabPanel p={0}>
            {loading ? (
              <PageSkeleton type="form" />
            ) : admins.length === 0 ? (
              <Card mb={6}>
                <CardBody>
                  <Center py={10}>
                    <VStack spacing={3}>
                      <Text fontWeight="700" color="gray.700">
                        No Admin accounts found yet
                      </Text>
                      <Text fontSize="xs" color="gray.500" textAlign="center" maxW="420px">
                        Create an Admin credential first and assign one or more districts with screen access presets.
                      </Text>
                      <Button
                        as={RouterLink}
                        to="/owner/credentials"
                        size="sm"
                        colorScheme="teal"
                      >
                        Go to Credentials Management
                      </Button>
                    </VStack>
                  </Center>
                </CardBody>
              </Card>
            ) : (
              <SimpleGrid columns={{ base: 1, xl: 3 }} spacing={6} mb={6} alignItems="start">
                {/* Left column: Searchable Semantic Admin Roster */}
                <Card>
                  <CardHeader pb={2}>
                    <Flex justify="space-between" align="center" mb={2}>
                      <Heading size="sm" color="gray.700">
                        Admin Team ({admins.length})
                      </Heading>
                      {attentionAdminsCount > 0 && (
                        <Badge colorScheme="orange" borderRadius="full" fontSize="2xs">
                          {attentionAdminsCount} needs attention
                        </Badge>
                      )}
                    </Flex>

                    <Box role="search" aria-label="Filter Admin roster" mb={2.5}>
                      <InputGroup size="sm">
                        <InputLeftElement pointerEvents="none">
                          <SearchIcon color="gray.400" boxSize={3} />
                        </InputLeftElement>
                        <Input
                          type="search"
                          name="adminRosterSearch"
                          value={adminSearch}
                          onChange={(e) => setAdminSearch(e.target.value)}
                          placeholder="Search name, phone, or district…"
                          aria-label="Filter Admin roster"
                          borderRadius="8px"
                          bg="gray.50"
                          spellCheck={false}
                        />
                        {adminSearch && (
                          <InputRightElement>
                            <IconButton
                              type="button"
                              size="xs"
                              variant="ghost"
                              aria-label="Clear Admin search"
                              icon={<CloseIcon boxSize={2.5} />}
                              onClick={() => setAdminSearch("")}
                            />
                          </InputRightElement>
                        )}
                      </InputGroup>
                    </Box>

                    <HStack spacing={1.5} flexWrap="wrap">
                      {[
                        { id: "all", label: `All (${admins.length})` },
                        { id: "active", label: "Ready" },
                        {
                          id: "attention",
                          label: `Needs setup (${attentionAdminsCount})`,
                        },
                      ].map((tab) => (
                        <Button
                          key={tab.id}
                          type="button"
                          size="xs"
                          variant={rosterFilter === tab.id ? "solid" : "outline"}
                          colorScheme={
                            rosterFilter === tab.id
                              ? tab.id === "attention"
                                ? "orange"
                                : "teal"
                              : "gray"
                          }
                          borderRadius="full"
                          onClick={() => setRosterFilter(tab.id)}
                        >
                          {tab.label}
                        </Button>
                      ))}
                    </HStack>
                  </CardHeader>

                  <CardBody pt={2}>
                    {filteredAdmins.length === 0 ? (
                      <VStack py={6} spacing={2}>
                        <Text fontSize="xs" color="gray.500" textAlign="center">
                          No Admins match the current filter.
                        </Text>
                        <Button
                          type="button"
                          size="xs"
                          variant="link"
                          colorScheme="teal"
                          onClick={() => {
                            setAdminSearch("");
                            setRosterFilter("all");
                          }}
                        >
                          Show all Admins
                        </Button>
                      </VStack>
                    ) : (
                      <VStack spacing={2.5} align="stretch" maxH="640px" overflowY="auto" pr={0.5}>
                        {filteredAdmins.map((admin) => {
                          const isSelected = String(admin._id) === String(selectedAdminId);
                          const adminName =
                            `${admin.fname || ""} ${admin.lname || ""}`.trim() ||
                            "Unnamed Admin";
                          const dists = Array.isArray(admin.assignedDistricts)
                            ? admin.assignedDistricts
                            : [];
                          const modCount = countEnabledModules(admin.adminPermissions);
                          const matchedKey = detectMatchingAdminPreset(admin.adminPermissions);
                          const matchedLabel =
                            matchedKey !== "custom"
                              ? ADMIN_PRESETS[matchedKey]?.label
                              : `${modCount}/${ADMIN_MODULE_KEYS.length} screens`;

                          return (
                            <Box
                              key={admin._id}
                              as="button"
                              type="button"
                              w="full"
                              textAlign="left"
                              p={3}
                              borderRadius="12px"
                              border="1.5px solid"
                              borderColor={isSelected ? "teal.500" : "gray.200"}
                              bg={isSelected ? "teal.50" : "white"}
                              aria-pressed={isSelected}
                              _hover={{ borderColor: "teal.300" }}
                              _focusVisible={{
                                outline: "2px solid #008080",
                                outlineOffset: "2px",
                              }}
                              transition="border-color 0.15s ease, background 0.15s ease"
                              onClick={() => selectAdminSafely(admin)}
                            >
                              <Flex justify="space-between" align="center" mb={1.5} gap={2}>
                                <HStack spacing={2.5} minW={0}>
                                  <Avatar
                                    size="xs"
                                    name={adminName}
                                    bg={isSelected ? "teal.600" : "gray.500"}
                                    color="white"
                                  />
                                  <Box minW={0}>
                                    <Text fontSize="xs" fontWeight="800" color="gray.800" noOfLines={1}>
                                      {adminName}
                                    </Text>
                                    <Text
                                      fontSize="2xs"
                                      color="gray.500"
                                      fontFamily="mono"
                                      sx={{ fontVariantNumeric: "tabular-nums" }}
                                    >
                                      {admin.mobileNumber}
                                    </Text>
                                  </Box>
                                </HStack>
                                <StatusBadge
                                  colorScheme={admin.status === "Active" ? "green" : "gray"}
                                  label={admin.status || "Active"}
                                  variant="subtle"
                                />
                              </Flex>

                              <Wrap spacing={1}>
                                <WrapItem>
                                  <Badge
                                    colorScheme={matchedKey === "full_district" ? "purple" : "blue"}
                                    variant="subtle"
                                    fontSize="2xs"
                                    borderRadius="full"
                                  >
                                    {matchedLabel}
                                  </Badge>
                                </WrapItem>
                                {dists.length === 0 ? (
                                  <WrapItem>
                                    <Badge colorScheme="orange" fontSize="2xs" borderRadius="full">
                                      No District
                                    </Badge>
                                  </WrapItem>
                                ) : (
                                  <>
                                    {dists.slice(0, 2).map((d) => (
                                      <WrapItem key={String(d._id || d)}>
                                        <Badge colorScheme="teal" fontSize="2xs" borderRadius="full">
                                          {d.name || d.city || String(d)}
                                        </Badge>
                                      </WrapItem>
                                    ))}
                                    {dists.length > 2 && (
                                      <WrapItem>
                                        <Badge colorScheme="gray" fontSize="2xs" borderRadius="full">
                                          +{dists.length - 2} more
                                        </Badge>
                                      </WrapItem>
                                    )}
                                  </>
                                )}
                              </Wrap>
                            </Box>
                          );
                        })}
                      </VStack>
                    )}
                  </CardBody>
                </Card>

                {/* Right 2 columns: Live District & Permission Editor */}
                <Box gridColumn={{ xl: "span 2" }}>
                  <Card>
                    <CardHeader pb={3}>
                      <Flex
                        justify="space-between"
                        align={{ base: "flex-start", sm: "center" }}
                        direction={{ base: "column", sm: "row" }}
                        gap={3}
                      >
                        <Box>
                          <HStack spacing={2} flexWrap="wrap">
                            <Heading size="sm" color="gray.800">
                              {selectedAdmin
                                ? `${selectedAdmin.fname || ""} ${selectedAdmin.lname || ""}`.trim() ||
                                  selectedAdmin.mobileNumber
                                : "Select an Admin"}
                            </Heading>
                            {selectedAdmin && (
                              <Badge colorScheme="teal" variant="subtle" fontSize="2xs" borderRadius="full">
                                {selectedPresetMeta.label}
                              </Badge>
                            )}
                            <Box aria-live="polite">
                              {isDirty ? (
                                <Badge colorScheme="orange" borderRadius="full" fontSize="2xs" px={2}>
                                  Unsaved: {summaryParts.join(" · ")}
                                </Badge>
                              ) : selectedAdmin ? (
                                <Badge colorScheme="green" variant="subtle" borderRadius="full" fontSize="2xs" px={2}>
                                  Synced
                                </Badge>
                              ) : null}
                            </Box>
                          </HStack>
                          <Text fontSize="xs" color="gray.500" mt={0.5}>
                            Changes apply immediately to the Admin&apos;s active session via live sync.
                          </Text>
                        </Box>

                        {selectedAdmin && (
                          <HStack spacing={2} flexWrap="wrap">
                            {otherAdmins.length > 0 && (
                              <Menu placement="bottom-end" isLazy>
                                <MenuButton
                                  as={Button}
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  leftIcon={<Icon as={FaCopy} boxSize={3} />}
                                  rightIcon={<ChevronDownIcon />}
                                  mt={{ base: 0, sm: 4 }}
                                >
                                  Copy from Admin
                                </MenuButton>
                                <MenuList fontSize="xs" shadow="lg" maxH="240px" overflowY="auto">
                                  {otherAdmins.map((other) => {
                                    const otherName =
                                      `${other.fname || ""} ${other.lname || ""}`.trim() ||
                                      other.mobileNumber;
                                    const otherCount = countEnabledModules(other.adminPermissions);
                                    return (
                                      <MenuItem
                                        key={other._id}
                                        icon={<CopyIcon />}
                                        onClick={() => handleCopyFromAdmin(other)}
                                      >
                                        {otherName} ({otherCount} screens)
                                      </MenuItem>
                                    );
                                  })}
                                </MenuList>
                              </Menu>
                            )}

                            <FormControl maxW="125px">
                              <FormLabel htmlFor="gov-admin-status" fontSize="2xs" mb={0.5} color="gray.500">
                                Status
                              </FormLabel>
                              <Select
                                id="gov-admin-status"
                                name="adminStatus"
                                size="xs"
                                borderRadius="6px"
                                value={editStatus}
                                onChange={(e) => setEditStatus(e.target.value)}
                              >
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                                <option value="Blocked">Blocked</option>
                              </Select>
                            </FormControl>

                            {isDirty && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                mt={{ base: 0, sm: 4 }}
                                onClick={() => hydrateEditorFromAdmin(selectedAdmin)}
                                isDisabled={saving}
                              >
                                Reset
                              </Button>
                            )}

                            <Button
                              type="button"
                              size="sm"
                              mt={{ base: 0, sm: 4 }}
                              bg={BRAND}
                              color="white"
                              _hover={{ bg: "#006666" }}
                              leftIcon={<CheckCircleIcon />}
                              isLoading={saving}
                              loadingText="Saving…"
                              isDisabled={!isDirty}
                              onClick={handleSavePermissions}
                            >
                              Save Permissions
                            </Button>
                          </HStack>
                        )}
                      </Flex>

                      {/* Inline Collapsible Admin Sidebar Preview */}
                      {selectedAdmin && (
                        <Box
                          mt={3}
                          p={3}
                          borderRadius="10px"
                          bg="gray.50"
                          border="1px solid"
                          borderColor="gray.200"
                        >
                          <Flex justify="space-between" align="center" gap={2} flexWrap="wrap">
                            <HStack spacing={2}>
                              <Icon as={FaEye} color={BRAND} boxSize={3.5} />
                              <Text fontSize="xs" fontWeight="700" color="gray.700">
                                Admin View Preview: {previewDistrictNames.length} district
                                {previewDistrictNames.length === 1 ? "" : "s"} ·{" "}
                                {previewEnabledModules.length}/{modulesMeta.length} sidebar screens
                              </Text>
                            </HStack>
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              rightIcon={showLivePreview ? <ChevronUpIcon /> : <ChevronDownIcon />}
                              onClick={() => setShowLivePreview((prev) => !prev)}
                            >
                              {showLivePreview ? "Hide preview" : "Inspect preview"}
                            </Button>
                          </Flex>

                          <Collapse in={showLivePreview} animateOpacity>
                            <VStack align="stretch" spacing={2} mt={2.5} pt={2.5} borderTop="1px solid" borderColor="gray.200">
                              <Box>
                                <Text fontSize="2xs" fontWeight="700" color="gray.600" mb={1}>
                                  Districts Scoped:
                                </Text>
                                {previewDistrictNames.length > 0 ? (
                                  <Wrap spacing={1}>
                                    {previewDistrictNames.map((name, i) => (
                                      <WrapItem key={`${name}-${i}`}>
                                        <Badge colorScheme="teal" fontSize="2xs" borderRadius="full">
                                          {name}
                                        </Badge>
                                      </WrapItem>
                                    ))}
                                  </Wrap>
                                ) : (
                                  <Badge colorScheme="orange" fontSize="2xs">
                                    None (Admin blocked until 1+ district assigned)
                                  </Badge>
                                )}
                              </Box>
                              <Box>
                                <Text fontSize="2xs" fontWeight="700" color="gray.600" mb={1}>
                                  Sidebar Navigation Visible to This Admin:
                                </Text>
                                {previewEnabledModules.length > 0 ? (
                                  <Wrap spacing={1}>
                                    {previewEnabledModules.map((mod) => (
                                      <WrapItem key={mod.key}>
                                        <Badge colorScheme="blue" variant="subtle" fontSize="2xs">
                                          {mod.label}
                                        </Badge>
                                      </WrapItem>
                                    ))}
                                  </Wrap>
                                ) : (
                                  <Text fontSize="2xs" color="gray.500">
                                    Only Profile page accessible (enable at least 1 screen below).
                                  </Text>
                                )}
                              </Box>
                            </VStack>
                          </Collapse>
                        </Box>
                      )}
                    </CardHeader>

                    <CardBody pt={2}>
                      {saveError && (
                        <Box mb={4}>
                          <FormErrorSummary error={saveError} title="Failed to save permissions" />
                        </Box>
                      )}

                      {selectedAdmin ? (
                        <>
                          <AdminAccessEditor
                            districts={districts}
                            assignedDistricts={editDistricts}
                            onChangeDistricts={(next) => {
                              setEditDistricts(next);
                              setDistrictError("");
                            }}
                            adminPermissions={editPermissions}
                            onChangePermissions={setEditPermissions}
                            preset={editPreset}
                            onPresetChange={setEditPreset}
                            districtError={districtError}
                            modulesMeta={modulesMeta}
                            ownerOnlyMeta={ownerOnlyMeta}
                          />

                          {/* Sticky Bottom Action Bar when changes are pending */}
                          {isDirty && (
                            <Flex
                              position="sticky"
                              bottom={2}
                              zIndex={5}
                              mt={4}
                              p={3}
                              bg="white"
                              borderRadius="12px"
                              border="1px solid"
                              borderColor="teal.300"
                              boxShadow="lg"
                              justify="space-between"
                              align="center"
                              wrap="wrap"
                              gap={2}
                            >
                              <Text fontSize="xs" fontWeight="700" color="teal.900">
                                Pending changes: {summaryParts.join(" · ")}
                              </Text>
                              <HStack spacing={2}>
                                <Button
                                  type="button"
                                  size="xs"
                                  variant="outline"
                                  onClick={() => hydrateEditorFromAdmin(selectedAdmin)}
                                  isDisabled={saving}
                                >
                                  Discard
                                </Button>
                                <Button
                                  type="button"
                                  size="xs"
                                  bg={BRAND}
                                  color="white"
                                  _hover={{ bg: "#006666" }}
                                  leftIcon={<CheckCircleIcon />}
                                  isLoading={saving}
                                  loadingText="Saving…"
                                  onClick={handleSavePermissions}
                                >
                                  Save Permissions
                                </Button>
                              </HStack>
                            </Flex>
                          )}
                        </>
                      ) : (
                        <Alert status="info" borderRadius="10px">
                          <AlertIcon />
                          <Text fontSize="sm">Select an Admin from the left list to edit district assignments and permissions.</Text>
                        </Alert>
                      )}
                    </CardBody>
                  </Card>
                </Box>
              </SimpleGrid>
            )}
          </TabPanel>

          <TabPanel p={0}>
            {/* Owner vs Admin Governance Reference Table (Desktop) + Cards (Mobile) */}
            <Card>
              <CardHeader pb={2}>
                <Heading size="sm" color="gray.800">
                  Role Boundary Reference: Owner vs. District Admin
                </Heading>
                <Text fontSize="xs" color="gray.500">
                  Owner retains global control over finance, payouts, pricing catalog, credentials, and top-level districts.
                </Text>
              </CardHeader>
              <CardBody pt={2}>
                <Box display={{ base: "none", md: "block" }}>
                  <TableContainer border="1px solid" borderColor="gray.100" borderRadius="12px">
                    <Table size="sm">
                      <Thead bg="gray.50">
                        <Tr>
                          <Th scope="col">Operational Area</Th>
                          <Th scope="col">Owner (Unrestricted)</Th>
                          <Th scope="col">District Admin (Scoped by Assigned District)</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {CAPABILITY_MATRIX.map((row) => (
                          <Tr key={row.area}>
                            <Td fontWeight="700" fontSize="xs" color="gray.800">
                              {row.area}
                            </Td>
                            <Td fontSize="xs" color="purple.700">
                              {row.owner}
                            </Td>
                            <Td fontSize="xs" color="gray.700">
                              {row.admin}
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </TableContainer>
                </Box>

                <VStack display={{ base: "flex", md: "none" }} spacing={2.5} align="stretch">
                  {CAPABILITY_MATRIX.map((row) => (
                    <Box
                      key={row.area}
                      p={3}
                      borderRadius="10px"
                      border="1px solid"
                      borderColor="gray.200"
                      bg="gray.50"
                    >
                      <Text fontSize="xs" fontWeight="800" color="gray.800" mb={1.5}>
                        {row.area}
                      </Text>
                      <Text fontSize="2xs" color="purple.700" mb={1}>
                        <strong>Owner:</strong> {row.owner}
                      </Text>
                      <Text fontSize="2xs" color="gray.700">
                        <strong>Admin:</strong> {row.admin}
                      </Text>
                    </Box>
                  ))}
                </VStack>
              </CardBody>
            </Card>
          </TabPanel>
        </TabPanels>
      </Tabs>

      <ConfirmActionModal
        isOpen={Boolean(pendingSwitchAdmin)}
        onClose={() => setPendingSwitchAdmin(null)}
        onConfirm={confirmDiscardAndSwitch}
        title="Discard Unsaved Permission Changes?"
        description={`You have unsaved changes (${summaryParts.join(", ")}) for ${
          selectedAdmin?.fname || selectedAdmin?.mobileNumber || "this Admin"
        }. Switching now will discard them.`}
        confirmText="Discard & Switch"
        cancelText="Keep Editing"
        confirmColorScheme="orange"
      />
    </Box>
  );
}
