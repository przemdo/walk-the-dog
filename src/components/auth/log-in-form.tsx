"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { FormField, FormMessage } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import {
  authErrorMessage,
  type FieldErrors,
  validateLogIn,
} from "@/server/accounts";

type LogInFormProps = {
  /** Where to go after logging in. */
  next?: string;
  /** Link to the sign-up page, keeping any invitation. */
  signUpHref?: string;
  /** Prefills the email, e.g. from an invitation. */
  defaultEmail?: string;
};

export function LogInForm({
  next = "/",
  signUpHref = "/signup",
  defaultEmail,
}: LogInFormProps) {
  const router = useRouter();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = {
      email: String(data.get("email") ?? ""),
      password: String(data.get("password") ?? ""),
    };
    const fieldErrors = validateLogIn(input);
    setErrors(fieldErrors);
    setFormError(undefined);
    if (Object.keys(fieldErrors).length > 0) return;

    setPending(true);
    const { error } = await authClient.signIn.email({
      email: input.email.trim(),
      password: input.password,
    });
    if (error) {
      setPending(false);
      setFormError(authErrorMessage(error));
      return;
    }
    router.replace(next);
    router.refresh();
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
        defaultValue={defaultEmail}
        error={errors.email}
      />
      <FormField
        id="password"
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password}
      />
      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Logging in…" : "Log in"}
      </Button>
      <p className="text-sm text-muted-foreground">
        <Link
          href="/forgot-password"
          className="font-medium text-foreground underline"
        >
          Forgot your password?
        </Link>
      </p>
      <p className="text-sm text-muted-foreground">
        No account yet?{" "}
        <Link
          href={signUpHref}
          className="font-medium text-foreground underline"
        >
          Sign up
        </Link>
      </p>
    </form>
  );
}
