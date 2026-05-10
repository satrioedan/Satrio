/**
 * Client content requests from portal
 * POST /api/client-portal/:token/request
 */
import { NextResponse } from "next/server";
import { prisma }       from "@/lib/prisma";
import { z }            from "zod";

type P = { params: Promise<{ token: string }> };

const schema = z.object({
  title:       z.string().min(3).max(200),
  description: z.string().min(10).max(2000),
  platform:    z.string().optional(),
  contentType: z.enum(["VIDEO","SHORT","REEL","POST","STORY","CAROUSEL","THUMBNAIL","COPY","GRAPHIC"]).default("VIDEO"),
  priority:    z.enum(["LOW","NORMAL","HIGH","URGENT"]).default("NORMAL"),
  dueDate:     z.string().datetime().optional(),
  notes:       z.string().optional(),
});

export async function POST(req: Request, { params }: P) {
  const { token } = await params;
  const body      = await req.json();
  const parsed    = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const client = await prisma.client.findUnique({ where: { portalToken: token } });
  if (!client || !client.portalEnabled) return NextResponse.json({ error: "Invalid portal link" }, { status: 403 });

  const request = await prisma.contentRequest.create({
    data: {
      clientId:    client.id,
      agencyId:    client.agencyId,
      title:       parsed.data.title,
      description: parsed.data.description,
      platform:    parsed.data.platform,
      contentType: parsed.data.contentType,
      priority:    parsed.data.priority,
      notes:       parsed.data.notes,
      dueDate:     parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined,
    },
  });

  return NextResponse.json({ request }, { status: 201 });
}

export async function GET(_: Request, { params }: P) {
  const { token } = await params;
  const client = await prisma.client.findUnique({ where: { portalToken: token } });
  if (!client) return NextResponse.json({ error: "Invalid" }, { status: 403 });

  const requests = await prisma.contentRequest.findMany({
    where:   { clientId: client.id },
    orderBy: { createdAt: "desc" },
    take:    20,
  });
  return NextResponse.json({ requests });
}
