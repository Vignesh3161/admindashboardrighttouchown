import { useState, useEffect, useCallback, useMemo } from "react";
import { useAppToast } from "components/feedback";
import { getRewardPolicy, createRewardPolicy } from "../../../../api/rewards";
import { toIntOrUndefined } from "../rewardsHelpers";

export const DEFAULT_POLICY_FORM = {
  earningEnabled: true,
  redemptionEnabled: false,
  rewardRateBps: 150, // 1.5% default (₹15 / 1,500 coins per ₹1,000)
  maxRedemptionPct: 20, // 20% max payable by coins
  minRedeemCoins: 100, // min 100 coins (₹1) to redeem
  redemptionReservationMinutes: 30,
  refundRestoresRedeemedCoins: true,
  minEligiblePaise: 0,
  maxCoinsPerBooking: null, // null = no cap
  expiryMonths: 12, // 12 calendar months
  notes: "",
  serviceEligibilityMode: "ALL", // "ALL" | "SELECTED" | "EXCLUDED"
  applicableServiceIds: [],
  excludedServiceIds: [],
  technicianRewards: {
    enabled: true,
    coinsPerRupee: 100,
    onTimeArrivalBonusCoins: 50,
    onTimeArrivalEnabled: true,
    fiveStarRatingBonusCoins: 100,
    fiveStarRatingEnabled: true,
    weeklyMilestoneBonusCoins: 500,
    weeklyMilestoneThresholdJobs: 20,
    weeklyMilestoneEnabled: true,
    zeroCancellationStreakBonusCoins: 250,
    zeroCancellationStreakDays: 7,
    zeroCancellationStreakEnabled: true,
  },
};

