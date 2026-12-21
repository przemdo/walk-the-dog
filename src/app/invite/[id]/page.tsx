import { headers } from "next/headers";
import { Suspense } from "react";

import { InvitationView } from "@/components/family/invitation-view";
import { openInvitation } from "@/server/invitations";

export default function InvitePage({ params }: PageProps<"/invite/[id]">) {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Invitation</h1>
      <Suspense>
        <Invitation params={params} />
      </Suspense>
    </>
  );
}

async function Invitation({
  params,
}: {
  params: PageProps<"/invite/[id]">["params"];
}) {
  const { id } = await params;
  const { invitation, viewer } = await openInvitation(await headers(), id);
  return <InvitationView invitation={invitation} viewer={viewer} />;
}
