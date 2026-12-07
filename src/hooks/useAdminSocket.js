// src/hooks/useAdminSocket.js — privileged-session Socket.IO connection (live-only push).
//
// One persistent WebSocket-first connection per Owner/Admin layout.
// Drives real-time notifications, badge counts, booking/dispatch feeds,
// technician/KYC updates, complaints/penalties, ratings, finance/payouts,
// and live Admin access updates without timer-based REST polling.
import { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { useAppDispatch, useAppSelector } from "store/hooks";
import {
  selectAuthInitialized,
  selectIsPrivileged,
  selectSessionVerified,
  selectUser,
  verifySession,
} from "store/slices/authSlice";
import {
  applySocketCounts,
  fetchInboxUnreadCount,
  pushInboxNotification,
  setSocketStatus,
} from "store/slices/notificationsSlice";
import { getToken, getRefreshToken, handleSessionExpiry } from "views/utils/axiosInstance";
import { refreshSession } from "views/utils/tokenRefresh";
import { resolveSocketUrl } from "config/apiConfig";

export const ADMIN_SOCKET_STATUS_EVENT = "rt:socket_status";
export const ADMIN_PRODUCT_FLOW_EVENT = "admin_product_flow_updated";
export const ADMIN_SCHEDULED_POOL_EVENT = "rt:scheduled_pool_event";
export const ADMIN_BOOKING_EVENT = "rt:booking_event";
export const ADMIN_DISPATCH_EVENT = "rt:dispatch_event";
export const ADMIN_TECHNICIAN_EVENT = "rt:technician_event";
export const ADMIN_COMPLAINT_EVENT = "rt:complaint_event";
export const ADMIN_RATING_EVENT = "rt:rating_event";
export const ADMIN_FINANCE_EVENT = "rt:finance_event";
export const ADMIN_ACCESS_EVENT = "rt:access_updated";

const PRODUCT_EVENTS = [
  ["product_quote_request:changed", "quote_request"],
  ["product_quotation:changed", "quotation"],
  ["product_booking:changed", "booking"],
];

const SCHEDULED_POOL_EVENTS = [
  "scheduled_pool_escalated",
  "scheduled_pool_overdue",
  "scheduled_pool_claimed",
  "scheduled_pool_reopened",
  "scheduled_pool_new_job",
  "scheduled_pool_assigned",
  "scheduled_pool_reassigned",
];

const BOOKING_EVENTS = [
  "new_booking",
  "booking_assigned",
  "booking_rescheduled",
  "booking_cancelled",
  "booking_at_risk",
  "booking_overdue_reschedule_offer",
  "booking:accepted",
  "booking:started",
  "booking:arrived",
  "booking:completed",
  "booking_completed",
  "booking:cancelled",
  "booking:rebroadcast",
  "booking:payment_overdue",
  "technician_started_travel",
  "technician_arrived",
  "customer_no_show_reported",
  "customer_no_show_confirmed",
];

const DISPATCH_EVENTS = [
  "dispatch:updated",
  "booking_at_risk",
  "booking:rebroadcast",
  "scheduled_pool_escalated",
  "scheduled_pool_overdue",
  "new_booking",
];

const TECHNICIAN_EVENTS = [
  "technician:changed",
  "technician:profile_updated",
  "technician:skills_updated",
  "technician:location_update",
  "technician:offline",
  "permission_status_changed",
];

const COMPLAINT_EVENTS = [
  "complaint:new",
  "complaint:updated",
  "complaint:received",
  "complaint:under_review",
  "complaint:rejected",
  "complaint:resolved_in_favour",
  "complaint:status_updated",
  "complaint:sla_breach",
  "complaint:sla_escalated",
  "penalty:state",
  "penalty:applied",
  "penalty:cleared",
  "refund:manual_review",
];

const RATING_EVENTS = ["rating:changed"];

const FINANCE_EVENTS = [
  "payment_success",
  "payment:status",
  "withdrawal:requested",
  "withdrawal:state",
  "auto_payout_paid",
  "refund:initiated",
  "refund:processed",
  "refund:failed",
  "refund:manual_review",
  "wallet:updated",
  "clawback:applied",
  "booking:payment_overdue",
];

const dispatchWindowDomainEvent = (windowEventName, socketEventName, payload) => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(windowEventName, {
      detail: { event: socketEventName, payload },
    })
  );
};

