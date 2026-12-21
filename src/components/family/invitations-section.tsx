import type { InvitationView } from "@/server/families";
import { roleLabel } from "@/server/roles";

import { InvitationActions } from "./invitation-actions";
import { InviteForm } from "./invite-form";

/** Parents only: invite people and manage pending invitations. */
export function InvitationsSection({
  invitations,
}: {
  invitations: InvitationView[];
}) {
  return (
    <section aria-labelledby="invitations" className="flex flex-col gap-4">
      <h3
        id="invitations"
        className="text-sm font-medium text-muted-foreground"
      >
        Invitations
      </h3>
      <InviteForm />
      {invitations.length === 0 ? (
        <p className="text-sm text-muted-foreground">No pending invitations.</p>
      ) : (
        <ul
          aria-label="Pending invitations"
          className="flex flex-col divide-y rounded-lg border"
        >
          {invitations.map((invitation) => (
            <li
              key={invitation.id}
              className="flex items-start justify-between gap-3 px-3 py-2"
            >
              <div className="flex min-w-0 flex-col">
                <span className="truncate">{invitation.email}</span>
                <span className="text-sm text-muted-foreground">
                  {roleLabel(invitation.role)}
                  {invitation.expired && (
                    <span className="font-medium text-destructive">
                      {" "}
                      · Expired
                    </span>
                  )}
                </span>
              </div>
              <InvitationActions invitationId={invitation.id} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
