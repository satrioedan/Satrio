/**
 * Client-side approval actions (no auth – uses portal token)
 * POST /api/client-portal/:token/approve
 * Body: { approvalId, action: "approve"|"reject"|"request_revision", feedback, isPublic? }
 */
import { NextResponse } from "next/server";
import { prisma }       from "@/lib/prisma";
import { z }            from "zod";

type P = { params: Promise<{ token: string }> };

const schema = z.object({
  approvalId: z.string(),
  action:     z.enum(["approve","reject","request_revision"]),
  feedback:   z.string().optional(),
});

export async function POST(req: Request, { params }: P) {
  const { token } = await params;
  const body      = await req.json();
  const parsed    = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const client = await prisma.client.findUnique({ where: { portalToken: token } });
  if (!client || !client.portalEnabled) {
    return NextResponse.json({ error: "Invalid portal link" }, { status: 403 });
  }

  const approval = await prisma.contentApproval.findFirst({
    where: { id: parsed.data.approvalId, clientId: client.id },
  });
  if (!approval) return NextResponse.json({ error: "Approval not found" }, { status: 404 });

  const now = new Date();
  let statusUpdate: any = {};

  switch (parsed.data.action) {
    case "approve":
      statusUpdate = { status: "APPROVED", approvedAt: now, reviewedAt: now, clientFeedback: parsed.data.feedback };
      break;
    case "reject":
      statusUpdate = { status: "REJECTED", rejectedAt: now, reviewedAt: now, clientFeedback: parsed.data.feedback };
      break;
    case "request_revision":
      statusUpdate = { status: "REVISION_REQUESTED", revisionCount: { increment: 1 }, clientFeedback: parsed.data.feedback };
      break;
  }

  const updated = await prisma.contentApproval.update({ where: { id: approval.id }, data: statusUpdate });

  if (parsed.data.feedback) {
    await prisma.approvalComment.create({
      data: {
        approvalId:  approval.id,
        authorName:  client.name,
        authorRole:  "client",
        content:     parsed.data.feedback,
        isInternal:  false,
      },
    });
  }

  return NextResponse.json({ approval: updated });
}
