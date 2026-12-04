import apiClient, { handle } from "./client";

export const listPrivilegedUsers = () => handle(apiClient.get("/admin/users"));

export const getAdminAccessCatalog = () =>
  handle(apiClient.get("/admin/users/access-catalog"));

export const createPrivilegedUser = (body) =>
  handle(apiClient.post("/admin/users", body));

export const changePrivilegedUserRole = (id, body) =>
  handle(apiClient.patch(`/admin/users/${id}/role`, body));

export const updatePrivilegedUserAccess = (id, body) =>
  handle(apiClient.patch(`/admin/users/${id}/access`, body));

