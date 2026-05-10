import { NextResponse }  from "next/server";
import { getAgencyContext } from "@/lib/agency/context";
import { prisma }           from "@/lib/prisma";
import { z }                from "zod";

const createSchema = z.object({
  clientId:     z.string(),
  projectId:    z.string().optional(),
  title:        z.string().min(1).max(200),
  description:  z.string().optional(),
  contentType:  z.enum(["VIDEO","SHORT","REEL","POST","STORY","CAROUSEL","THUMBNAIL","COPY","GRAPHIC"]).default("VIDEO"),
  priority:     z.enum(["LOW","NORMAL","HIGH","URGENT"]).default("NORMAL"),
  videoUrl:     z.string().url().optional(),
  imageUrls:    z.array(z.string()).default([]),
  thumbnailUrl: z.string().url().optional(),
  caption:      z.string().optional(),
  hashtags:     z.array(z.string()).default([]),
  platform:     z.string().optional(),
  scheduledAt:  z.string().datetime().optional(),
  dueDate:      z.string().datetime().optional(),
  agencyNotes:  z.string().optional(),
});

export async function GET(req: Request) {
  const ctx    = await getAgencyContext();
  const { searchParams } = new URL(req.url);
  const status   = searchParams.get("status");
  const clientId = searchParams.get("clientId");
  const page     = parseInt(searchParams.get("page") ?? "1");
  const limit    = parseInt(searchParams.get("limit") ?? "20");

  const where = {
    agencyId: ctx.agencyId,
    ...(status   && { status:   status   as any }),
    ...(clientId && { clientId }),
  };

  const [approvals, total] = await Promise.all([
    prisma.contentApproval.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip:    (page - 1) * limit,
      take:    limit,
      include: {
        client:  { select: { id: true, name: true, logoUrl: true } },
        project: { select: { id: true, name: true } },
        comments: { orderBy: { createdAt: "asc" } },
      },
    }),
    prisma.contentApproval.count({ where }),
  ]);

  return NextResponse.json({ approvals, total, page, limit });
}

export async function POST(req: Request) {
  const ctx    = await getAgencyContext();
  const body   = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  // Verify client belongs to this agency
  const client = await prisma.client.findFirst({
    where: { id: parsed.data.clientId, agencyId: ctx.agencyId },
  });
  if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });

  const approval = await prisma.contentApproval.create({
    data: {
      agencyId:     ctx.agencyId,
      clientId:     parsed.data.clientId,
      projectId:    parsed.data.projectId,
      title:        parsed.data.title,
      description:  parsed.data.description,
      contentType:  parsed.data.contentType,
      priority:     parsed.data.priority,
      videoUrl:     parsed.data.videoUrl,
      imageUrls:    parsed.data.imageUrls,
      thumbnailUrl: parsed.data.thumbnailUrl,
      caption:      parsed.data.caption,
      hashtags:     parsed.data.hashtags,
      platform:     parsed.data.platform,
      scheduledAt:  parsed.data.scheduledAt  ? new Date(parsed.data.scheduledAt)  : undefined,
      dueDate:      parsed.data.dueDate      ? new Date(parsed.data.dueDate)      : undefined,
      agencyNotes:  parsed.data.agencyNotes,
    },
    include: { client: { select: { id: true, name: true } } },
  });

  return NextResponse.json({ approval }, { status: 201 });
}
