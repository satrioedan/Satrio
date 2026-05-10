import { NextResponse }            from "next/server";
import { prisma }                   from "@/lib/prisma";
import { encrypt }                  from "@/lib/encryption";
import { exchangeFacebookCode,
         getLongLivedToken,
         getFacebookPages,
         getFacebookProfile }        from "@/lib/oauth/facebook";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code  = searchParams.get("code");
  const state = searchParams.get("state");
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
    const user = await prisma.user.findUnique({ where: { clerkId: state } });
    if (!user) throw new Error("User not found");

    // Short-lived token
    const shortTokens = await exchangeFacebookCode(code);
    // Exchange for long-lived (60 days)
    const longTokens  = await getLongLivedToken(shortTokens.access_token);

    const userToken   = longTokens.access_token;
    const expiresAt   = longTokens.expires_in
      ? new Date(Date.now() + longTokens.expires_in * 1000)
      : new Date(Date.now() + 60 * 24 * 60 * 60 * 1000); // 60 days

    // Fetch pages managed by this user
    const pages = await getFacebookPages(userToken);

    if (!pages.length) {
      return NextResponse.redirect(
        `${APP_URL}/dashboard/social/accounts?error=no_pages_found`
      );
    }

    // Upsert each page as a separate SocialAccount
    for (const page of pages) {
      await prisma.socialAccount.upsert({
        where: {
          userId_platform_platformAccountId: {
            userId:            user.id,
            platform:          "FACEBOOK",
            platformAccountId: page.id,
          },
        },
        create: {
          userId:               user.id,
          platform:             "FACEBOOK",
          platformAccountId:    page.id,
          accountName:          page.name,
          avatarUrl:            page.picture ?? null,
          encryptedAccessToken: encrypt(page.access_token),  // page-level token
          tokenExpiresAt:       expiresAt,
          scopes:               [],
          metadata: {
            category: page.category,
            fanCount: page.fan_count ?? 0,
          },
        },
        update: {
          accountName:          page.name,
          avatarUrl:            page.picture ?? null,
          encryptedAccessToken: encrypt(page.access_token),
          tokenExpiresAt:       expiresAt,
          isActive:             true,
          metadata: {
            category: page.category,
            fanCount: page.fan_count ?? 0,
          },
        },
      });
    }

    return NextResponse.redirect(
      `${APP_URL}/dashboard/social/accounts?connected=facebook&pages=${pages.length}`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.redirect(
      `${APP_URL}/dashboard/social/accounts?error=${encodeURIComponent(msg)}`
    );
  }
}
