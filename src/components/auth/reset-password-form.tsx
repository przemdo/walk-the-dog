"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";

import { FormField, FormMessage } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import {
  authErrorMessage,
  MESSAGES,
  newPasswordError,
} from "@/server/accounts";

/** Shown when a reset link is expired, used or unknown. */
export function ResetLinkInvalid() {
  return (
    <FormMessage>
      {MESSAGES.linkInvalid}{" "}
      <Link href="/forgot-password" className="font-medium underline">
        Send a new link
      </Link>
    </FormMessage>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [fieldError, setFieldError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [linkInvalid, setLinkInvalid] = useState(false);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(
      new FormData(event.currentTarget).get("password") ?? "",
    );
    const error = newPasswordError(password);
    setFieldError(error);
    setFormError(undefined);
    if (error) return;

    setPending(true);
    const result = await authClient.resetPassword({
      newPassword: password,
      token,
    });
    setPending(false);
    if (result.error) {
      const message = authErrorMessage(result.error);
      if (message === MESSAGES.linkInvalid) setLinkInvalid(true);
      else setFormError(message);
      return;
    }
    setDone(true);
  }

  if (linkInvalid) return <ResetLinkInvalid />;

  if (done) {
    return (
      <FormMessage tone="info">
        Your password has been changed.{" "}
        <Link href="/login" className="font-medium underline">
          Log in
        </Link>
      </FormMessage>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {formError && <FormMessage>{formError}</FormMessage>}
      <FormField
        id="password"
        name="password"
        label="New password"
        type="password"
        autoComplete="new-password"
        error={fieldError}
      />
      <p className="-mt-2 text-sm text-muted-foreground">
        At least 8 characters.
      </p>
      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Saving…" : "Set new password"}
      </Button>
    </form>
  );
}
