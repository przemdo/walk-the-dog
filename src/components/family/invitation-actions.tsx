"use client";

import { useActionState } from "react";

import { type ActionState, cancelAction, resendAction } from "@/app/actions";
import { Button } from "@/components/ui/button";

/** Resend and Cancel for one invitation, with the outcome underneath. */
export function InvitationActions({ invitationId }: { invitationId: string }) {
  const [resendState, resendFormAction, resending] = useActionState<
    ActionState,
    FormData
  >(resendAction, {});
  const [cancelState, cancelFormAction, cancelling] = useActionState<
    ActionState,
    FormData
  >(cancelAction, {});
  const error = resendState.error ?? cancelState.error;

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <form action={resendFormAction}>
          <input type="hidden" name="invitationId" value={invitationId} />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={resending}
          >
            Resend
          </Button>
        </form>
        <form action={cancelFormAction}>
          <input type="hidden" name="invitationId" value={invitationId} />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            disabled={cancelling}
          >
            Cancel
          </Button>
        </form>
      </div>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      {!error && resendState.message && (
        <p role="status" className="text-xs text-muted-foreground">
          {resendState.message}
        </p>
      )}
    </div>
  );
}