export const useAdminSocket = () => {
  const dispatch = useAppDispatch();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isPrivileged = useAppSelector(selectIsPrivileged);
  const sessionVerified = useAppSelector(selectSessionVerified);
  const currentUser = useAppSelector(selectUser);
  const currentUserIdRef = useRef(null);
  const socketRef = useRef(null);

  currentUserIdRef.current = String(currentUser?._id || currentUser?.id || "");

  useEffect(() => {
    if (!authInitialized || !isPrivileged || !sessionVerified) return undefined;

    const token = getToken();
    if (!token) return undefined;

    dispatch(setSocketStatus("connecting"));

    const socket = io(resolveSocketUrl(), {
      transports: ["websocket", "polling"],
      auth: { token },
      reconnection: true,
      reconnectionAttempts: Infinity,
      timeout: 10000,
    });
    socketRef.current = socket;

    let hasConnectedOnce = false;
    const registeredHandlers = [];
    const bindSocketEvent = (socketEvent, handler) => {
      socket.on(socketEvent, handler);
      registeredHandlers.push([socketEvent, handler]);
    };

    const registerDomainGroup = (socketEvents, windowEventName) => {
      socketEvents.forEach((socketEvent) => {
        bindSocketEvent(socketEvent, (payload) => {
          dispatchWindowDomainEvent(windowEventName, socketEvent, payload);
        });
      });
    };

    bindSocketEvent("connect", () => {
      const status = hasConnectedOnce ? "reconnected" : "connected";
      hasConnectedOnce = true;
      dispatch(setSocketStatus("connected"));
      window.dispatchEvent(
        new CustomEvent(ADMIN_SOCKET_STATUS_EVENT, { detail: { status } })
      );
    });

    bindSocketEvent("disconnect", () => {
      dispatch(setSocketStatus("disconnected"));
    });

    const handleReconnectAttempt = () => {
      dispatch(setSocketStatus("reconnecting"));
    };
    socket.io.on("reconnect_attempt", handleReconnectAttempt);

    bindSocketEvent("admin:unread_counts_updated", (payload) => {
      const counts = payload?.counts || payload;
      if (counts && typeof counts === "object") {
        dispatch(applySocketCounts(counts));
      }
    });

    bindSocketEvent("notification:new", (payload) => {
      dispatch(pushInboxNotification(payload));
    });

    bindSocketEvent("admin:inbox_updated", () => {
      dispatch(fetchInboxUnreadCount());
    });

    bindSocketEvent("admin:access_updated", (payload) => {
      const targetUserId = String(payload?.userId || "");
      if (targetUserId && targetUserId === currentUserIdRef.current) {
        dispatch(verifySession());
      }
      dispatchWindowDomainEvent(ADMIN_ACCESS_EVENT, "admin:access_updated", payload);
    });

    PRODUCT_EVENTS.forEach(([socketEvent, entity]) => {
      bindSocketEvent(socketEvent, (payload) => {
        window.dispatchEvent(
          new CustomEvent(ADMIN_PRODUCT_FLOW_EVENT, {
            detail: { entity, payload },
          })
        );
      });
    });

    bindSocketEvent("payment_success", (payload) => {
      if (payload?.itemType === "product") {
        window.dispatchEvent(
          new CustomEvent(ADMIN_PRODUCT_FLOW_EVENT, {
            detail: { entity: "payment", payload },
          })
        );
      }
    });

    registerDomainGroup(SCHEDULED_POOL_EVENTS, ADMIN_SCHEDULED_POOL_EVENT);
    registerDomainGroup(BOOKING_EVENTS, ADMIN_BOOKING_EVENT);
    registerDomainGroup(DISPATCH_EVENTS, ADMIN_DISPATCH_EVENT);
    registerDomainGroup(TECHNICIAN_EVENTS, ADMIN_TECHNICIAN_EVENT);
    registerDomainGroup(COMPLAINT_EVENTS, ADMIN_COMPLAINT_EVENT);
    registerDomainGroup(RATING_EVENTS, ADMIN_RATING_EVENT);
    registerDomainGroup(FINANCE_EVENTS, ADMIN_FINANCE_EVENT);

    const handleSessionEnd = (payload) => {
      socket.disconnect();
      handleSessionExpiry(
        payload?.message ||
          "Your session was ended. Please log in again."
      );
    };

    bindSocketEvent("session:replaced", handleSessionEnd);
    bindSocketEvent("session:revoked", handleSessionEnd);

    const handleTokenRefreshed = (event) => {
      const nextToken = event?.detail?.token;
      if (nextToken) socket.auth = { token: nextToken };
    };

    let reconnectAttemptInFlight = false;
    bindSocketEvent("connect_error", async (error) => {
      dispatch(setSocketStatus("reconnecting"));
      const message = String(error?.message || "");
      if (!/auth|token|session|revoked|expired/i.test(message)) return;
      if (reconnectAttemptInFlight) return;
      reconnectAttemptInFlight = true;
      try {
        const refreshToken = getRefreshToken();
        if (refreshToken) {
          const nextToken = await refreshSession({ staleToken: getToken() });
          if (nextToken) {
            socket.auth = { token: nextToken };
            if (!socket.connected) socket.connect();
          }
        }
      } catch (err) {
        console.warn("Socket authentication blip (non-terminal):", err?.message);
      } finally {
        reconnectAttemptInFlight = false;
      }
    });

    window.addEventListener("rt:auth-refreshed", handleTokenRefreshed);

    return () => {
      registeredHandlers.forEach(([socketEvent, handler]) => {
        socket.off(socketEvent, handler);
      });
      socket.io.off("reconnect_attempt", handleReconnectAttempt);
      window.removeEventListener("rt:auth-refreshed", handleTokenRefreshed);
      socket.disconnect();
      if (socketRef.current === socket) {
        socketRef.current = null;
        dispatch(setSocketStatus("idle"));
      }
    };
  }, [authInitialized, isPrivileged, sessionVerified, dispatch]);

  return socketRef;
};

export default useAdminSocket;
