"use client";

import { useActionState } from "react";

import { type ActionState, createFamilyAction } from "@/app/actions";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";

export function CreateFamilyForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    createFamilyAction,
    {},
  );

  return (
    <section aria-labelledby="create-family" className="flex flex-col gap-4">
      <h2 id="create-family" className="text-lg font-semibold">
        Create your family
      </h2>
      <form action={action} noValidate className="flex flex-col gap-4">
        <FormField
          id="family-name"
          name="name"
          label="Family name"
          maxLength={50}
          required
          error={state.error}
        />
        <Button type="submit" className="h-10" disabled={pending}>
          {pending ? "Creating…" : "Create family"}
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        Joining someone else&apos;s family? Open the invitation email a parent
        sent you.
      </p>
    </section>
  );
}
