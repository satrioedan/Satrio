import { Header }         from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }          from "@/lib/prisma";
import { redirect }        from "next/navigation";
import { AgencyDashboardClient } from "./agency-dashboard-client";

export const dynamic = "force-dynamic";

export default async function AgencyPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const agency = await prisma.agency.findUnique({
    where:   { ownerId: user.id },
    include: {
      members: {
        include: { user: { select: { id: true, name: true, email: true, imageUrl: true } } },
      },
      whiteLabelConfig: true,
      _count: { select: { clients: true } },
    },
  });

  // Stats
  const stats = agency ? await Promise.all([
    prisma.client.count({ where: { agencyId: agency.id } }),
    prisma.client.count({ where: { agencyId: agency.id, status: "ACTIVE" } }),
    prisma.contentApproval.count({ where: { agencyId: agency.id, status: { in: ["PENDING_REVIEW","IN_REVIEW"] } } }),
    prisma.invoice.aggregate({ where: { agencyId: agency.id, status: "PAID" }, _sum: { total: true } }),
    prisma.contentRequest.count({ where: { agencyId: agency.id, status: "OPEN" } }),
    prisma.clientProject.count({ where: { agencyId: agency.id, status: "ACTIVE" } }),
  ]) : [0,0,0,{ _sum: { total: 0 } },0,0];

  return (
    <div>
      <Header
        title="Agency Dashboard"
        description="Manage your agency, clients, projects and team"
      />
      <div className="p-6">
        <AgencyDashboardClient
          initialAgency={agency ? {
            id:           agency.id,
            name:         agency.name,
            slug:         agency.slug,
            description:  agency.description,
            logoUrl:      agency.logoUrl,
            websiteUrl:   agency.websiteUrl,
            industry:     agency.industry,
            plan:         agency.plan as any,
            isActive:     agency.isActive,
            totalClients: agency.totalClients,
            activeClients:agency.activeClients,
            totalProjects:agency.totalProjects,
            totalRevenue: agency.totalRevenue,
            createdAt:    agency.createdAt.toISOString(),
          } : null}
          stats={{
            totalClients:      stats[0] as number,
            activeClients:     stats[1] as number,
            pendingApprovals:  stats[2] as number,
            totalRevenuePaid:  (stats[3] as any)._sum.total ?? 0,
            openRequests:      stats[4] as number,
            activeProjects:    stats[5] as number,
          }}
          members={(agency?.members ?? []).map((m) => ({
            id:          m.id,
            userId:      m.userId,
            agencyId:    m.agencyId,
            role:        m.role as any,
            inviteStatus:m.inviteStatus as any,
            joinedAt:    m.joinedAt?.toISOString() ?? null,
            user: {
              id:       m.user.id,
              name:     m.user.name,
              email:    m.user.email,
              imageUrl: m.user.imageUrl,
            },
          }))}
        />
      </div>
    </div>
  );
}
