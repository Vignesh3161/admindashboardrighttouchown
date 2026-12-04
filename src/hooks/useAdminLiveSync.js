// src/hooks/useAdminLiveSync.js — reusable live-socket subscription hook for dashboard views.
import { useEffect, useRef } from "react";
import { ADMIN_SOCKET_STATUS_EVENT } from "./useAdminSocket";

/**
 * Subscribe the mounted screen to one or more window-bridged Socket.IO events
 * (and optional socket reconnect catch-up) with trailing debounce so rapid event
 * bursts coalesce into a single quiet UI sync.
 */
export const useAdminLiveSync = (
  events,
  onSync,
  { debounceMs = 450, enabled = true, syncOnReconnect = true } = {}
) => {
  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  const eventKey = Array.isArray(events) ? events.filter(Boolean).join("|") : "";

  useEffect(() => {
    if (!enabled || !eventKey || typeof window === "undefined") return undefined;

    const eventNames = eventKey.split("|");
    let timer = null;

    const triggerSync = (detail) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        if (typeof onSyncRef.current === "function") {
          onSyncRef.current(detail);
        }
      }, debounceMs);
    };

    const handleDomainEvent = (event) => {
      triggerSync({ type: event.type, detail: event.detail });
    };

    const handleSocketStatus = (event) => {
      if (syncOnReconnect && event?.detail?.status === "reconnected") {
        triggerSync({ type: ADMIN_SOCKET_STATUS_EVENT, detail: event.detail });
      }
    };

    eventNames.forEach((name) => window.addEventListener(name, handleDomainEvent));
    if (syncOnReconnect) {
      window.addEventListener(ADMIN_SOCKET_STATUS_EVENT, handleSocketStatus);
    }

    return () => {
      if (timer) clearTimeout(timer);
      eventNames.forEach((name) => window.removeEventListener(name, handleDomainEvent));
      if (syncOnReconnect) {
        window.removeEventListener(ADMIN_SOCKET_STATUS_EVENT, handleSocketStatus);
      }
    };
  }, [eventKey, debounceMs, enabled, syncOnReconnect]);
};

export default useAdminLiveSync;
