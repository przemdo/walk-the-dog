import Link from "next/link";

import { LogOutButton } from "@/components/auth/log-out-button";
import { FormMessage } from "@/components/form-field";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  INVITATION_MESSAGES,
  type InvitationPage,
  type InvitationViewer,
} from "@/server/invitation-page";
import { roleLabel } from "@/server/roles";

import { JoinButton } from "./join-button";

const linkButton = cn(buttonVariants(), "h-10");
const outlineLinkButton = cn(buttonVariants({ variant: "outline" }), "h-10");

export function InvitationView({
  invitation,
  viewer,
}: {
  invitation: InvitationPage | null;
  viewer: InvitationViewer;
}) {
  if (
    !invitation ||
    invitation.status === "cancelled" ||
    invitation.status === "used"
  ) {
    return <Closed message={INVITATION_MESSAGES.noLongerValid} />;
  }
  if (invitation.status === "expired") {
    return <Closed message={INVITATION_MESSAGES.expired} />;
  }

  const query = `?invitation=${encodeURIComponent(invitation.id)}`;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p>
          <strong>{invitation.inviterName}</strong> invited you to join{" "}
          <strong>{invitation.familyName}</strong> as a{" "}
          {roleLabel(invitation.role).toLowerCase()}.
        </p>
        <p className="text-sm text-muted-foreground">
          Sent to {invitation.email}
        </p>
      </div>

      {viewer.kind === "signedOut" && (
        <div className="flex flex-col gap-3">
          <Link href={`/signup${query}`} className={linkButton}>
            Sign up to join
          </Link>
          <Link href={`/login${query}`} className={outlineLinkButton}>
            I already have an account
          </Link>
        </div>
      )}

      {viewer.kind === "otherEmail" && (
        <div className="flex flex-col gap-3">
          <FormMessage>
            {INVITATION_MESSAGES.otherEmail} You are logged in as {viewer.email}
            .
          </FormMessage>
          <LogOutButton redirectTo={`/invite/${invitation.id}`} />
        </div>
      )}

      {viewer.kind === "inFamily" && (
        <FormMessage>{INVITATION_MESSAGES.alreadyInFamily}</FormMessage>
      )}

      {viewer.kind === "canJoin" && <JoinButton invitationId={invitation.id} />}
    </div>
  );
}

function Closed({ message }: { message: string }) {
  return (
    <div className="flex flex-col gap-4">
      <FormMessage>{message}</FormMessage>
      <Link href="/" className={outlineLinkButton}>
        Go to the home page
      </Link>
    </div>
  );
}
