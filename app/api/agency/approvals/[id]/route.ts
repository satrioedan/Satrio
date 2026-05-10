import { NextResponse }  from "next/server";
import { getAgencyContext } from "@/lib/agency/context";
import { prisma }           from "@/lib/prisma";
import { z }                from "zod";

type P = { params: Promise<{ id: string }> };

const actionSchema = z.object({
  action:          z.enum(["submit","approve","reject","request_revision","publish"]),
  comment:         z.string().optional(),
  rejectionReason: z.string().optional(),
});

export async function GET(_: Request, { params }: P) {
  const ctx    = await getAgencyContext();
  const { id } = await params;

  const approval = await prisma.contentApproval.findFirst({
    where:   { id, agencyId: ctx.agencyId },
    include: {
      client:   { select: { id: true, name: true, email: true, logoUrl: true } },
      project:  { select: { id: true, name: true } },
      comments: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!approval) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ approval });
}

export async function PATCH(req: Request, { params }: P) {
  const ctx    = await getAgencyContext();
  const { id } = await params;
  const body   = await req.json();

  const approval = await prisma.contentApproval.findFirst({
    where: { id, agencyId: ctx.agencyId },
  });
  if (!approval) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Handle action shortcuts
  const parsed = actionSchema.safeParse(body);
  if (parsed.success) {
    const { action, comment, rejectionReason } = parsed.data;
    const now = new Date();
    let statusUpdate: any = {};

    switch (action) {
      case "submit":
        statusUpdate = { status: "PENDING_REVIEW", submittedAt: now };
        break;
      case "approve":
        statusUpdate = { status: "APPROVED", approvedAt: now, reviewedAt: now, reviewedBy: ctx.userId };
        break;
      case "reject":
        statusUpdate = { status: "REJECTED", rejectedAt: now, reviewedAt: now, reviewedBy: ctx.userId, rejectionReason };
        break;
      case "request_revision":
        statusUpdate = { status: "REVISION_REQUESTED", revisionCount: { increment: 1 }, reviewedAt: now };
        break;
      case "publish":
        statusUpdate = { status: "PUBLISHED" };
        break;
    }

    const updated = await prisma.contentApproval.update({
      where: { id },
      data:  statusUpdate,
    });

    // Add comment if provided
    if (comment) {
      await prisma.approvalComment.create({
        data: {
          approvalId:  id,
          authorId:    ctx.userId,
          authorName:  "Agency",
          authorRole:  "agency",
          content:     comment,
          isInternal:  false,
        },
      });
    }

    return NextResponse.json({ approval: updated });
  }

  // Generic update
  const updated = await prisma.contentApproval.update({
    where: { id },
    data: {
      title:        body.title        ?? undefined,
      description:  body.description  ?? undefined,
      agencyNotes:  body.agencyNotes  ?? undefined,
      videoUrl:     body.videoUrl     ?? undefined,
      imageUrls:    body.imageUrls    ?? undefined,
      thumbnailUrl: body.thumbnailUrl ?? undefined,
      caption:      body.caption      ?? undefined,
      hashtags:     body.hashtags     ?? undefined,
      dueDate:      body.dueDate      ? new Date(body.dueDate) : undefined,
    },
  });

  return NextResponse.json({ approval: updated });
}

export async function DELETE(_: Request, { params }: P) {
  const ctx    = await getAgencyContext();
  const { id } = await params;

  const approval = await prisma.contentApproval.findFirst({ where: { id, agencyId: ctx.agencyId } });
  if (!approval) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.contentApproval.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
