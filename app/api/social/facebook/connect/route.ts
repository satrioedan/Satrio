import { NextResponse }         from "next/server";
import { auth }                 from "@clerk/nextjs/server";
import { buildFacebookAuthUrl } from "@/lib/oauth/facebook";

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = buildFacebookAuthUrl(userId);
  return NextResponse.redirect(url);
}