export function useRewardPolicy() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [policyData, setPolicyData] = useState(null);
  const [policyHistory, setPolicyHistory] = useState([]);
  const [form, setForm] = useState(DEFAULT_POLICY_FORM);
  const [savedBaseline, setSavedBaseline] = useState(DEFAULT_POLICY_FORM);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);

  const toast = useAppToast();

  const loadPolicy = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await getRewardPolicy();
      const active = res?.result?.active || res?.result || null;
      const history = res?.result?.history || [];

      if (active) {
        setPolicyData(active);
        const mapped = {
          earningEnabled: active.earningEnabled !== false,
          redemptionEnabled: Boolean(active.redemptionEnabled),
          rewardRateBps: active.rewardRateBps ?? 150,
          maxRedemptionPct: active.maxRedemptionPct ?? 20,
          minRedeemCoins: active.minRedeemCoins ?? 100,
          redemptionReservationMinutes: active.redemptionReservationMinutes ?? 30,
          refundRestoresRedeemedCoins: active.refundRestoresRedeemedCoins !== false,
          minEligiblePaise: active.minEligiblePaise ?? 0,
          maxCoinsPerBooking: active.maxCoinsPerBooking ?? null,
          expiryMonths: active.expiryMonths ?? 12,
          notes: active.notes || "",
          serviceEligibilityMode: active.serviceEligibilityMode || "ALL",
          applicableServiceIds: Array.isArray(active.applicableServiceIds)
            ? active.applicableServiceIds.map((s) => (typeof s === "object" ? s._id : s))
            : [],
          excludedServiceIds: Array.isArray(active.excludedServiceIds)
            ? active.excludedServiceIds.map((s) => (typeof s === "object" ? s._id : s))
            : [],
          technicianRewards: {
            enabled: active.technicianRewards?.enabled !== false,
            coinsPerRupee: active.technicianRewards?.coinsPerRupee ?? 100,
            onTimeArrivalBonusCoins: active.technicianRewards?.onTimeArrivalBonusCoins ?? 50,
            onTimeArrivalEnabled: active.technicianRewards?.onTimeArrivalEnabled !== false,
            fiveStarRatingBonusCoins: active.technicianRewards?.fiveStarRatingBonusCoins ?? 100,
            fiveStarRatingEnabled: active.technicianRewards?.fiveStarRatingEnabled !== false,
            weeklyMilestoneBonusCoins: active.technicianRewards?.weeklyMilestoneBonusCoins ?? 500,
            weeklyMilestoneThresholdJobs: active.technicianRewards?.weeklyMilestoneThresholdJobs ?? 20,
            weeklyMilestoneEnabled: active.technicianRewards?.weeklyMilestoneEnabled !== false,
            zeroCancellationStreakBonusCoins: active.technicianRewards?.zeroCancellationStreakBonusCoins ?? 250,
            zeroCancellationStreakDays: active.technicianRewards?.zeroCancellationStreakDays ?? 7,
            zeroCancellationStreakEnabled: active.technicianRewards?.zeroCancellationStreakEnabled !== false,
          },
        };
        setForm(mapped);
        setSavedBaseline(mapped);
      }
      setPolicyHistory(Array.isArray(history) ? history : []);
    } catch (err) {
      console.error("[useRewardPolicy] load error:", err);
      setError(err?.message || "Failed to load rewards policy");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPolicy();
  }, [loadPolicy]);

  // Track whether form has unsaved modifications
  const isDirty = useMemo(() => {
    return JSON.stringify(form) !== JSON.stringify(savedBaseline);
  }, [form, savedBaseline]);

  const updateField = useCallback((field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  }, []);

  const updateTechField = useCallback((field, value) => {
    setForm((prev) => ({
      ...prev,
      technicianRewards: {
        ...prev.technicianRewards,
        [field]: value,
      },
    }));
  }, []);

  const resetForm = useCallback(() => {
    setForm(savedBaseline);
  }, [savedBaseline]);

  const handleSaveConfirmed = useCallback(async () => {
    try {
      setSaving(true);
      const payload = {
        earningEnabled: Boolean(form.earningEnabled),
        redemptionEnabled: Boolean(form.redemptionEnabled),
        rewardRateBps: toIntOrUndefined(form.rewardRateBps),
        maxRedemptionPct: toIntOrUndefined(form.maxRedemptionPct),
        minRedeemCoins: toIntOrUndefined(form.minRedeemCoins),
        redemptionReservationMinutes: toIntOrUndefined(form.redemptionReservationMinutes),
        refundRestoresRedeemedCoins: Boolean(form.refundRestoresRedeemedCoins),
        minEligiblePaise: toIntOrUndefined(form.minEligiblePaise) ?? 0,
        maxCoinsPerBooking: toIntOrUndefined(form.maxCoinsPerBooking),
        expiryMonths: toIntOrUndefined(form.expiryMonths),
        notes: form.notes || "",
        serviceEligibilityMode: form.serviceEligibilityMode || "ALL",
        applicableServiceIds: form.serviceEligibilityMode === "SELECTED" ? form.applicableServiceIds : [],
        excludedServiceIds: form.serviceEligibilityMode === "EXCLUDED" ? form.excludedServiceIds : [],
        technicianRewards: {
          enabled: Boolean(form.technicianRewards?.enabled),
          coinsPerRupee: toIntOrUndefined(form.technicianRewards?.coinsPerRupee) ?? 100,
          onTimeArrivalBonusCoins: toIntOrUndefined(form.technicianRewards?.onTimeArrivalBonusCoins) ?? 50,
          onTimeArrivalEnabled: Boolean(form.technicianRewards?.onTimeArrivalEnabled),
          fiveStarRatingBonusCoins: toIntOrUndefined(form.technicianRewards?.fiveStarRatingBonusCoins) ?? 100,
          fiveStarRatingEnabled: Boolean(form.technicianRewards?.fiveStarRatingEnabled),
          weeklyMilestoneBonusCoins: toIntOrUndefined(form.technicianRewards?.weeklyMilestoneBonusCoins) ?? 500,
          weeklyMilestoneThresholdJobs: toIntOrUndefined(form.technicianRewards?.weeklyMilestoneThresholdJobs) ?? 20,
          weeklyMilestoneEnabled: Boolean(form.technicianRewards?.weeklyMilestoneEnabled),
          zeroCancellationStreakBonusCoins: toIntOrUndefined(form.technicianRewards?.zeroCancellationStreakBonusCoins) ?? 250,
          zeroCancellationStreakDays: toIntOrUndefined(form.technicianRewards?.zeroCancellationStreakDays) ?? 7,
          zeroCancellationStreakEnabled: Boolean(form.technicianRewards?.zeroCancellationStreakEnabled),
        },
      };

      const res = await createRewardPolicy(payload);
      if (res?.success) {
        toast({
          title: "Policy Saved Successfully",
          description: `Reward policy updated to version ${res?.result?.version || "active"}.`,
          status: "success",
          duration: 3500,
          isClosable: true,
        });
        setConfirmModalOpen(false);
        await loadPolicy();
      } else {
        throw new Error(res?.message || "Failed to update policy");
      }
    } catch (err) {
      console.error("[useRewardPolicy] save error:", err);
      toast({
        title: "Failed to Save Policy",
        description: err?.message || "An unexpected error occurred while saving policy.",
        status: "error",
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setSaving(false);
    }
  }, [form, loadPolicy, toast]);

  return {
    loading,
    saving,
    error,
    policyData,
    policyHistory,
    form,
    setForm,
    updateField,
    updateTechField,
    resetForm,
    isDirty,
    confirmModalOpen,
    setConfirmModalOpen,
    handleSaveConfirmed,
    reloadPolicy: loadPolicy,
  };
}
