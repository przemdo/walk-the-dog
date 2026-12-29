"use client";

import { type FormEvent, useState } from "react";

import { FormField, FormMessage } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import {
  authErrorMessage,
  MESSAGES,
  newPasswordError,
} from "@/server/accounts";

import { SignedOutMessage } from "./signed-out-message";

type PasswordErrors = { current?: string; next?: string; repeat?: string };

/** Changes the password, which also signs the user out on other devices. */
export function PasswordForm() {
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [formError, setFormError] = useState<string>();
  const [signedOut, setSignedOut] = useState(false);
  const [changed, setChanged] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const currentPassword = String(data.get("currentPassword") ?? "");
    const newPassword = String(data.get("newPassword") ?? "");
    const repeated = String(data.get("repeatedPassword") ?? "");
    const invalid: PasswordErrors = {
      current: currentPassword ? undefined : "Enter your current password.",
      next: newPasswordError(newPassword),
      repeat:
        repeated === newPassword ? undefined : "The new passwords don't match.",
    };
    setErrors(invalid);
    setFormError(undefined);
    setSignedOut(false);
    setChanged(false);
    if (invalid.current || invalid.next || invalid.repeat) return;

    setPending(true);
    const { error } = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });
    setPending(false);
    if (error) {
      if (error.status === 401) {
        setSignedOut(true);
      } else if (
        error.code === "INVALID_PASSWORD" ||
        // The new password's length was checked above, so it's the current one.
        error.code === "PASSWORD_TOO_LONG"
      ) {
        setErrors({ current: MESSAGES.currentPassword });
      } else {
        setFormError(authErrorMessage(error));
      }
      return;
    }
    form.reset();
    setChanged(true);
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {signedOut && <SignedOutMessage />}
      {formError && <FormMessage>{formError}</FormMessage>}
      {changed && (
        <FormMessage tone="info">
          Your password has been changed. You&apos;ve been signed out on your
          other devices.
        </FormMessage>
      )}
      <FormField
        id="current-password"
        name="currentPassword"
        label="Current password"
        type="password"
        autoComplete="current-password"
        error={errors.current}
      />
      <FormField
        id="new-password"
        name="newPassword"
        label="New password"
        type="password"
        autoComplete="new-password"
        error={errors.next}
      />
      <p className="-mt-2 text-sm text-muted-foreground">
        At least 8 characters.
      </p>
      <FormField
        id="repeated-password"
        name="repeatedPassword"
        label="Repeat new password"
        type="password"
        autoComplete="new-password"
        error={errors.repeat}
      />
      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}
