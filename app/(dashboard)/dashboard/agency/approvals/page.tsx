import { Header }         from "@/components/layout/header";
import { getOrCreateUser } from "@/lib/auth";
import { prisma }          from "@/lib/prisma";
import { ApprovalsClient } from "./approvals-client";

export const dynamic = "force-dynamic";

export default async function ApprovalsPage() {
  const user = await getOrCreateUser();
  if (!user) return null;
  const agency = await prisma.agency.findUnique({ where: { ownerId: user.id } });
  if (!agency) return <div className="p-6 text-muted-foreground">Create your agency first.</div>;

  const [approvals, clients] = await Promise.all([
    prisma.contentApproval.findMany({
      where:   { agencyId: agency.id },
      orderBy: { createdAt: "desc" },
      take:    50,
      include: {
        client:  { select: { id: true, name: true, logoUrl: true } },
        project: { select: { id: true, name: true } },
        comments:{ orderBy: { createdAt: "asc" } },
      },
    }),
    prisma.client.findMany({
      where:   { agencyId: agency.id },
      select:  { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div>
      <Header title="Content Approvals" description="Manage content review and approval workflow" />
      <div className="p-6">
        <ApprovalsClient
          agencyId={agency.id}
          initialApprovals={approvals.map((a) => ({
            id:             a.id,
            clientId:       a.clientId,
            projectId:      a.projectId,
            title:          a.title,
            description:    a.description,
            contentType:    a.contentType,
            status:         a.status as any,
            priority:       a.priority,
            videoUrl:       a.videoUrl,
            imageUrls:      a.imageUrls,
            thumbnailUrl:   a.thumbnailUrl,
            caption:        a.caption,
            hashtags:       a.hashtags,
            platform:       a.platform,
            scheduledAt:    a.scheduledAt?.toISOString() ?? null,
            clientFeedback: a.clientFeedback,
            agencyNotes:    a.agencyNotes,
            revisionCount:  a.revisionCount,
            dueDate:        a.dueDate?.toISOString() ?? null,
            approvedAt:     a.approvedAt?.toISOString() ?? null,
            rejectedAt:     a.rejectedAt?.toISOString() ?? null,
            createdAt:      a.createdAt.toISOString(),
            client:         a.client,
            comments:       a.comments.map((c) => ({
              id:           c.id,
              approvalId:   c.approvalId,
              authorName:   c.authorName,
              authorRole:   c.authorRole,
              content:      c.content,
              isInternal:   c.isInternal,
              createdAt:    c.createdAt.toISOString(),
            })),
          }))}
          clients={clients}
        />
      </div>
    </div>
  );
}
