import { leaveFamilyAction, removeMemberAction } from "@/app/actions";
import type { FamilyView } from "@/server/families";
import { can } from "@/server/permissions";
import { roleLabel } from "@/server/roles";

import { ConfirmButton } from "./confirm-button";
import { FamilyName } from "./family-name";
import { InvitationsSection } from "./invitations-section";

/**
 * The family name and its members with their roles, for every member.
 * Parents also get Rename, Remove on other members and the invitations
 * section.
 */
export function FamilyScreen({ family }: { family: FamilyView }) {
  const canRemove = can(family.myRole, "removeMember");
  return (
    <section aria-labelledby="family-name" className="flex flex-col gap-4">
      <FamilyName
        id="family-name"
        name={family.name}
        canRename={can(family.myRole, "renameFamily")}
      />
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-medium text-muted-foreground">Members</h3>
        <ul
          aria-label="Members"
          className="flex flex-col divide-y rounded-lg border"
        >
          {family.members.map((member) => (
            <li
              key={member.memberId}
              className="flex items-center justify-between gap-3 px-3 py-2"
            >
              <span>
                {member.name}
                {member.isMe && (
                  <span className="text-muted-foreground"> (you)</span>
                )}
              </span>
              <span className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground">
                  {roleLabel(member.role)}
                </span>
                {canRemove && !member.isMe && (
                  <ConfirmButton
                    label="Remove"
                    ariaLabel={`Remove ${member.name}`}
                    title={`Remove ${member.name}?`}
                    description={`${member.name} keeps their account but loses access to ${family.name}.`}
                    confirmLabel="Remove"
                    onConfirm={removeMemberAction.bind(null, member.memberId)}
                  />
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {family.invitations && (
        <InvitationsSection invitations={family.invitations} />
      )}
      <div>
        <ConfirmButton
          label="Leave family"
          title={`Leave ${family.name}?`}
          description="You will lose access to the family. You can create or join another one afterwards."
          confirmLabel="Leave"
          onConfirm={leaveFamilyAction}
        />
      </div>
    </section>
  );
}
