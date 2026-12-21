"use client";

import { type FormEvent, useState } from "react";

import { FormField, FormMessage } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { authErrorMessage, emailError, MESSAGES } from "@/server/accounts";

export function ForgotPasswordForm() {
  const [fieldError, setFieldError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    const error = emailError(email);
    setFieldError(error);
    setFormError(undefined);
    if (error) return;

    setPending(true);
    const result = await authClient.requestPasswordReset({
      email: email.trim(),
    });
    setPending(false);
    if (result.error) {
      setFormError(authErrorMessage(result.error));
      return;
    }
    setSent(true);
  }

  if (sent) {
    return <FormMessage tone="info">{MESSAGES.resetSent}</FormMessage>;
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {formError && <FormMessage>{formError}</FormMessage>}
      <FormField
        id="email"
        name="email"
        label="Email"
        type="email"
        autoComplete="email"
        error={fieldError}
      />
      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}
