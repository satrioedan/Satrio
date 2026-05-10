/**
 * Agency Permission Matrix
 * Fine-grained permissions per resource × role
 */

export type AgencyRole = "OWNER" | "ADMIN" | "MANAGER" | "CREATOR" | "VIEWER";

export type Permission =
  // Agency
  | "agency:update"
  | "agency:delete"
  | "agency:invite_members"
  | "agency:remove_members"
  | "agency:view_billing"
  // Clients
  | "client:create"
  | "client:update"
  | "client:delete"
  | "client:view"
  // Projects
  | "project:create"
  | "project:update"
  | "project:delete"
  | "project:view"
  // Approvals
  | "approval:create"
  | "approval:submit"
  | "approval:review"
  | "approval:approve"
  | "approval:view"
  // Invoices
  | "invoice:create"
  | "invoice:update"
  | "invoice:delete"
  | "invoice:view"
  | "invoice:send"
  // White Label
  | "whitelabel:update"
  | "whitelabel:view"
  // Analytics
  | "analytics:view"
  | "analytics:export";

const ROLE_PERMISSIONS: Record<AgencyRole, Permission[]> = {
  OWNER: [
    "agency:update","agency:delete","agency:invite_members","agency:remove_members","agency:view_billing",
    "client:create","client:update","client:delete","client:view",
    "project:create","project:update","project:delete","project:view",
    "approval:create","approval:submit","approval:review","approval:approve","approval:view",
    "invoice:create","invoice:update","invoice:delete","invoice:view","invoice:send",
    "whitelabel:update","whitelabel:view",
    "analytics:view","analytics:export",
  ],
  ADMIN: [
    "agency:update","agency:invite_members","agency:remove_members","agency:view_billing",
    "client:create","client:update","client:delete","client:view",
    "project:create","project:update","project:delete","project:view",
    "approval:create","approval:submit","approval:review","approval:approve","approval:view",
    "invoice:create","invoice:update","invoice:view","invoice:send",
    "whitelabel:update","whitelabel:view",
    "analytics:view","analytics:export",
  ],
  MANAGER: [
    "agency:invite_members",
    "client:create","client:update","client:view",
    "project:create","project:update","project:view",
    "approval:create","approval:submit","approval:review","approval:view",
    "invoice:create","invoice:view","invoice:send",
    "whitelabel:view",
    "analytics:view",
  ],
  CREATOR: [
    "client:view",
    "project:view",
    "approval:create","approval:submit","approval:view",
    "analytics:view",
  ],
  VIEWER: [
    "client:view",
    "project:view",
    "approval:view",
    "analytics:view",
  ],
};

export function hasPermission(role: AgencyRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function assertPermission(role: AgencyRole, permission: Permission): void {
  if (!hasPermission(role, permission)) {
    throw new Error(`FORBIDDEN: Missing permission "${permission}" for role "${role}"`);
  }
}

export function getPermissions(role: AgencyRole): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export const ROLE_LABELS: Record<AgencyRole, string> = {
  OWNER:   "Owner",
  ADMIN:   "Admin",
  MANAGER: "Manager",
  CREATOR: "Creator",
  VIEWER:  "Viewer",
};

export const ROLE_DESCRIPTIONS: Record<AgencyRole, string> = {
  OWNER:   "Full access to everything including billing and deletion",
  ADMIN:   "Full access except agency deletion",
  MANAGER: "Manage clients, projects, approvals and invoices",
  CREATOR: "Create and submit content for approval",
  VIEWER:  "Read-only access to clients and projects",
};
