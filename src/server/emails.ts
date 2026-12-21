import type { MailMessage } from "./mail";
import { roleLabel, type FamilyRole } from "./roles";

/** Escapes text for use inside HTML, since names are user input. */
export function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function layout(paragraphs: string[], link: { href: string; label: string }) {
  const body = paragraphs.map((p) => `<p>${p}</p>`).join("\n");
  return `<!doctype html>
<html><body style="font-family: sans-serif; line-height: 1.5; color: #111">
${body}
<p><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></p>
<p style="color: #666">Walk the Dog</p>
</body></html>`;
}

export function invitationUrl(appUrl: string, invitationId: string): string {
  return `${appUrl}/invite/${encodeURIComponent(invitationId)}`;
}

export function passwordResetUrl(appUrl: string, token: string): string {
  return `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;
}

type InvitationEmail = {
  appUrl: string;
  to: string;
  invitationId: string;
  familyName: string;
  inviterName: string;
  role: FamilyRole;
};

/** The email that invites someone to join a family with a role. */
export function invitationEmail({
  appUrl,
  to,
  invitationId,
  familyName,
  inviterName,
  role,
}: InvitationEmail): MailMessage {
  const url = invitationUrl(appUrl, invitationId);
  const roleName = roleLabel(role).toLowerCase();
  const intro = `${inviterName} invited you to join the family "${familyName}" on Walk the Dog as a ${roleName}.`;
  const expiry = "The invitation is valid for 7 days.";
  return {
    to,
    subject: `Join ${familyName} on Walk the Dog`,
    text: `${intro}\n\nOpen this link to join:\n${url}\n\n${expiry}\n`,
    html: layout(
      [
        `${escapeHtml(inviterName)} invited you to join the family &quot;${escapeHtml(familyName)}&quot; on Walk the Dog as a ${roleName}.`,
        expiry,
      ],
      { href: url, label: "Join the family" },
    ),
  };
}

type PasswordResetEmail = {
  appUrl: string;
  to: string;
  name: string;
  token: string;
};

/** The email with a link to choose a new password. */
export function passwordResetEmail({
  appUrl,
  to,
  name,
  token,
}: PasswordResetEmail): MailMessage {
  const url = passwordResetUrl(appUrl, token);
  const intro = `Hi ${name}, someone asked to reset the password of your Walk the Dog account.`;
  const note =
    "The link works once and expires in 1 hour. If you didn't ask for this, ignore this email.";
  return {
    to,
    subject: "Reset your Walk the Dog password",
    text: `${intro}\n\nChoose a new password here:\n${url}\n\n${note}\n`,
    html: layout(
      [
        `Hi ${escapeHtml(name)}, someone asked to reset the password of your Walk the Dog account.`,
        note,
      ],
      { href: url, label: "Choose a new password" },
    ),
  };
}
