/**
 * Agency Context
 *
 * Resolves the current agency for a given authenticated user.
 * Supports three modes:
 *  1. Agency Owner  — user is the agency owner
 *  2. Agency Member — user is a team member
 *  3. Client User   — user has a client portal account
 */

import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";

export type AgencyRole = "OWNER" | "ADMIN" | "MANAGER" | "CREATOR" | "VIEWER";

export interface AgencyContext {
  agencyId: string;
  userId:   string;
  role:     AgencyRole;
  isOwner:  boolean;
}

export interface ClientContext {
  clientId:  string;
  agencyId:  string;
  userId:    string;
  clientName: string;
}

/**
 * Resolves the agency the current user belongs to (as owner or member).
 * Throws if the user has no agency association.
 */
export async function getAgencyContext(): Promise<AgencyContext> {
  const user = await requireUser();

  // Check if owner
  const ownedAgency = await prisma.agency.findUnique({
    where: { ownerId: user.id },
  });

  if (ownedAgency) {
    return {
      agencyId: ownedAgency.id,
      userId:   user.id,
      role:     "OWNER",
      isOwner:  true,
    };
  }

  // Check if member
  const membership = await prisma.agencyMember.findFirst({
    where: { userId: user.id, inviteStatus: "ACCEPTED" },
    select: { agencyId: true, role: true },
  });

  if (membership) {
    return {
      agencyId: membership.agencyId,
      userId:   user.id,
      role:     membership.role as AgencyRole,
      isOwner:  false,
    };
  }

  throw new Error("NO_AGENCY: This user has no agency. Create one first.");
}

/**
 * Like getAgencyContext but returns null instead of throwing.
 */
export async function getAgencyContextSafe(): Promise<AgencyContext | null> {
  try {
    return await getAgencyContext();
  } catch {
    return null;
  }
}

/**
 * Resolves the client context for a user who has a client portal account.
 */
export async function getClientContext(): Promise<ClientContext> {
  const user = await requireUser();

  const client = await prisma.client.findUnique({
    where:  { userId: user.id },
    select: { id: true, agencyId: true, name: true },
  });

  if (!client) throw new Error("NO_CLIENT: This user is not a client.");

  return {
    clientId:   client.id,
    agencyId:   client.agencyId,
    userId:     user.id,
    clientName: client.name,
  };
}

/**
 * Verify that the requesting user has at least the required role.
 */
export function assertRole(ctx: AgencyContext, required: AgencyRole): void {
  const hierarchy: AgencyRole[] = ["VIEWER", "CREATOR", "MANAGER", "ADMIN", "OWNER"];
  const userLevel     = hierarchy.indexOf(ctx.role);
  const requiredLevel = hierarchy.indexOf(required);
  if (userLevel < requiredLevel) {
    throw new Error(`FORBIDDEN: Requires role ${required}, but user has ${ctx.role}`);
  }
}

/**
 * Get full agency with white-label config for SSR.
 */
export async function getAgencyWithBranding(agencyId: string) {
  return prisma.agency.findUnique({
    where:   { id: agencyId },
    include: { whiteLabelConfig: true },
  });
}
