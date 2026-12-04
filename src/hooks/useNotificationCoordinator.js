// src/hooks/useNotificationCoordinator.js — socket-only notification sync coordinator.
//
// Zero interval polling and zero focus/visibility REST polling.
// Performs one initial fetch on privileged session mount, relies on Socket.IO
// push events (`admin:unread_counts_updated`, `notification:new`,
// `admin:inbox_updated`) for live updates, and runs a single catch-up fetch
// only when the socket reconnects after a disconnect or across localStorage tabs.
import { useEffect, useCallback } from "react";
import { useAppDispatch, useAppSelector } from "store/hooks";
import {
  fetchModuleCounts,
  fetchInboxUnreadCount,
  syncCountsFromStorage,
  COUNTS_STORAGE_KEY,
} from "store/slices/notificationsSlice";
import { selectAuthInitialized, selectIsPrivileged } from "store/slices/authSlice";
import { ADMIN_SOCKET_STATUS_EVENT } from "./useAdminSocket";

export const useNotificationCoordinator = () => {
  const dispatch = useAppDispatch();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isPrivileged = useAppSelector(selectIsPrivileged);
  const canSync = authInitialized && isPrivileged;

  const refreshCounts = useCallback(() => {
    if (!canSync) return;
    dispatch(fetchModuleCounts());
  }, [dispatch, canSync]);

  const refreshInboxCount = useCallback(() => {
    if (!canSync) return;
    dispatch(fetchInboxUnreadCount());
  }, [dispatch, canSync]);

  useEffect(() => {
    if (!canSync) return undefined;

    // Initial hydration on privileged session start.
    refreshCounts();
    refreshInboxCount();

    // Cross-tab sync when another tab persists updated unread counts.
    const handleStorageChange = (e) => {
      if (e.key === COUNTS_STORAGE_KEY && e.newValue) {
        try {
          dispatch(syncCountsFromStorage(JSON.parse(e.newValue)));
        } catch (err) {
          // Malformed payload — ignore.
        }
      }
    };

    // In-tab custom event after marking module items read.
    const handleCustomEvent = () => {
      setTimeout(() => {
        refreshCounts();
      }, 0);
    };

    // One-shot catch-up sync after a dropped WebSocket reconnects.
    const handleSocketStatus = (e) => {
      if (e?.detail?.status === "reconnected") {
        refreshCounts();
        refreshInboxCount();
      }
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("admin_unread_counts_updated", handleCustomEvent);
    window.addEventListener(ADMIN_SOCKET_STATUS_EVENT, handleSocketStatus);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("admin_unread_counts_updated", handleCustomEvent);
      window.removeEventListener(ADMIN_SOCKET_STATUS_EVENT, handleSocketStatus);
    };
  }, [dispatch, canSync, refreshCounts, refreshInboxCount]);

  return { refreshCounts, refreshInboxCount };
};

export default useNotificationCoordinator;
