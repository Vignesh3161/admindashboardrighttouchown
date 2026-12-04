
import React, { lazy, useEffect } from "react";

// Icons for Sidebar Navigation
import {
  MdLogout,
  MdLogin,
  MdHomeRepairService,
  MdInventory2,
  MdPayments,
  MdInsights,
  MdReportProblem,
} from "react-icons/md";
import {
  FaUserGear,
  FaUsers,
  FaHandHoldingDollar,
  FaMapLocationDot,
  FaChartLine,
  FaTruckFast,
  FaGift,
  FaWallet,
  FaUserShield,
} from "react-icons/fa6";
import { FaBan } from "react-icons/fa";
import { HiDocumentChartBar } from "react-icons/hi2";

import {
  HomeIcon,
} from "components/Icons/Icons";

import { clearAuth } from "views/utils/axiosInstance";
import { useDispatch } from "react-redux";
import { logoutSession } from "store/slices/authSlice";

// Lazy-loaded views for on-demand bundle splitting & fast initial paint
const Dashboard = lazy(() => import("views/Dashboard/Dashboard.js"));
const Profile = lazy(() => import("views/Dashboard/Profile.js"));
const SignIn = lazy(() => import("views/Pages/SignIn.js"));
const AdminManagement = lazy(() => import("views/Dashboard/AdminManagement.js"));
const UserManagement = lazy(() => import("views/Dashboard/UserManagement.js"));
const ServiceManagement = lazy(() => import("views/Dashboard/ServiceManagement.js"));
const ReportsManagement = lazy(() => import("views/Dashboard/ReportsManagement.js"));
const ComplaintManagement = lazy(() => import("views/Dashboard/ComplaintManagement.js"));
const CommissionManagement = lazy(() => import("views/Dashboard/CommissionManagement.js"));
const CancellationManagement = lazy(() => import("views/Dashboard/CancellationManagement.js"));
const CityZones = lazy(() => import("views/Dashboard/CityZones.js"));
const FinanceTracking = lazy(() => import("views/Dashboard/FinanceTracking.js"));
const TechnicianPayouts = lazy(() => import("views/Dashboard/TechnicianPayouts.js"));
const ProductManagement = lazy(() => import("views/Dashboard/ProductManagement"));
const SchedulingOps = lazy(() => import("views/Dashboard/SchedulingOps.js"));
const RewardsManagement = lazy(() => import("views/Dashboard/RewardsManagement.js"));
const ProductInsights = lazy(() => import("views/Dashboard/ProductInsights.js"));
const AdminPayments = lazy(() => import("views/Dashboard/AdminPayments.js"));
const PermissionsManagement = lazy(() => import("views/Dashboard/PermissionsManagement.js"));
const CredentialManagement = lazy(() => import("views/Dashboard/CredentialManagement.js"));
const CreateDistrictPage = lazy(() => import("views/Dashboard/CreateDistrictPage.js"));
const CreateZonePage = lazy(() => import("views/Dashboard/CreateZonePage.js"));

const ICON_COLOR = "#008080";
const ICON_SIZE = 20;

const Logout = () => {
  // Clear local state immediately, then best-effort revoke this device.
  // Rendered as a route element inside the Redux Provider.
  const dispatch = useDispatch();
  useEffect(() => {
    try {
      dispatch(logoutSession());
    } catch (e) {
      clearAuth();
    }
    const base = window.location.origin + window.location.pathname;
    window.location.replace(`${base}#/auth/signin`);
  }, [dispatch]);
  return <div>Logging out...</div>;
};

// NOTE (Phase 2): the previous module-level role snapshot
// (getCurrentUserRole/userRole/isOwner evaluated once at import) was removed.
// It went stale after login/logout until a full reload. Owner gating now
// subscribes via Redux selectors (layouts/Admin.js, index.js AuthRedirect).

