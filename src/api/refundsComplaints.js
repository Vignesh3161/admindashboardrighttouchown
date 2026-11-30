// src/api/refundsComplaints.js  — Refunds & Complaints APIs
import apiClient, { handle } from "./client";

export const previewRefund = (body) =>
  handle(apiClient.post("/admin/refunds/preview", body));

export const createRefund = (body) =>
  handle(apiClient.post("/admin/refunds", body));

export const approveRefund = (refundId, approvedBy) => {
  const payload = typeof approvedBy === "object" ? approvedBy : { approvedBy };
  return handle(apiClient.post(`/admin/refunds/${refundId}/approve`, payload));
};

export const retryRefund = (refundId) =>
  handle(apiClient.post(`/admin/refunds/${refundId}/retry`));

export const customerPayoutRefund = (refundId, destination) => {
  const payload =
    typeof destination === "object" && destination.destination
      ? destination
      : { refundId, destination };
  return handle(apiClient.post(`/admin/refunds/${refundId}/customer-payout`, payload));
};

export const listRefunds = (params) => {
  const options = typeof params === "string" ? { status: params } : params;
  return handle(apiClient.get("/admin/refunds", { params: options }));
};

export const listComplaints = (params) => {
  const options = typeof params === "string" ? { status: params } : params;
  return handle(apiClient.get("/admin/complaints", { params: options }));
};

export const getComplaintDetail = (id) =>
  handle(apiClient.get(`/admin/complaints/${id}`));

export const rejectComplaint = (id, body) => {
  const payload = typeof body === "object" ? body : { reason: body || "" };
  return handle(apiClient.post(`/admin/complaints/${id}/reject`, payload));
};

export const getComplaintCategories = () =>
  handle(apiClient.get("/admin/complaints/categories"));

export const updateComplaintStatus = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/status`, body));

export const recommendPenalty = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/penalty/recommend`, body));

export const approvePenalty = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/penalty/approve`, body));

export const rejectPenalty = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/penalty/reject`, body));

export const waivePenalty = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/penalty/waive`, body));

export const recommendPenaltyReversal = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/penalty/reversal/recommend`, body));

export const approvePenaltyReversal = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/penalty/reversal/approve`, body));

export const rejectPenaltyReversal = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/penalty/reversal/reject`, body));

export const getPenaltyPolicy = () =>
  handle(apiClient.get("/admin/penalties/policy"));

export const updatePenaltyPolicy = (body) =>
  handle(apiClient.put("/admin/penalties/policy", body));

export const listPenaltyPolicies = (params) =>
  handle(apiClient.get("/admin/penalties/policies", { params }));

export const upsertPenaltyPolicyRule = (body) =>
  handle(apiClient.post("/admin/penalties/policies", body));

export const updatePenaltyPolicyRule = (policyId, body) =>
  handle(apiClient.put(`/admin/penalties/policies/${policyId}`, body));

