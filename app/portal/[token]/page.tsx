/**
 * Client Portal – public page, accessed via magic-link token.
 * No Clerk auth required. URL: /portal/:token
 */
import { notFound }            from "next/navigation";
import { ClientPortalClient }  from "./client-portal-client";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export default async function PortalPage({ params }: Props) {
  const { token } = await params;

  const res = await fetch(
    `${process.env.NEXT_PUBLIC_APP_URL}/api/client-portal/${token}`,
    { cache: "no-store" }
  );

  if (!res.ok) notFound();

  const { client } = await res.json();

  return <ClientPortalClient client={client} token={token} />;
}
