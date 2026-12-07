import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Badge,
  Box,
  Button,
  Center,
  Flex,
  FormControl,
  FormErrorMessage,
  FormLabel,
  HStack,
  Heading,
  IconButton,
  Input,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  Select,
  SimpleGrid,
  Stack,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Textarea,
  Th,
  Thead,
  Tr,
  VStack,
  Wrap,
  WrapItem,
} from "@chakra-ui/react";
import {
  AddIcon,
  ArrowBackIcon,
  ArrowForwardIcon,
  CloseIcon,
  EditIcon,
  SearchIcon,
  ViewIcon,
  ViewOffIcon,
} from "@chakra-ui/icons";
import { FaUserShield } from "react-icons/fa";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import Card from "components/Card/Card.js";
import CardBody from "components/Card/CardBody.js";
import AppModal from "components/common/AppModal";
import RefreshButton from "components/common/RefreshButton";
import StatusBadge from "components/common/StatusBadge";
import AdminAccessEditor from "components/AdminAccess/AdminAccessEditor";
import { PageSkeleton, TableSkeleton } from "components/common";
import FormErrorSummary from "components/feedback/FormErrorSummary";
import { useAppToast } from "components/feedback";
import { useAppDispatch, useAppSelector } from "store/hooks";
import {
  logout,
  selectAuthInitialized,
  selectIsOwner,
  selectUser,
} from "store/slices/authSlice";
import {
  changePrivilegedUserRole,
  createPrivilegedUser,
  listPrivilegedUsers,
  updatePrivilegedUserAccess,
} from "api/adminUsers";
import { listDistricts } from "api/districts";
import { ADMIN_ACCESS_EVENT } from "hooks/useAdminSocket";
import { useAdminLiveSync } from "hooks/useAdminLiveSync";
import {
  ADMIN_MODULE_KEYS,
  ADMIN_PRESETS,
  buildFullDistrictAdminPermissions,
  countEnabledModules,
  detectMatchingAdminPreset,
  normalizeAdminPermissions,
} from "config/accessPolicy";

const BRAND = "#008080";
const createEmptyForm = () => ({
  role: "Admin",
  fname: "",
  lname: "",
  identifier: "",
  email: "",
  password: "",
  confirmPassword: "",
  assignedDistricts: [],
  adminPermissions: buildFullDistrictAdminPermissions(),
});

const normalizeMobile = (value) =>
  (value || "").toString().replace(/[\s-]/g, "");

const validateMobile = (value) =>
  /^(?:\+91)?[6-9]\d{9}$/.test(normalizeMobile(value));

const validateEmail = (value) => /^\S+@\S+\.\S+$/.test((value || "").trim());

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString();
};

const roleBadgeProps = (role) =>
  role === "Owner"
    ? { colorScheme: "purple", variant: "subtle" }
    : { colorScheme: "blue", variant: "subtle" };

