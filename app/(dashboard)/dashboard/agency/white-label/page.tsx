import { Header }           from "@/components/layout/header";
import { getOrCreateUser }  from "@/lib/auth";
import { prisma }            from "@/lib/prisma";
import { WhiteLabelClient }  from "./white-label-client";

export const dynamic = "force-dynamic";

export default async function WhiteLabelPage() {
  const user = await getOrCreateUser();
  if (!user) return null;
  const agency = await prisma.agency.findUnique({
    where:   { ownerId: user.id },
    include: { whiteLabelConfig: true },
  });
  if (!agency) return <div className="p-6 text-muted-foreground">Create your agency first.</div>;

  return (
    <div>
      <Header title="White Label" description="Customize branding, domain, and client experience" />
      <div className="p-6">
        <WhiteLabelClient
          agencyId={agency.id}
          agencySlug={agency.slug}
          initialConfig={agency.whiteLabelConfig ? {
            brandName:           agency.whiteLabelConfig.brandName,
            logoUrl:             agency.whiteLabelConfig.logoUrl,
            faviconUrl:          agency.whiteLabelConfig.faviconUrl,
            primaryColor:        agency.whiteLabelConfig.primaryColor,
            secondaryColor:      agency.whiteLabelConfig.secondaryColor,
            accentColor:         agency.whiteLabelConfig.accentColor,
            bgColor:             agency.whiteLabelConfig.bgColor,
            textColor:           agency.whiteLabelConfig.textColor,
            customDomain:        agency.whiteLabelConfig.customDomain,
            domainVerified:      agency.whiteLabelConfig.domainVerified,
            domainVerifyToken:   agency.whiteLabelConfig.domainVerifyToken,
            tagline:             agency.whiteLabelConfig.tagline,
            supportEmail:        agency.whiteLabelConfig.supportEmail,
            supportUrl:          agency.whiteLabelConfig.supportUrl,
            privacyUrl:          agency.whiteLabelConfig.privacyUrl,
            termsUrl:            agency.whiteLabelConfig.termsUrl,
            hideNexusAIBranding: agency.whiteLabelConfig.hideNexusAIBranding,
            allowClientSignup:   agency.whiteLabelConfig.allowClientSignup,
            enableClientPortal:  agency.whiteLabelConfig.enableClientPortal,
            enableInvoicing:     agency.whiteLabelConfig.enableInvoicing,
            customCss:           agency.whiteLabelConfig.customCss,
            emailFromName:       agency.whiteLabelConfig.emailFromName,
            emailFromAddress:    agency.whiteLabelConfig.emailFromAddress,
          } : null}
        />
      </div>
    </div>
  );
}
