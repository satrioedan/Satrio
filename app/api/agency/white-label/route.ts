import { NextResponse } from "next/server";
import { getAgencyContext } from "@/lib/agency/context";
import { assertPermission } from "@/lib/agency/permissions";
import { prisma }           from "@/lib/prisma";
import { z }                from "zod";
import { nanoid }           from "nanoid";

const updateSchema = z.object({
  brandName:           z.string().min(1).max(100).optional(),
  logoUrl:             z.string().url().optional().nullable(),
  faviconUrl:          z.string().url().optional().nullable(),
  primaryColor:        z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  secondaryColor:      z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  accentColor:         z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  bgColor:             z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  textColor:           z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  customDomain:        z.string().optional().nullable(),
  tagline:             z.string().max(200).optional().nullable(),
  supportEmail:        z.string().email().optional().nullable(),
  supportUrl:          z.string().url().optional().nullable(),
  privacyUrl:          z.string().url().optional().nullable(),
  termsUrl:            z.string().url().optional().nullable(),
  hideNexusAIBranding: z.boolean().optional(),
  allowClientSignup:   z.boolean().optional(),
  enableClientPortal:  z.boolean().optional(),
  enableInvoicing:     z.boolean().optional(),
  customCss:           z.string().max(10000).optional().nullable(),
  emailFromName:       z.string().optional().nullable(),
  emailFromAddress:    z.string().email().optional().nullable(),
});

export async function GET() {
  const ctx    = await getAgencyContext();
  assertPermission(ctx.role, "whitelabel:view");

  const config = await prisma.whiteLabelConfig.findUnique({
    where: { agencyId: ctx.agencyId },
  });
  return NextResponse.json({ config });
}

export async function PATCH(req: Request) {
  const ctx    = await getAgencyContext();
  assertPermission(ctx.role, "whitelabel:update");
  const body   = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });

  const data: any = { ...parsed.data };

  // If setting a custom domain, generate verify token
  if (parsed.data.customDomain && !parsed.data.customDomain) {
    data.domainVerified    = false;
    data.domainVerifyToken = `nexusai-verify=${nanoid(20)}`;
  }

  const config = await prisma.whiteLabelConfig.upsert({
    where:  { agencyId: ctx.agencyId },
    create: { agencyId: ctx.agencyId, ...data },
    update: data,
  });

  return NextResponse.json({ config });
}

// POST /api/agency/white-label/verify-domain
export async function POST(req: Request) {
  const ctx    = await getAgencyContext();
  assertPermission(ctx.role, "whitelabel:update");
  const { action } = await req.json();

  if (action !== "verify_domain") {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  const config = await prisma.whiteLabelConfig.findUnique({ where: { agencyId: ctx.agencyId } });
  if (!config?.customDomain || !config.domainVerifyToken) {
    return NextResponse.json({ error: "No custom domain configured" }, { status: 400 });
  }

  try {
    // Check TXT record via DNS (simplified – real impl would use a DNS resolver)
    const res = await fetch(
      `https://dns.google/resolve?name=${config.customDomain}&type=TXT`
    );
    const dns = await res.json();
    const txtRecords: string[] = dns?.Answer?.map((r: any) => r.data ?? "") ?? [];
    const verified = txtRecords.some((t) => t.includes(config.domainVerifyToken!));

    if (verified) {
      await prisma.whiteLabelConfig.update({
        where: { agencyId: ctx.agencyId },
        data:  { domainVerified: true },
      });
      return NextResponse.json({ verified: true });
    }

    return NextResponse.json({ verified: false, token: config.domainVerifyToken });
  } catch {
    return NextResponse.json({ verified: false, token: config.domainVerifyToken });
  }
}
