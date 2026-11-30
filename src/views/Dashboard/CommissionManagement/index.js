import React, { useMemo, useState } from "react";
import { Badge, Box, VStack } from "@chakra-ui/react";
import {
  FaEdit,
  FaHistory,
  FaPercentage,
  FaReceipt,
  FaWallet,
} from "react-icons/fa";
import { PageHeader, SegmentedTabs } from "components/common";
import { useAppSelector } from "store/hooks";
import { selectIsOwner } from "store/slices/authSlice";
import AccessDenied from "views/Pages/AccessDenied";
import useCommissionRules from "./useCommissionRules";
import { buildServiceRateMap } from "./normalizers";
import RulesTab from "./RulesTab";
import BookingOverridesTab from "./BookingOverridesTab";
import SettlementTab from "./SettlementTab";
import AuditTrailTab from "./AuditTrailTab";
import GstTab from "./GstTab";

const TABS = [
  { id: "rules", label: "Rates", icon: FaPercentage },
  { id: "gst", label: "GST", icon: FaReceipt },
  { id: "overrides", label: "Overrides", icon: FaEdit },
  { id: "settlement", label: "Settlement", icon: FaWallet },
  { id: "audit", label: "Audit trail", icon: FaHistory },
];

const TAB_STORAGE_KEY = "commission-management-tab";

const getInitialTab = () => {
  if (typeof window === "undefined") return "rules";
  try {
    const saved = window.sessionStorage.getItem(TAB_STORAGE_KEY);
    return TABS.some((tab) => tab.id === saved) ? saved : "rules";
  } catch (error) {
    return "rules";
  }
};

function CommissionManagementContent() {
  const [activeTab, setActiveTab] = useState(getInitialTab);
  const rules = useCommissionRules();

  const rateByServiceId = useMemo(
    () => buildServiceRateMap(rules.items),
    [rules.items]
  );

  const activeTabConfig = TABS.find((tab) => tab.id === activeTab) || TABS[0];

  return (
    <VStack align="stretch" spacing={5}>
      <PageHeader
        title="Commission management"
        subtitle="Set service commission rates, review booking-level overrides, and reconcile settlements from one place."
        badge={
          <Badge colorScheme="teal" borderRadius="full" px={2.5} py={0.5}>
            Owner
          </Badge>
        }
      />

      <SegmentedTabs
        tabs={TABS}
        activeTab={activeTab}
        onChange={setActiveTab}
        storageKey={TAB_STORAGE_KEY}
      />

      <Box
        role="tabpanel"
        id={`tabpanel-${activeTab}`}
        aria-label={activeTabConfig.label}
      >
        {activeTab === "rules" ? (
          <RulesTab
            items={rules.items}
            isLoading={rules.isLoading}
            error={rules.error}
            meta={rules.meta}
            lastUpdated={rules.lastUpdated}
            onReload={rules.reload}
          />
        ) : null}

        {activeTab === "gst" ? <GstTab /> : null}

        {activeTab === "overrides" ? (
          <BookingOverridesTab
            rateByServiceId={rateByServiceId}
            platformFallbackPercentage={
              rules.meta?.platformFallbackPercentage || 0
            }
            maxAllowedPercentage={rules.meta?.maxAllowedPercentage || 60}
          />
        ) : null}

        {activeTab === "settlement" ? <SettlementTab /> : null}

        {activeTab === "audit" ? <AuditTrailTab /> : null}
      </Box>
    </VStack>
  );
}

export default function CommissionManagement() {
  const isOwner = useAppSelector(selectIsOwner);

  if (!isOwner) {
    return <AccessDenied />;
  }

  return <CommissionManagementContent />;
}
