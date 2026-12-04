// src/api/refundsComplaints.js  — Refunds & Complaints APIs
import apiClient, { handle } from "./client";

export const previewRefund = (body) =>
  handle(apiClient.post("/admin/refunds/preview", body));

export const createRefund = (body) =>
  handle(apiClient.post("/admin/refunds", body));

export const verifyRefund = (refundId, body = {}) =>
  handle(apiClient.post(`/admin/refunds/${refundId}/verify`, body));

export const approveRefund = (refundId, approvedBy) => {
  const payload = typeof approvedBy === "object" ? approvedBy : { approvedBy };
  return handle(apiClient.post(`/admin/refunds/${refundId}/approve`, payload));
};

export const rejectRefund = (refundId, body = {}) =>
  handle(apiClient.post(`/admin/refunds/${refundId}/reject`, body));

export const executeRefund = (refundId, body = {}) =>
  handle(apiClient.post(`/admin/refunds/${refundId}/execute`, body));

export const retryRefund = (refundId) =>
  handle(apiClient.post(`/admin/refunds/${refundId}/retry`));

export const getRefundDetail = (refundId) =>
  handle(apiClient.get(`/admin/refunds/${refundId}`));

export const approveCustomerPayoutRefund = (payoutId, body = {}) =>
  handle(apiClient.post(`/admin/refunds/customer-payout/${payoutId}/approve`, body));

export const recordCustomerPayoutRefund = (payoutId, body) =>
  handle(
    apiClient.post(`/admin/refunds/customer-payout/${payoutId}/record-transfer`, body)
  );

export const requestRefundAbandonment = (refundId, body) =>
  handle(apiClient.post(`/admin/refunds/${refundId}/abandon`, body));

export const approveRefundAbandonment = (refundId, body) =>
  handle(apiClient.post(`/admin/refunds/${refundId}/abandon/approve`, body));

export const recordComplaintManualRefund = (complaintId, body) =>
  handle(apiClient.post(`/admin/complaints/${complaintId}/manual-refund`, body));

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

export const applyPenaltyDirect = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/penalty/apply`, body));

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

export const decideAppeal = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/appeal/decide`, body));

export const reopenComplaint = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/reopen`, body));

export const assignComplaint = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/assign`, body));

export const addComplaintNote = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/notes`, body));

export const requestComplaintInfo = (id, body) =>
  handle(apiClient.post(`/admin/complaints/${id}/request-info`, body));