export default function CredentialManagement() {
  const toast = useAppToast();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isOwner = useAppSelector(selectIsOwner);
  const currentUser = useAppSelector(selectUser);
  const currentUserId =
    currentUser?._id || currentUser?.id || currentUser?.userId || "";

  const [users, setUsers] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  // Create Wizard Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [createStep, setCreateStep] = useState(1);
  const [form, setForm] = useState(createEmptyForm);
  const [createPreset, setCreatePreset] = useState("full_district");
  const [formErrors, setFormErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [creating, setCreating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const fnameRef = useRef(null);
  const identifierRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const confirmPasswordRef = useRef(null);

  // Role Change Modal State
  const [roleTarget, setRoleTarget] = useState(null);
  const [nextRole, setNextRole] = useState("Admin");
  const [roleReason, setRoleReason] = useState("");
  const [roleDistricts, setRoleDistricts] = useState([]);
  const [rolePerms, setRolePerms] = useState(buildFullDistrictAdminPermissions);
  const [roleErrors, setRoleErrors] = useState({});
  const [roleError, setRoleError] = useState("");
  const [roleSaving, setRoleSaving] = useState(false);

  // Edit Access Modal State
  const [accessTarget, setAccessTarget] = useState(null);
  const [accessDistricts, setAccessDistricts] = useState([]);
  const [accessPerms, setAccessPerms] = useState(buildFullDistrictAdminPermissions);
  const [accessStatus, setAccessStatus] = useState("Active");
  const [accessPreset, setAccessPreset] = useState("custom");
  const [accessError, setAccessError] = useState("");
  const [accessErrors, setAccessErrors] = useState({});
  const [accessSaving, setAccessSaving] = useState(false);

  useEffect(() => {
    if (authInitialized && !isOwner) {
      navigate("/access-denied", { replace: true });
    }
  }, [authInitialized, isOwner, navigate]);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const [usersRes, distRes] = await Promise.all([
      listPrivilegedUsers(),
      listDistricts(),
    ]);
    if (usersRes.error) {
      setLoadError(usersRes.error);
      setUsers([]);
    } else {
      setUsers(Array.isArray(usersRes.data?.result) ? usersRes.data.result : []);
    }
    const rawDistricts =
      distRes?.data?.result ||
      distRes?.data?.districts ||
      distRes?.data ||
      [];
    setDistricts(Array.isArray(rawDistricts) ? rawDistricts : []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isOwner) fetchUsers();
  }, [fetchUsers, isOwner]);

  useAdminLiveSync(
    [ADMIN_ACCESS_EVENT],
    () => {
      if (isOwner) fetchUsers();
    },
    { debounceMs: 450, enabled: Boolean(isOwner) }
  );

  const counts = useMemo(
    () => ({
      total: users.length,
      owners: users.filter((u) => u.role === "Owner").length,
      admins: users.filter((u) => u.role === "Admin").length,
      unassigned: users.filter(
        (u) =>
          u.role === "Admin" &&
          (!Array.isArray(u.assignedDistricts) || u.assignedDistricts.length === 0)
      ).length,
    }),
    [users]
  );

  const activeOwners = useMemo(
    () =>
      users.filter(
        (user) => user.role === "Owner" && user.status === "Active"
      ).length,
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === "Owner" && u.role !== "Owner") return false;
      if (roleFilter === "Admin" && u.role !== "Admin") return false;
      if (
        roleFilter === "unassigned" &&
        (u.role !== "Admin" ||
          (Array.isArray(u.assignedDistricts) && u.assignedDistricts.length > 0))
      ) {
        return false;
      }
      if (!q) return true;
      const name = `${u.fname || ""} ${u.lname || ""}`.trim().toLowerCase();
      const mobile = String(u.mobileNumber || "").toLowerCase();
      const email = String(u.email || "").toLowerCase();
      const distNames = Array.isArray(u.assignedDistricts)
        ? u.assignedDistricts
            .map((d) => String(d?.name || d?.city || d || ""))
            .join(" ")
            .toLowerCase()
        : "";
      return (
        name.includes(q) ||
        mobile.includes(q) ||
        email.includes(q) ||
        distNames.includes(q)
      );
    });
  }, [users, searchQuery, roleFilter]);

  const updateForm = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormErrors((prev) => ({ ...prev, [field]: "" }));
    setFormError("");
  };

  const openCreate = (role = "Admin") => {
    setForm({ ...createEmptyForm(), role });
    setCreatePreset("full_district");
    setCreateStep(1);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setFormErrors({});
    setFormError("");
    setCreateOpen(true);
  };

  const closeCreate = () => {
    if (creating) return;
    setCreateOpen(false);
    setFormError("");
    setFormErrors({});
  };

  const focusFirstIdentityError = (errors) => {
    if (errors.fname && fnameRef.current) fnameRef.current.focus();
    else if (errors.identifier && identifierRef.current) identifierRef.current.focus();
    else if (errors.email && emailRef.current) emailRef.current.focus();
    else if (errors.password && passwordRef.current) passwordRef.current.focus();
    else if (errors.confirmPassword && confirmPasswordRef.current) confirmPasswordRef.current.focus();
  };

  const validateIdentityStep = () => {
    const errors = {};
    const fname = form.fname.trim();
    const identifier = form.identifier.trim();
    const email = form.email.trim();

    if (!fname) errors.fname = "First name is required.";
    if (!identifier) {
      errors.identifier = "Mobile number is required.";
    } else if (!validateMobile(identifier)) {
      errors.identifier = "Enter a valid 10-digit Indian mobile number.";
    }
    if (email && !validateEmail(email)) {
      errors.email = "Enter a valid email address.";
    }
    if (!form.password) {
      errors.password = "Password is required.";
    } else if (form.password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    } else if (form.password.length > 128) {
      errors.password = "Password must not exceed 128 characters.";
    }
    if (form.confirmPassword !== form.password) {
      errors.confirmPassword = "Passwords do not match.";
    }

    setFormErrors((prev) => ({ ...prev, ...errors }));
    if (Object.keys(errors).length > 0) {
      focusFirstIdentityError(errors);
      return false;
    }
    return true;
  };

  const handleNextStep = () => {
    setFormError("");
    if (!validateIdentityStep()) return;
    setCreateStep(2);
  };

  const submitCreate = async (e) => {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    setFormError("");

    if (form.role === "Admin" && createStep === 1) {
      handleNextStep();
      return;
    }

    if (!validateIdentityStep()) {
      setCreateStep(1);
      return;
    }

    if (
      form.role === "Admin" &&
      (!form.assignedDistricts || form.assignedDistricts.length === 0)
    ) {
      setFormErrors((prev) => ({
        ...prev,
        assignedDistricts: "Assign at least one operational district to this Admin.",
      }));
      return;
    }

    setCreating(true);
    const payload = {
      role: form.role,
      fname: form.fname.trim(),
      lname: form.lname.trim(),
      identifier: form.identifier.trim(),
      email: form.email.trim(),
      password: form.password,
      ...(form.role === "Admin"
        ? {
            assignedDistricts: form.assignedDistricts,
            adminPermissions: normalizeAdminPermissions(form.adminPermissions),
          }
        : {}),
    };
    if (!payload.lname) delete payload.lname;
    if (!payload.email) delete payload.email;

    const { data, error, fieldErrors, code } =
      await createPrivilegedUser(payload);

    if (error) {
      const serverFieldErrors = { ...(fieldErrors || {}) };
      let shouldJumpStep1 = false;
      if (
        code === "MOBILE_ALREADY_EXISTS" ||
        code === "INVALID_MOBILE_NUMBER"
      ) {
        serverFieldErrors.identifier = error;
        shouldJumpStep1 = true;
      } else if (code === "EMAIL_ALREADY_EXISTS" || code === "INVALID_EMAIL") {
        serverFieldErrors.email = error;
        shouldJumpStep1 = true;
      } else if (code === "DISTRICT_ASSIGNMENT_REQUIRED") {
        serverFieldErrors.assignedDistricts = error;
      }
      setFormErrors((prev) => ({ ...prev, ...serverFieldErrors }));
      setFormError(error);
      if (shouldJumpStep1) setCreateStep(1);
      setCreating(false);
      return;
    }

    toast({
      title: "Credential created",
      description: `${data?.result?.role || form.role} account created successfully.`,
      status: "success",
      duration: 3000,
      isClosable: true,
    });
    setCreating(false);
    setCreateOpen(false);
    setForm(createEmptyForm());
    fetchUsers();
  };

  const openRoleChange = (user) => {
    const next = user.role === "Owner" ? "Admin" : "Owner";
    setRoleTarget(user);
    setNextRole(next);
    setRoleReason("");
    setRoleDistricts(
      Array.isArray(user.assignedDistricts)
        ? user.assignedDistricts.map((d) => String(d._id || d))
        : []
    );
    setRolePerms(
      user.adminPermissions
        ? normalizeAdminPermissions(user.adminPermissions)
        : buildFullDistrictAdminPermissions()
    );
    setRoleErrors({});
    setRoleError("");
  };

  const closeRoleChange = () => {
    if (roleSaving) return;
    setRoleTarget(null);
    setRoleError("");
    setRoleErrors({});
  };

  const submitRoleChange = async () => {
    const errors = {};
    if (!roleTarget) return;
    if (nextRole === roleTarget.role) {
      errors.role = "Choose a different role.";
    }
    if (roleReason.trim().length < 5) {
      errors.reason = "Enter a reason of at least 5 characters.";
    }
    if (nextRole === "Admin" && roleDistricts.length === 0) {
      errors.assignedDistricts =
        "Assign at least one district when changing role to Admin.";
    }
    if (
      roleTarget.role === "Owner" &&
      nextRole !== "Owner" &&
      activeOwners <= 1
    ) {
      errors.role = "The last active Owner cannot be demoted.";
    }

    setRoleErrors(errors);
    setRoleError("");
    if (Object.keys(errors).length > 0) return;

    setRoleSaving(true);
    const { error, fieldErrors, code } = await changePrivilegedUserRole(
      roleTarget._id,
      {
        role: nextRole,
        reason: roleReason.trim(),
        ...(nextRole === "Admin"
          ? {
              assignedDistricts: roleDistricts,
              adminPermissions: normalizeAdminPermissions(rolePerms),
            }
          : {}),
      }
    );

    if (error) {
      const serverFieldErrors = { ...(fieldErrors || {}) };
      if (code === "LAST_ACTIVE_OWNER") serverFieldErrors.role = error;
      if (code === "ROLE_UNCHANGED") serverFieldErrors.role = error;
      setRoleErrors((prev) => ({ ...prev, ...serverFieldErrors }));
      setRoleError(error);
      setRoleSaving(false);
      return;
    }

    const isSelf = currentUserId && roleTarget._id === currentUserId;
    toast({
      title: "Role updated",
      description: `Account role changed to ${nextRole}. Existing sessions were revoked.`,
      status: "success",
      duration: 3500,
      isClosable: true,
    });
    setRoleSaving(false);
    setRoleTarget(null);

    if (isSelf) {
      dispatch(logout());
      navigate("/auth/signin", { replace: true });
      return;
    }

    fetchUsers();
  };

  const openAccessEdit = (user) => {
    setAccessTarget(user);
    setAccessDistricts(
      Array.isArray(user.assignedDistricts)
        ? user.assignedDistricts.map((d) => String(d._id || d))
        : []
    );
    const normalizedPerms = user.adminPermissions
      ? normalizeAdminPermissions(user.adminPermissions)
      : buildFullDistrictAdminPermissions();
    setAccessPerms(normalizedPerms);
    setAccessStatus(user.status || "Active");
    setAccessPreset(detectMatchingAdminPreset(normalizedPerms));
    setAccessError("");
    setAccessErrors({});
  };

  const closeAccessEdit = () => {
    if (accessSaving) return;
    setAccessTarget(null);
    setAccessError("");
    setAccessErrors({});
  };

  const submitAccessEdit = async () => {
    if (!accessTarget) return;
    const errors = {};
    if (accessDistricts.length === 0) {
      errors.assignedDistricts = "Select at least one operational district.";
    }
    setAccessErrors(errors);
    setAccessError("");
    if (Object.keys(errors).length > 0) return;

    setAccessSaving(true);
    const { error, code } = await updatePrivilegedUserAccess(accessTarget._id, {
      assignedDistricts: accessDistricts,
      adminPermissions: normalizeAdminPermissions(accessPerms),
      status: accessStatus,
    });

    if (error) {
      if (code === "DISTRICT_ASSIGNMENT_REQUIRED") {
        setAccessErrors({ assignedDistricts: error });
      }
      setAccessError(error);
      setAccessSaving(false);
      return;
    }

    toast({
      title: "Admin access updated",
      description: `Districts and screen permissions saved for ${
        accessTarget.fname || accessTarget.mobileNumber
      }.`,
      status: "success",
      duration: 3000,
      isClosable: true,
    });
    setAccessSaving(false);
    setAccessTarget(null);
    fetchUsers();
  };

  if (!authInitialized || !isOwner) {
    return <PageSkeleton type="table" statsCount={0} columns={5} rows={6} />;
  }

  const wizardEnabledScreens = countEnabledModules(form.adminPermissions);

  const createModalFooter = (
    <Flex justify="space-between" align="center" w="100%" gap={3}>
      <Box>
        {form.role === "Admin" && createStep === 2 ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            leftIcon={<ArrowBackIcon />}
            onClick={() => setCreateStep(1)}
            isDisabled={creating}
          >
            Back
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={closeCreate}
            isDisabled={creating}
          >
            Cancel
          </Button>
        )}
      </Box>

      <HStack spacing={2}>
        {form.role === "Admin" && createStep === 1 ? (
          <Button
            type="submit"
            form="create-credential-form"
            size="sm"
            bg={BRAND}
            color="white"
            _hover={{ bg: "#006666" }}
            rightIcon={<ArrowForwardIcon />}
          >
            Next: Districts &amp; Access
          </Button>
        ) : (
          <Button
            type="submit"
            form="create-credential-form"
            size="sm"
            bg={BRAND}
            color="white"
            _hover={{ bg: "#006666" }}
            isLoading={creating}
            loadingText="Creating…"
          >
            Create {form.role}
          </Button>
        )}
      </HStack>
    </Flex>
  );

  return (
    <Box pt={0}>
      <Card>
        <CardBody>
          <Flex
            justify="space-between"
            align={{ base: "stretch", md: "center" }}
            direction={{ base: "column", md: "row" }}
            gap={4}
            mb={4}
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
                  Admin &amp; Owner Credentials
                </Heading>
                <HStack spacing={2} mt={1} flexWrap="wrap">
                  <Badge colorScheme="teal" borderRadius="full" px={2}>
                    {counts.total} total
                  </Badge>
                  <Badge colorScheme="purple" borderRadius="full" px={2}>
                    {counts.owners} owner
                  </Badge>
                  <Badge colorScheme="blue" borderRadius="full" px={2}>
                    {counts.admins} admin
                  </Badge>
                  {counts.unassigned > 0 && (
                    <Badge colorScheme="orange" borderRadius="full" px={2}>
                      {counts.unassigned} needs district
                    </Badge>
                  )}
                </HStack>
              </Box>
            </HStack>

            <HStack spacing={2} justify={{ base: "flex-start", md: "flex-end" }} flexWrap="wrap">
              <Button
                as={RouterLink}
                to="/owner/permissions"
                size="sm"
                variant="outline"
                colorScheme="teal"
              >
                Permissions Console
              </Button>
              <RefreshButton
                iconOnly
                aria-label="Refresh credentials"
                onClick={fetchUsers}
                isLoading={loading}
              />
              <Button
                leftIcon={<AddIcon />}
                size="sm"
                variant="outline"
                colorScheme="purple"
                onClick={() => openCreate("Owner")}
              >
                Add Owner
              </Button>
              <Button
                leftIcon={<AddIcon />}
                size="sm"
                bg={BRAND}
                color="white"
                _hover={{ bg: "#006f6f" }}
                onClick={() => openCreate()}
              >
                Create Credential
              </Button>
            </HStack>
          </Flex>

          {/* Search & Filter Toolbar */}
          <Flex
            as="search"
            justify="space-between"
            align={{ base: "stretch", md: "center" }}
            direction={{ base: "column", md: "row" }}
            gap={3}
            mb={4}
          >
            <InputGroup size="sm" maxW={{ base: "100%", md: "340px" }}>
              <InputLeftElement pointerEvents="none">
                <SearchIcon color="gray.400" />
              </InputLeftElement>
              <Input
                type="search"
                name="credentialsSearch"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, mobile, email, or district…"
                aria-label="Search Owner and Admin credentials"
                borderRadius="8px"
                bg="gray.50"
                spellCheck={false}
              />
              {searchQuery && (
                <InputRightElement>
                  <IconButton
                    type="button"
                    size="xs"
                    variant="ghost"
                    aria-label="Clear credential search"
                    icon={<CloseIcon boxSize={2.5} />}
                    onClick={() => setSearchQuery("")}
                  />
                </InputRightElement>
              )}
            </InputGroup>

            <Wrap spacing={1.5}>
              {[
                { key: "all", label: `All (${counts.total})` },
                { key: "Owner", label: `Owners (${counts.owners})` },
                { key: "Admin", label: `Admins (${counts.admins})` },
                ...(counts.unassigned > 0
                  ? [{ key: "unassigned", label: `Needs District (${counts.unassigned})` }]
                  : []),
              ].map((tab) => (
                <WrapItem key={tab.key}>
                  <Button
                    type="button"
                    size="xs"
                    borderRadius="full"
                    variant={roleFilter === tab.key ? "solid" : "outline"}
                    colorScheme={roleFilter === tab.key ? "teal" : "gray"}
                    aria-pressed={roleFilter === tab.key}
                    onClick={() => setRoleFilter(tab.key)}
                  >
                    {tab.label}
                  </Button>
                </WrapItem>
              ))}
            </Wrap>
          </Flex>

          {loadError ? (
            <FormErrorSummary
              error={loadError}
              title="Unable to load credentials"
              onRetry={fetchUsers}
            />
          ) : loading ? (
            <Box py={4}>
              <TableSkeleton rows={6} columns={5} />
            </Box>
          ) : filteredUsers.length === 0 ? (
            <Center py={14}>
              <VStack spacing={2}>
                <Text color="gray.600" fontWeight="600">
                  {users.length === 0
                    ? "No Admin or Owner credentials found."
                    : "No accounts match the active filter."}
                </Text>
                {(searchQuery || roleFilter !== "all") && (
                  <Button
                    size="xs"
                    variant="link"
                    colorScheme="teal"
                    onClick={() => {
                      setSearchQuery("");
                      setRoleFilter("all");
                    }}
                  >
                    Reset filters
                  </Button>
                )}
              </VStack>
            </Center>
          ) : (
            <>
              {/* Desktop Table */}
              <Box display={{ base: "none", md: "block" }}>
                <TableContainer
                  border="1px solid"
                  borderColor="gray.100"
                  borderRadius="12px"
                  overflowX="auto"
                >
                  <Table size="sm">
                    <Thead bg="gray.50">
                      <Tr>
                        <Th>Account</Th>
                        <Th>Mobile</Th>
                        <Th display={{ base: "none", lg: "table-cell" }}>
                          Email
                        </Th>
                        <Th>Role</Th>
                        <Th>Assigned Districts</Th>
                        <Th>Screen Access</Th>
                        <Th>Status</Th>
                        <Th display={{ base: "none", xl: "table-cell" }}>
                          Last Login
                        </Th>
                        <Th textAlign="right">Actions</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {filteredUsers.map((user) => {
                        const name =
                          `${user.fname || ""} ${user.lname || ""}`.trim() ||
                          "Unnamed account";
                        const isRowOwner = user.role === "Owner";
                        const userDistricts = Array.isArray(user.assignedDistricts)
                          ? user.assignedDistricts
                          : [];
                        const enabledModuleCount = isRowOwner
                          ? ADMIN_MODULE_KEYS.length
                          : countEnabledModules(user.adminPermissions);
                        return (
                          <Tr key={user._id} _hover={{ bg: "gray.50" }}>
                            <Td>
                              <Stack spacing={0.5}>
                                <Text fontWeight="700" fontSize="sm">
                                  {name}
                                </Text>
                                <Text
                                  fontSize="2xs"
                                  color="gray.500"
                                  sx={{ fontVariantNumeric: "tabular-nums" }}
                                >
                                  Created {formatDate(user.createdAt)}
                                </Text>
                              </Stack>
                            </Td>
                            <Td
                              fontFamily="mono"
                              fontSize="xs"
                              sx={{ fontVariantNumeric: "tabular-nums" }}
                            >
                              {user.mobileNumber || "—"}
                            </Td>
                            <Td
                              display={{ base: "none", lg: "table-cell" }}
                              fontSize="xs"
                              color="gray.600"
                            >
                              {user.email || "—"}
                            </Td>
                            <Td>
                              <Badge
                                {...roleBadgeProps(user.role)}
                                borderRadius="full"
                              >
                                {user.role}
                              </Badge>
                            </Td>
                            <Td maxW="220px">
                              {isRowOwner ? (
                                <Badge colorScheme="purple" variant="subtle" borderRadius="full" fontSize="2xs">
                                  All Districts (Unrestricted)
                                </Badge>
                              ) : userDistricts.length > 0 ? (
                                <Wrap spacing={1}>
                                  {userDistricts.map((dist) => {
                                    const dId = String(dist._id || dist);
                                    const label = dist.name || dist.city || dId;
                                    return (
                                      <WrapItem key={dId}>
                                        <Badge colorScheme="teal" variant="subtle" borderRadius="full" fontSize="2xs">
                                          {label}
                                        </Badge>
                                      </WrapItem>
                                    );
                                  })}
                                </Wrap>
                              ) : (
                                <Badge colorScheme="orange" variant="subtle" borderRadius="full" fontSize="2xs">
                                  No District Assigned
                                </Badge>
                              )}
                            </Td>
                            <Td>
                              {isRowOwner ? (
                                <Badge colorScheme="purple" variant="outline" borderRadius="full" fontSize="2xs">
                                  All Screens &amp; Actions
                                </Badge>
                              ) : (
                                (() => {
                                  const matchedPreset = detectMatchingAdminPreset(user.adminPermissions);
                                  const label =
                                    matchedPreset !== "custom"
                                      ? ADMIN_PRESETS[matchedPreset]?.label
                                      : `${enabledModuleCount} / ${ADMIN_MODULE_KEYS.length} screens`;
                                  return (
                                    <Badge
                                      colorScheme={
                                        enabledModuleCount === 0
                                          ? "red"
                                          : matchedPreset === "full_district"
                                          ? "teal"
                                          : "blue"
                                      }
                                      variant="subtle"
                                      borderRadius="full"
                                      fontSize="2xs"
                                    >
                                      {label}
                                    </Badge>
                                  );
                                })()
                              )}
                            </Td>
                            <Td>
                              <StatusBadge
                                colorScheme={
                                  user.status === "Active" ? "green" : "gray"
                                }
                                label={user.status || "Unknown"}
                                variant="subtle"
                              />
                            </Td>
                            <Td
                              display={{ base: "none", xl: "table-cell" }}
                              fontSize="xs"
                              color="gray.600"
                              sx={{ fontVariantNumeric: "tabular-nums" }}
                            >
                              {formatDate(user.lastLoginAt)}
                            </Td>
                            <Td textAlign="right">
                              <HStack spacing={1.5} justify="flex-end">
                                {!isRowOwner && (
                                  <>
                                    <Button
                                      size="xs"
                                      leftIcon={<EditIcon />}
                                      colorScheme="teal"
                                      variant="outline"
                                      onClick={() => openAccessEdit(user)}
                                    >
                                      Quick Edit
                                    </Button>
                                    <Button
                                      as={RouterLink}
                                      to={`/owner/permissions?adminId=${user._id}`}
                                      size="xs"
                                      variant="ghost"
                                      colorScheme="teal"
                                    >
                                      Governance
                                    </Button>
                                  </>
                                )}
                                <Button
                                  size="xs"
                                  variant="outline"
                                  borderColor="gray.200"
                                  onClick={() => openRoleChange(user)}
                                >
                                  Change Role
                                </Button>
                              </HStack>
                            </Td>
                          </Tr>
                        );
                      })}
                    </Tbody>
                  </Table>
                </TableContainer>
              </Box>

              {/* Mobile Card Stack */}
              <VStack display={{ base: "flex", md: "none" }} spacing={3} align="stretch">
                {filteredUsers.map((user) => {
                  const name =
                    `${user.fname || ""} ${user.lname || ""}`.trim() ||
                    "Unnamed account";
                  const isRowOwner = user.role === "Owner";
                  const userDistricts = Array.isArray(user.assignedDistricts)
                    ? user.assignedDistricts
                    : [];
                  const enabledModuleCount = isRowOwner
                    ? ADMIN_MODULE_KEYS.length
                    : countEnabledModules(user.adminPermissions);
                  return (
                    <Box
                      key={user._id}
                      p={3.5}
                      border="1px solid"
                      borderColor="gray.200"
                      borderRadius="12px"
                      bg="white"
                    >
                      <Flex justify="space-between" align="flex-start" gap={2} mb={1.5}>
                        <Box minW={0}>
                          <Text fontWeight="700" fontSize="sm" noOfLines={1}>
                            {name}
                          </Text>
                          <Text
                            fontSize="xs"
                            color="gray.500"
                            fontFamily="mono"
                            sx={{ fontVariantNumeric: "tabular-nums" }}
                          >
                            {user.mobileNumber || "—"}
                          </Text>
                        </Box>
                        <HStack spacing={1.5}>
                          <Badge {...roleBadgeProps(user.role)} borderRadius="full">
                            {user.role}
                          </Badge>
                          <StatusBadge
                            colorScheme={user.status === "Active" ? "green" : "gray"}
                            label={user.status || "Unknown"}
                            variant="subtle"
                          />
                        </HStack>
                      </Flex>

                      <Wrap spacing={1} mb={3}>
                        {isRowOwner ? (
                          <WrapItem>
                            <Badge colorScheme="purple" fontSize="2xs" borderRadius="full">
                              All Districts &amp; Screens
                            </Badge>
                          </WrapItem>
                        ) : (
                          <>
                            {userDistricts.length > 0 ? (
                              userDistricts.map((dist) => (
                                <WrapItem key={String(dist._id || dist)}>
                                  <Badge colorScheme="teal" fontSize="2xs" borderRadius="full">
                                    {dist.name || dist.city || String(dist)}
                                  </Badge>
                                </WrapItem>
                              ))
                            ) : (
                              <WrapItem>
                                <Badge colorScheme="orange" fontSize="2xs" borderRadius="full">
                                  No District Assigned
                                </Badge>
                              </WrapItem>
                            )}
                            <WrapItem>
                              <Badge colorScheme="blue" fontSize="2xs" borderRadius="full">
                                {enabledModuleCount}/{ADMIN_MODULE_KEYS.length} screens
                              </Badge>
                            </WrapItem>
                          </>
                        )}
                      </Wrap>

                      <Wrap spacing={2}>
                        {!isRowOwner && (
                          <>
                            <WrapItem>
                              <Button
                                size="xs"
                                leftIcon={<EditIcon />}
                                colorScheme="teal"
                                variant="outline"
                                onClick={() => openAccessEdit(user)}
                              >
                                Quick Edit
                              </Button>
                            </WrapItem>
                            <WrapItem>
                              <Button
                                as={RouterLink}
                                to={`/owner/permissions?adminId=${user._id}`}
                                size="xs"
                                variant="ghost"
                                colorScheme="teal"
                              >
                                Governance
                              </Button>
                            </WrapItem>
                          </>
                        )}
                        <WrapItem>
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => openRoleChange(user)}
                          >
                            Change Role
                          </Button>
                        </WrapItem>
                      </Wrap>
                    </Box>
                  );
                })}
              </VStack>
            </>
          )}
        </CardBody>
      </Card>

      {/* Create Credential 2-Step Wizard Modal */}
      <AppModal
        isOpen={createOpen}
        onClose={closeCreate}
        title={form.role === "Owner" ? "Add Owner" : "Create Credential"}
        subtitle={
          form.role === "Admin"
            ? "Step-by-step account setup with district and screen access."
            : "Owner accounts receive full global dashboard access."
        }
        tone="info"
        icon={FaUserShield}
        size={form.role === "Admin" && createStep === 2 ? "2xl" : "lg"}
        footer={createModalFooter}
      >
        <Box as="form" id="create-credential-form" noValidate onSubmit={submitCreate}>
          <VStack spacing={4} align="stretch">
            {formError ? (
              <FormErrorSummary
                error={formError}
                fieldErrors={formErrors}
                title="Unable to create credential"
              />
            ) : null}

            {form.role === "Admin" && (
              <Flex
                as="nav"
                aria-label="Admin creation progress"
                gap={2}
                align="center"
                p={2.5}
                bg="gray.50"
                borderRadius="10px"
                border="1px solid"
                borderColor="gray.200"
              >
                <Badge
                  px={2.5}
                  py={1}
                  borderRadius="full"
                  colorScheme={createStep === 1 ? "teal" : "green"}
                  variant={createStep === 1 ? "solid" : "subtle"}
                  aria-current={createStep === 1 ? "step" : undefined}
                >
                  1. Identity &amp; Password
                </Badge>
                <Text fontSize="xs" color="gray.400">
                  →
                </Text>
                <Badge
                  px={2.5}
                  py={1}
                  borderRadius="full"
                  colorScheme={createStep === 2 ? "teal" : "gray"}
                  variant={createStep === 2 ? "solid" : "subtle"}
                  aria-current={createStep === 2 ? "step" : undefined}
                >
                  2. Districts &amp; Screens ({form.assignedDistricts.length} dist · {wizardEnabledScreens}/7)
                </Badge>
              </Flex>
            )}

            {(createStep === 1 || form.role === "Owner") && (
              <VStack spacing={3.5} align="stretch">
                <FormControl isRequired isInvalid={Boolean(formErrors.role)}>
                  <FormLabel fontSize="sm" fontWeight="700">
                    Account Role
                  </FormLabel>
                  <SimpleGrid columns={2} spacing={2.5} role="radiogroup" aria-label="Account Role">
                    {[
                      {
                        value: "Admin",
                        title: "District Admin",
                        desc: "Scoped to assigned districts & chosen screens.",
                      },
                      {
                        value: "Owner",
                        title: "Owner",
                        desc: "Full unrestricted global platform control.",
                      },
                    ].map((opt) => {
                      const active = form.role === opt.value;
                      return (
                        <Box
                          key={opt.value}
                          as="button"
                          type="button"
                          role="radio"
                          aria-checked={active}
                          textAlign="left"
                          p={3}
                          borderRadius="10px"
                          border="1.5px solid"
                          borderColor={active ? "teal.500" : "gray.200"}
                          bg={active ? "teal.50" : "white"}
                          _focusVisible={{ outline: "2px solid #008080", outlineOffset: "2px" }}
                          onClick={() => {
                            updateForm("role", opt.value);
                            setCreateStep(1);
                          }}
                        >
                          <Text fontSize="xs" fontWeight="800" color="gray.800">
                            {opt.title}
                          </Text>
                          <Text fontSize="2xs" color="gray.600" mt={0.5}>
                            {opt.desc}
                          </Text>
                        </Box>
                      );
                    })}
                  </SimpleGrid>
                  <FormErrorMessage>{formErrors.role}</FormErrorMessage>
                </FormControl>

                <HStack spacing={3} align="flex-start">
                  <FormControl isRequired isInvalid={Boolean(formErrors.fname)}>
                    <FormLabel htmlFor="cred-fname" fontSize="sm">
                      First Name
                    </FormLabel>
                    <Input
                      ref={fnameRef}
                      id="cred-fname"
                      name="fname"
                      autoComplete="given-name"
                      enterKeyHint="next"
                      value={form.fname}
                      onChange={(e) => updateForm("fname", e.target.value)}
                      placeholder="e.g. Karthik…"
                    />
                    <FormErrorMessage>{formErrors.fname}</FormErrorMessage>
                  </FormControl>
                  <FormControl isInvalid={Boolean(formErrors.lname)}>
                    <FormLabel htmlFor="cred-lname" fontSize="sm">
                      Last Name
                    </FormLabel>
                    <Input
                      id="cred-lname"
                      name="lname"
                      autoComplete="family-name"
                      enterKeyHint="next"
                      value={form.lname}
                      onChange={(e) => updateForm("lname", e.target.value)}
                      placeholder="e.g. Raja…"
                    />
                    <FormErrorMessage>{formErrors.lname}</FormErrorMessage>
                  </FormControl>
                </HStack>

                <FormControl isRequired isInvalid={Boolean(formErrors.identifier)}>
                  <FormLabel htmlFor="cred-mobile" fontSize="sm">
                    Mobile Number
                  </FormLabel>
                  <Input
                    ref={identifierRef}
                    id="cred-mobile"
                    name="mobileNumber"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    spellCheck={false}
                    enterKeyHint="next"
                    value={form.identifier}
                    onChange={(e) => updateForm("identifier", e.target.value)}
                    placeholder="10-digit mobile number…"
                  />
                  <FormErrorMessage>{formErrors.identifier}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={Boolean(formErrors.email)}>
                  <FormLabel htmlFor="cred-email" fontSize="sm">
                    Email
                  </FormLabel>
                  <Input
                    ref={emailRef}
                    id="cred-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    spellCheck={false}
                    enterKeyHint="next"
                    value={form.email}
                    onChange={(e) => updateForm("email", e.target.value)}
                    placeholder="Optional email address…"
                  />
                  <FormErrorMessage>{formErrors.email}</FormErrorMessage>
                </FormControl>

                <SimpleGrid columns={{ base: 1, sm: 2 }} spacing={3}>
                  <FormControl isRequired isInvalid={Boolean(formErrors.password)}>
                    <FormLabel htmlFor="cred-password" fontSize="sm">
                      Password
                    </FormLabel>
                    <InputGroup>
                      <Input
                        ref={passwordRef}
                        id="cred-password"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        enterKeyHint="next"
                        value={form.password}
                        onChange={(e) => updateForm("password", e.target.value)}
                        placeholder="8 to 128 characters…"
                      />
                      <InputRightElement>
                        <IconButton
                          type="button"
                          size="xs"
                          variant="ghost"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          aria-pressed={showPassword}
                          icon={showPassword ? <ViewOffIcon /> : <ViewIcon />}
                          onClick={() => setShowPassword((v) => !v)}
                        />
                      </InputRightElement>
                    </InputGroup>
                    <FormErrorMessage>{formErrors.password}</FormErrorMessage>
                  </FormControl>

                  <FormControl
                    isRequired
                    isInvalid={Boolean(formErrors.confirmPassword)}
                  >
                    <FormLabel htmlFor="cred-confirm-password" fontSize="sm">
                      Confirm Password
                    </FormLabel>
                    <InputGroup>
                      <Input
                        ref={confirmPasswordRef}
                        id="cred-confirm-password"
                        name="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        autoComplete="new-password"
                        enterKeyHint={form.role === "Admin" ? "next" : "done"}
                        value={form.confirmPassword}
                        onChange={(e) =>
                          updateForm("confirmPassword", e.target.value)
                        }
                        placeholder="Re-enter password…"
                      />
                      <InputRightElement>
                        <IconButton
                          type="button"
                          size="xs"
                          variant="ghost"
                          aria-label={
                            showConfirmPassword
                              ? "Hide confirm password"
                              : "Show confirm password"
                          }
                          aria-pressed={showConfirmPassword}
                          icon={showConfirmPassword ? <ViewOffIcon /> : <ViewIcon />}
                          onClick={() => setShowConfirmPassword((v) => !v)}
                        />
                      </InputRightElement>
                    </InputGroup>
                    <FormErrorMessage>{formErrors.confirmPassword}</FormErrorMessage>
                  </FormControl>
                </SimpleGrid>

                {form.role === "Owner" && (
                  <Box p={3} borderRadius="10px" bg="purple.50" border="1px solid" borderColor="purple.200">
                    <Text fontSize="xs" fontWeight="700" color="purple.800">
                      Owner accounts have full unrestricted access across all districts, finances, payouts, services, products, and governance screens.
                    </Text>
                  </Box>
                )}
              </VStack>
            )}

            {form.role === "Admin" && createStep === 2 && (
              <VStack spacing={3} align="stretch">
                <Flex
                  justify="space-between"
                  align="center"
                  wrap="wrap"
                  gap={2}
                  p={3}
                  bg="teal.50"
                  borderRadius="10px"
                  border="1px solid"
                  borderColor="teal.200"
                >
                  <Box>
                    <Text fontSize="xs" fontWeight="800" color="teal.900">
                      {`${form.fname || ""} ${form.lname || ""}`.trim() || "New Admin"} · {form.identifier}
                    </Text>
                    <Text fontSize="2xs" color="teal.700">
                      Assigned Districts: {form.assignedDistricts.length} · Enabled Modules: {wizardEnabledScreens} / 7
                    </Text>
                  </Box>
                </Flex>

                <AdminAccessEditor
                  districts={districts}
                  assignedDistricts={form.assignedDistricts}
                  onChangeDistricts={(next) => updateForm("assignedDistricts", next)}
                  adminPermissions={form.adminPermissions}
                  onChangePermissions={(next) =>
                    updateForm("adminPermissions", next)
                  }
                  preset={createPreset}
                  onPresetChange={setCreatePreset}
                  districtError={formErrors.assignedDistricts}
                  compact
                />
              </VStack>
            )}
          </VStack>
        </Box>
      </AppModal>

      {/* Change Role Modal */}
      <AppModal
        isOpen={Boolean(roleTarget)}
        onClose={closeRoleChange}
        title="Change Role"
        tone="warning"
        icon={FaUserShield}
        size={nextRole === "Admin" ? "2xl" : "md"}
        primaryAction={{
          label: "Update Role",
          onClick: submitRoleChange,
          isLoading: roleSaving,
          loadingText: "Updating…",
          colorScheme: "teal",
        }}
        secondaryAction={{ label: "Cancel", onClick: closeRoleChange }}
      >
        {roleTarget ? (
          <VStack spacing={4} align="stretch">
            {roleError ? (
              <FormErrorSummary
                error={roleError}
                fieldErrors={roleErrors}
                title="Unable to change role"
              />
            ) : null}

            <Box p={3} bg="gray.50" borderRadius="10px">
              <Text fontSize="sm" fontWeight="700">
                {`${roleTarget.fname || ""} ${roleTarget.lname || ""}`.trim() ||
                  "Unnamed account"}
              </Text>
              <Text fontSize="xs" color="gray.600">
                {roleTarget.mobileNumber} · Current role: {roleTarget.role}
              </Text>
            </Box>

            <FormControl isRequired isInvalid={Boolean(roleErrors.role)}>
              <FormLabel htmlFor="change-role-select" fontSize="sm">
                New Role
              </FormLabel>
              <Select
                id="change-role-select"
                name="nextRole"
                value={nextRole}
                onChange={(e) => {
                  setNextRole(e.target.value);
                  setRoleErrors((prev) => ({ ...prev, role: "" }));
                  setRoleError("");
                }}
              >
                <option value="Admin">Admin</option>
                <option value="Owner">Owner</option>
              </Select>
              <FormErrorMessage>{roleErrors.role}</FormErrorMessage>
            </FormControl>

            {nextRole === "Admin" && (
              <AdminAccessEditor
                districts={districts}
                assignedDistricts={roleDistricts}
                onChangeDistricts={(next) => {
                  setRoleDistricts(next);
                  setRoleErrors((prev) => ({ ...prev, assignedDistricts: "" }));
                }}
                adminPermissions={rolePerms}
                onChangePermissions={setRolePerms}
                districtError={roleErrors.assignedDistricts}
                compact
              />
            )}

            <FormControl isRequired isInvalid={Boolean(roleErrors.reason)}>
              <FormLabel htmlFor="change-role-reason" fontSize="sm">
                Reason
              </FormLabel>
              <Textarea
                id="change-role-reason"
                name="roleReason"
                rows={3}
                value={roleReason}
                onChange={(e) => {
                  setRoleReason(e.target.value);
                  setRoleErrors((prev) => ({ ...prev, reason: "" }));
                  setRoleError("");
                }}
                placeholder="Explain why this role is changing…"
              />
              <FormErrorMessage>{roleErrors.reason}</FormErrorMessage>
            </FormControl>

            <Text fontSize="xs" color="orange.600" fontWeight="600">
              Changing a role revokes all active sessions for this account.
            </Text>

            {currentUserId && roleTarget._id === currentUserId ? (
              <Text fontSize="xs" color="red.500" fontWeight="700">
                You are changing your own role. You will be signed out.
              </Text>
            ) : null}
          </VStack>
        ) : null}
      </AppModal>

      {/* Quick Edit Admin Access Modal */}
      <AppModal
        isOpen={Boolean(accessTarget)}
        onClose={closeAccessEdit}
        title="Edit Admin Districts & Screen Access"
        tone="info"
        icon={FaUserShield}
        size="2xl"
        primaryAction={{
          label: "Save Access Changes",
          onClick: submitAccessEdit,
          isLoading: accessSaving,
          loadingText: "Saving…",
          colorScheme: "teal",
        }}
        secondaryAction={{ label: "Cancel", onClick: closeAccessEdit }}
      >
        {accessTarget ? (
          <VStack spacing={4} align="stretch">
            {accessError ? (
              <FormErrorSummary
                error={accessError}
                fieldErrors={accessErrors}
                title="Unable to update Admin access"
              />
            ) : null}

            <Flex
              justify="space-between"
              align={{ base: "flex-start", sm: "center" }}
              direction={{ base: "column", sm: "row" }}
              gap={3}
              p={3}
              bg="gray.50"
              borderRadius="10px"
            >
              <Box>
                <Text fontSize="sm" fontWeight="700">
                  {`${accessTarget.fname || ""} ${accessTarget.lname || ""}`.trim() ||
                    "Admin Account"}
                </Text>
                <Text fontSize="xs" color="gray.600">
                  {accessTarget.mobileNumber} · Role: Admin
                </Text>
              </Box>
              <FormControl maxW="160px">
                <FormLabel htmlFor="quick-edit-status" fontSize="xs" mb={1}>
                  Account Status
                </FormLabel>
                <Select
                  id="quick-edit-status"
                  name="accessStatus"
                  size="sm"
                  value={accessStatus}
                  onChange={(e) => setAccessStatus(e.target.value)}
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                  <option value="Blocked">Blocked</option>
                </Select>
              </FormControl>
            </Flex>

            <AdminAccessEditor
              districts={districts}
              assignedDistricts={accessDistricts}
              onChangeDistricts={(next) => {
                setAccessDistricts(next);
                setAccessErrors((prev) => ({ ...prev, assignedDistricts: "" }));
              }}
              adminPermissions={accessPerms}
              onChangePermissions={setAccessPerms}
              preset={accessPreset}
              onPresetChange={setAccessPreset}
              districtError={accessErrors.assignedDistricts}
            />
          </VStack>
        ) : null}
      </AppModal>
    </Box>
  );
}
