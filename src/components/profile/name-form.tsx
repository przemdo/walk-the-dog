"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { FormField, FormMessage } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage, nameError } from "@/server/accounts";

import { SignedOutMessage } from "./signed-out-message";

/** The user's email address, read-only, and their name, which they can change. */
export function NameForm({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const [fieldError, setFieldError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [signedOut, setSignedOut] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const newName = String(new FormData(event.currentTarget).get("name") ?? "");
    const invalid = nameError(newName);
    setFieldError(invalid);
    setFormError(undefined);
    setSignedOut(false);
    setSaved(false);
    if (invalid) return;

    setPending(true);
    const { error } = await authClient.updateUser({ name: newName.trim() });
    setPending(false);
    if (error) {
      if (error.status === 401) setSignedOut(true);
      else if (error.code?.startsWith("NAME_"))
        setFieldError(authErrorMessage(error));
      else setFormError(authErrorMessage(error));
      return;
    }
    setSaved(true);
    // Pages visited earlier must not show the old name.
    router.refresh();
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {signedOut && <SignedOutMessage />}
      {formError && <FormMessage>{formError}</FormMessage>}
      {saved && (
        <FormMessage tone="info">Your name has been saved.</FormMessage>
      )}
      <FormField
        id="email"
        label="Email"
        type="email"
        value={email}
        readOnly
        className="h-10 bg-muted text-muted-foreground"
        aria-describedby="email-hint"
      />
      <p id="email-hint" className="-mt-2 text-sm text-muted-foreground">
        You log in with this email. It can&apos;t be changed.
      </p>
      <FormField
        id="name"
        name="name"
        label="Your name"
        autoComplete="name"
        defaultValue={name}
        error={fieldError}
      />
      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Saving…" : "Save name"}
      </Button>
    </form>
  );
}
