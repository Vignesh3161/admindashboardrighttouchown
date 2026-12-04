// src/api/cancellations.js — Owner cancellation policy & fee management
import apiClient, { handle } from "./client";

export const getCancellationPolicies = () =>
  handle(apiClient.get("/admin/cancellation-policies"));

export const saveCancellationPolicy = (bookingType, rules) =>
  handle(
    apiClient.put(`/admin/cancellation-policies/${bookingType}`, { rules })
  );

export const publishCancellationPolicy = (bookingType, rules) =>
  handle(
    apiClient.post(`/admin/cancellation-policies/${bookingType}/publish`, {
      rules,
    })
  );

export const getRecentCancellations = (params = {}) =>
  handle(apiClient.get("/admin/cancellations", { params }));

export const getCancellationDetail = (bookingId) =>
  handle(apiClient.get(`/admin/cancellations/${bookingId}`));

export const updateCancellationNote = (bookingId, note) =>
  handle(
    apiClient.put(`/admin/cancellations/${bookingId}/note`, { note })
  );

export const recordCancellationManualRefund = (bookingId, body) =>
  handle(
    apiClient.post(`/admin/cancellations/${bookingId}/manual-refund`, body)
  );

export const waiveCancellationFee = (bookingId, reason) =>
  handle(
    apiClient.post(`/admin/cancellations/${bookingId}/waive`, { reason })
  );

export const collectCancellationFee = (bookingId, reference) =>
  handle(
    apiClient.post(`/admin/cancellations/${bookingId}/collect`, { reference })
  );
