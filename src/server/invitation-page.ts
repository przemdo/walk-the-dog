// What the invitation page shows. Kept free of database and auth imports so
// UI components can use it.

import type { FamilyRole } from "./roles";

export type InvitationStatus = "valid" | "expired" | "cancelled" | "used";

/** What anyone with the link may see about an invitation. */
export type InvitationPage = {
  id: string;
  familyName: string;
  inviterName: string;
  role: FamilyRole;
  email: string;
  status: InvitationStatus;
};

/** Who is looking at an invitation page, as far as the page needs to know. */
export type InvitationViewer =
  | { kind: "signedOut" }
  | { kind: "otherEmail"; email: string }
  | { kind: "inFamily" }
  | { kind: "canJoin" };

export const INVITATION_MESSAGES = {
  expired: "This invitation has expired. Ask a parent to send it again.",
  noLongerValid: "This invitation is no longer valid.",
  otherEmail: "This invitation is for another email address.",
  alreadyInFamily:
    "You already belong to a family. Leave it first to join another one.",
} as const;
