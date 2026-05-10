import { NextResponse }             from "next/server";
import { prisma }                    from "@/lib/prisma";
import { encrypt }                   from "@/lib/encryption";
import { exchangeYoutubeCode,
         getYoutubeChannel }         from "@/lib/oauth/youtube";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code  = searchParams.get("code");
  const state = searchParams.get("state");   // clerkId
  const error = searchParams.get("error");

  if (error) {
    return NextResponse.redirect(
      `${APP_URL}/dashboard/social/accounts?error=${encodeURIComponent(error)}`
    );
  }
  if (!code || !state) {
    return NextResponse.redirect(
      `${APP_URL}/dashboard/social/accounts?error=missing_params`
    );
  }

  try {
    // Verify user exists
    const user = await prisma.user.findUnique({ where: { clerkId: state } });
    if (!user) throw new Error("User not found");

    // Exchange code → tokens
    const tokens = await exchangeYoutubeCode(code);
    if (!tokens.access_token) throw new Error("No access token returned");

    // Fetch channel info
    const channel = await getYoutubeChannel(tokens.access_token);

    const expiresAt = new Date(Date.now() + tokens.expires_in * 1000);

    await prisma.socialAccount.upsert({
      where: {
        userId_platform_platformAccountId: {
          userId:            user.id,
          platform:          "YOUTUBE",
          platformAccountId: channel.id,
        },
      },
      create: {
        userId:               user.id,
        platform:             "YOUTUBE",
        platformAccountId:    channel.id,
        accountName:          channel.title,
        accountHandle:        channel.customUrl || null,
        avatarUrl:            channel.thumbnailUrl || null,
        encryptedAccessToken: encrypt(tokens.access_token),
        encryptedRefreshToken: tokens.refresh_token
          ? encrypt(tokens.refresh_token)
          : null,
        tokenExpiresAt: expiresAt,
        scopes:         tokens.scope.split(" "),
        metadata: {
          subscriberCount: channel.subscriberCount,
          videoCount:      channel.videoCount,
          viewCount:       channel.viewCount,
        },
      },
      update: {
        accountName:           channel.title,
        accountHandle:         channel.customUrl || null,
        avatarUrl:             channel.thumbnailUrl || null,
        encryptedAccessToken:  encrypt(tokens.access_token),
        encryptedRefreshToken: tokens.refresh_token
          ? encrypt(tokens.refresh_token)
          : undefined,
        tokenExpiresAt: expiresAt,
        scopes:         tokens.scope.split(" "),
        isActive:       true,
        metadata: {
          subscriberCount: channel.subscriberCount,
          videoCount:      channel.videoCount,
          viewCount:       channel.viewCount,
        },
      },
    });

    return NextResponse.redirect(
      `${APP_URL}/dashboard/social/accounts?connected=youtube`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.redirect(
      `${APP_URL}/dashboard/social/accounts?error=${encodeURIComponent(msg)}`
    );
  }
}