const dashRoutes = [
  // ---------------- PRIVILEGED DASHBOARD ROUTES ----------------
  {
    path: "/dashboard",
    name: "Dashboard",
    icon: <HomeIcon color={ICON_COLOR} />,
    element: <Dashboard />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "dashboard",
    requiredAction: "view",
  },
  {
    path: "/product-management",
    name: "Product Management",
    icon: <MdInventory2 color={ICON_COLOR} size={ICON_SIZE} />,
    element: <ProductManagement />,
    layout: "/owner",
    roles: ["owner"],
  },
  {
    path: "/service-management",
    name: "Service Management",
    icon: <MdHomeRepairService color={ICON_COLOR} size={ICON_SIZE} />,
    element: <ServiceManagement />,
    layout: "/owner",
    roles: ["owner"],
  },
  {
    path: "/admin-management",
    name: "Technician Management",
    icon: <FaUserGear color={ICON_COLOR} size={ICON_SIZE} />,
    element: <AdminManagement />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "technicians",
    requiredAction: "view",
  },
  {
    path: "/user-management",
    name: "User Management",
    icon: <FaUsers color={ICON_COLOR} size={ICON_SIZE} />,
    element: <UserManagement />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "users",
    requiredAction: "view",
  },
  {
    path: "/city-zones",
    name: "City Zone",
    icon: <FaMapLocationDot color={ICON_COLOR} size={ICON_SIZE} />,
    element: <CityZones />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "city_zones",
    requiredAction: "view",
  },
  {
    path: "/scheduling-ops",
    name: "Scheduling & Dispatch",
    icon: <FaTruckFast color={ICON_COLOR} size={ICON_SIZE} />,
    element: <SchedulingOps />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "scheduling",
    requiredAction: "view",
  },
  {
    path: "/finance-tracking",
    name: "Finance Tracking",
    icon: <FaChartLine color={ICON_COLOR} size={ICON_SIZE} />,
    element: <FinanceTracking />,
    layout: "/owner",
    roles: ["owner"],
  },
  {
    path: "/technician-payouts",
    name: "Pay to Technician",
    icon: <MdPayments color={ICON_COLOR} size={ICON_SIZE} />,
    element: <TechnicianPayouts />,
    layout: "/owner",
    roles: ["owner"],
  },
  {
    path: "/commission-management",
    name: "Commission Management",
    icon: <FaHandHoldingDollar color={ICON_COLOR} size={ICON_SIZE} />,
    element: <CommissionManagement />,
    layout: "/owner",
    roles: ["owner"],
  },
  {
    path: "/cancellation-management",
    name: "Cancellation Management",
    icon: <FaBan color={ICON_COLOR} size={ICON_SIZE} />,
    element: <CancellationManagement />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "scheduling",
    requiredAction: "view",
  },
  {
    path: "/complaints",
    name: "Complaint Management",
    icon: <MdReportProblem color={ICON_COLOR} size={ICON_SIZE} />,
    element: <ComplaintManagement />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "complaints",
    requiredAction: "view",
  },
  {
    path: "/admin-payments",
    name: "Admin Payments",
    icon: <FaWallet color={ICON_COLOR} size={ICON_SIZE} />,
    element: <AdminPayments />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "complaints",
    requiredAction: "view",
    hideInSidebar: true,
  },
  {
    path: "/reports-ratings",
    name: "Ratings & Reviews",
    icon: <HiDocumentChartBar color={ICON_COLOR} size={ICON_SIZE} />,
    element: <ReportsManagement />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "ratings",
    requiredAction: "view",
  },
  {
    path: "/rewards",
    name: "Rewards",
    icon: <FaGift color={ICON_COLOR} size={ICON_SIZE} />,
    element: <RewardsManagement />,
    layout: "/owner",
    roles: ["owner"],
  },
  {
    path: "/dispatch-ops",
    name: "Dispatch Ops",
    icon: <FaTruckFast color={ICON_COLOR} size={ICON_SIZE} />,
    element: <SchedulingOps />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "scheduling",
    requiredAction: "view",
    hideInSidebar: true,
  },
  {
    path: "/product-insights",
    name: "Product Insights",
    icon: <MdInsights color={ICON_COLOR} size={ICON_SIZE} />,
    element: <ProductInsights />,
    layout: "/owner",
    roles: ["owner"],
    hideInSidebar: true,
  },
  {
    path: "/permissions",
    name: "Admin Permissions",
    icon: <FaUserShield color={ICON_COLOR} size={ICON_SIZE} />,
    element: <PermissionsManagement />,
    layout: "/owner",
    roles: ["owner"],
  },
  {
    path: "/profile",
    name: "Profile",
    element: <Profile />,
    layout: "/owner",
    roles: ["owner", "admin"],
    hideInSidebar: true,
  },
  {
    path: "/credentials",
    name: "Credentials",
    icon: <FaUserShield color={ICON_COLOR} size={ICON_SIZE} />,
    element: <CredentialManagement />,
    layout: "/owner",
    roles: ["owner"],
  },
  {
    path: "/city-zones/create-district",
    name: "Create Operational District",
    element: <CreateDistrictPage />,
    layout: "/owner",
    roles: ["owner"],
    hideInSidebar: true,
  },
  {
    path: "/city-zones/edit-district/:id",
    name: "Edit Operational District",
    element: <CreateDistrictPage isEditing={true} />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "city_zones",
    requiredAction: "view",
    hideInSidebar: true,
  },
  {
    path: "/city-zones/create-zone",
    name: "Create City Zone",
    element: <CreateZonePage />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "city_zones",
    requiredAction: "manage_zones",
    hideInSidebar: true,
  },
  {
    path: "/city-zones/edit-zone/:id",
    name: "Edit City Zone",
    element: <CreateZonePage isEditing={true} />,
    layout: "/owner",
    roles: ["owner", "admin"],
    moduleKey: "city_zones",
    requiredAction: "manage_zones",
    hideInSidebar: true,
  },

  // ---------------- PUBLIC ROUTES ----------------
  {
    path: "/signin",
    name: "Sign In",
    icon: <MdLogin color={ICON_COLOR} size={ICON_SIZE} />,
    element: <SignIn />,
    layout: "/auth",
  },
  {
    path: "/logout",
    name: "Logout",
    icon: <MdLogout color={ICON_COLOR} size={ICON_SIZE} />,
    element: <Logout />,
    layout: "/owner",
    roles: ["owner", "admin"],
  },
];

export default dashRoutes;
