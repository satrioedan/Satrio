import { Header }         from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }          from "@/lib/prisma";
import { ClientsClient }   from "./clients-client";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const user = await getOrCreateUser();
  if (!user) return null;

  const agency = await prisma.agency.findUnique({ where: { ownerId: user.id } });
  if (!agency) return <div className="p-6 text-muted-foreground">Create your agency first.</div>;

  const [clients, stats] = await Promise.all([
    prisma.client.findMany({
      where:   { agencyId: agency.id },
      orderBy: { createdAt: "desc" },
      take:    50,
      include: { _count: { select: { projects: true, approvals: true, invoices: true } } },
    }),
    prisma.client.groupBy({
      by:    ["status"],
      where: { agencyId: agency.id },
      _count: true,
    }),
  ]);

  return (
    <div>
      <Header title="Clients" description="Manage all client accounts and portal access" />
      <div className="p-6">
        <ClientsClient
          agencyId={agency.id}
          initialClients={clients.map((c) => ({
            id:              c.id,
            agencyId:        c.agencyId,
            name:            c.name,
            email:           c.email,
            company:         c.company,
            logoUrl:         c.logoUrl,
            phone:           c.phone,
            timezone:        c.timezone,
            currency:        c.currency,
            status:          c.status as any,
            portalEnabled:   c.portalEnabled,
            monthlyRetainer: c.monthlyRetainer ? Number(c.monthlyRetainer) : null,
            notes:           c.notes,
            tags:            c.tags,
            createdAt:       c.createdAt.toISOString(),
            _count:          c._count,
          }))}
        />
      </div>
    </div>
  );
}
