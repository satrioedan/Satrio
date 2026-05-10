import { NextResponse } from "next/server";
import { auth }         from "@clerk/nextjs/server";
import { buildYoutubeAuthUrl } from "@/lib/oauth/youtube";

export async function GET() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // state = clerkUserId (verified in callback)
  const url = buildYoutubeAuthUrl(userId);
  return NextResponse.redirect(url);
}
