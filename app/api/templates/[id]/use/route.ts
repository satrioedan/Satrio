import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

// Endpoint to "use" a template — fills in variables and increments usage count
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const { id } = await params;
  const template = await prisma.template.findFirst({ where: { id, userId: user.id } });
  if (!template) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const { variables } = body as { variables: Record<string, string> };

  // Fill template with provided variables
  const content = template.content as { body: string; preview?: string };
  let filled = content.body;

  if (variables) {
    for (const [key, value] of Object.entries(variables)) {
      filled = filled.replace(new RegExp(`\\{\\{${key}\\}\\}`, "g"), value);
    }
  }

  // Increment usage count
  await prisma.template.update({
    where: { id },
    data: { usageCount: { increment: 1 } },
  });

  return NextResponse.json({ result: filled, template });
}
