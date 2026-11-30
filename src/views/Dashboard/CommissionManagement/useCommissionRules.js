import { useCallback, useEffect, useState } from "react";
import { useAppDispatch } from "store/hooks";
import { fetchServices } from "store/slices/referenceSlice";
import { listServiceCommissions } from "api/commission";
import { normalizeServiceCommission } from "./normalizers";

const PAGE_LIMIT = 100;
const MAX_PAGES = 10;

export default function useCommissionRules() {
  const dispatch = useAppDispatch();
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [meta, setMeta] = useState({
    total: 0,
    partial: false,
    maxAllowedPercentage: 60,
    platformFallbackPercentage: 0,
  });

  const load = useCallback(
    async ({ force = false } = {}) => {
      setIsLoading(true);
      setError(null);

      try {
        let services = [];
        try {
          const result = await dispatch(fetchServices({ force })).unwrap();
          services = Array.isArray(result?.list) ? result.list : [];
        } catch (servicesError) {
          services = [];
        }

        const serviceById = new Map(
          services.map((service) => [
            String(service._id || service.id),
            service,
          ])
        );

        const collected = [];
        let page = 1;
        let totalPages = 1;
        let maxAllowedPercentage = 60;
        let platformFallbackPercentage = 0;

        do {
          const { data, error: apiError } = await listServiceCommissions({
            page,
            limit: PAGE_LIMIT,
          });
          if (apiError) throw new Error(apiError);

          const result = data?.result || {};
          const list = Array.isArray(result.services)
            ? result.services
            : [];
          collected.push(...list);

          totalPages = Math.max(1, Number(result.totalPages) || 1);
          maxAllowedPercentage =
            Number(result.maxAllowedPercentage) || maxAllowedPercentage;
          platformFallbackPercentage =
            Number(result.platformFallbackPercentage) ||
            platformFallbackPercentage;

          page += 1;
        } while (page <= totalPages && page <= MAX_PAGES);

        const normalized = collected.map((item) =>
          normalizeServiceCommission(item, serviceById)
        );

        setItems(normalized);
        setMeta({
          total: normalized.length,
          partial: totalPages > MAX_PAGES,
          maxAllowedPercentage,
          platformFallbackPercentage,
        });
        setLastUpdated(new Date());
      } catch (loadError) {
        setError(loadError);
        setItems([]);
      } finally {
        setIsLoading(false);
      }
    },
    [dispatch]
  );

  useEffect(() => {
    load();
  }, [load]);

  return {
    items,
    isLoading,
    error,
    meta,
    lastUpdated,
    reload: load,
  };
}
