import { useCallback, useEffect, useState } from "react";
import { getAllBookings } from "api/bookingsReports";

const PAGE_SIZE = 50;

export default function useBookings() {
  const [bookings, setBookings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [hasMore, setHasMore] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchPage = useCallback(async (skip, append) => {
    if (append) {
      setIsLoadingMore(true);
    } else {
      setIsLoading(true);
      setError(null);
    }

    try {
      const { data, error: apiError } = await getAllBookings({
        limit: PAGE_SIZE,
        skip,
      });
      if (apiError) throw new Error(apiError);

      const result = data?.result || {};
      const list = Array.isArray(result.bookings)
        ? result.bookings
        : Array.isArray(result)
        ? result
        : [];

      setBookings((previous) => (append ? [...previous, ...list] : list));
      setHasMore(list.length === PAGE_SIZE);
      setLastUpdated(new Date());
    } catch (loadError) {
      if (!append) {
        setError(loadError);
        setBookings([]);
      }
    } finally {
      if (append) {
        setIsLoadingMore(false);
      } else {
        setIsLoading(false);
      }
    }
  }, []);

  const reload = useCallback(() => fetchPage(0, false), [fetchPage]);
  const loadMore = useCallback(
    () => fetchPage(bookings.length, true),
    [bookings.length, fetchPage]
  );

  useEffect(() => {
    reload();
  }, [reload]);

  return {
    bookings,
    isLoading,
    isLoadingMore,
    error,
    hasMore,
    lastUpdated,
    reload,
    loadMore,
  };
}
