"use client";

import { useActionState } from "react";

import { type ActionState, inviteAction } from "@/app/actions";
import { FormField, FormMessage } from "@/components/form-field";
import { Button } from "@/components/ui/button";

const ROLES = [
  { value: "child", label: "Child", hint: "can see the family" },
  { value: "parent", label: "Parent", hint: "can also make changes" },
] as const;

export function InviteForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    inviteAction,
    {},
  );

  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <FormField
        id="invite-email"
        name="email"
        label="Email of the person to invite"
        type="email"
        autoComplete="off"
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">Role</legend>
        {ROLES.map((role) => (
          <label key={role.value} className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="role"
              value={role.value}
              defaultChecked={role.value === "child"}
              className="size-4"
            />
            <span>
              {role.label}{" "}
              <span className="text-muted-foreground">({role.hint})</span>
            </span>
          </label>
        ))}
      </fieldset>
      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Sending…" : "Send invitation"}
      </Button>
      {state.error && <FormMessage>{state.error}</FormMessage>}
      {state.message && <FormMessage tone="info">{state.message}</FormMessage>}
    </form>
  );
}
