"use client";

import { useActionState } from "react";

import { type ActionState, joinAction } from "@/app/actions";
import { FormMessage } from "@/components/form-field";
import { Button } from "@/components/ui/button";

export function JoinButton({ invitationId }: { invitationId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    joinAction,
    {},
  );

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="invitationId" value={invitationId} />
      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Joining…" : "Join"}
      </Button>
      {state.error && <FormMessage>{state.error}</FormMessage>}
    </form>
  );
}
