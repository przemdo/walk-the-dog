"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { FormField, FormMessage } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import {
  authErrorMessage,
  emailError,
  type FieldErrors,
  MESSAGES,
  validateSignUp,
} from "@/server/accounts";

type SignUpFormProps = {
  /** Where to go after signing up. */
  next?: string;
  /** The invited address, when signing up through an invitation. */
  fixedEmail?: string;
  /** Runs after the account exists, e.g. to accept an invitation. */
  afterSignUp?: () => Promise<{ error?: string } | void>;
  /** Link to the log-in page, keeping any invitation. */
  logInHref?: string;
};

export function SignUpForm({
  next = "/",
  fixedEmail,
  afterSignUp,
  logInHref = "/login",
}: SignUpFormProps) {
  const router = useRouter();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string>();
  const [emailTaken, setEmailTaken] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const input = {
      name: String(data.get("name") ?? ""),
      email: fixedEmail ?? String(data.get("email") ?? ""),
      password: String(data.get("password") ?? ""),
    };
    const fieldErrors = validateSignUp(input);
    setErrors(fieldErrors);
    setFormError(undefined);
    setEmailTaken(false);
    if (Object.keys(fieldErrors).length > 0) return;

    setPending(true);
    const { error } = await authClient.signUp.email({
      name: input.name.trim(),
      email: input.email.trim(),
      password: input.password,
    });
    if (error) {
      setPending(false);
      if (error.code === "INVALID_EMAIL") {
        setErrors({ email: emailError("x") });
      } else if (error.code?.startsWith("PASSWORD_TOO")) {
        setErrors({ password: authErrorMessage(error) });
      } else if (error.code === "NAME_REQUIRED") {
        setErrors({ name: authErrorMessage(error) });
      } else {
        const message = authErrorMessage(error);
        setEmailTaken(message === MESSAGES.emailTaken);
        setFormError(message);
      }
      return;
    }
    const result = afterSignUp ? await afterSignUp() : undefined;
    if (result?.error) {
      setPending(false);
      setFormError(result.error);
      router.refresh();
      return;
    }
    router.replace(next);
    router.refresh();
  }

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
      {formError && (
        <FormMessage>
          {formError}
          {emailTaken && (
            <>
              {" "}
              <Link href={logInHref} className="font-medium underline">
                Log in instead
              </Link>
            </>
          )}
        </FormMessage>
      )}
      <FormField
        id="name"
        name="name"
        label="Your name"
        autoComplete="name"
        error={errors.name}
      />
      {fixedEmail ? (
        <FormField
          id="email"
          name="email"
          label="Email"
          type="email"
          value={fixedEmail}
          readOnly
        />
      ) : (
        <FormField
          id="email"
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email}
        />
      )}
      <FormField
        id="password"
        name="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        error={errors.password}
      />
      <p className="-mt-2 text-sm text-muted-foreground">
        At least 8 characters.
      </p>
      <Button type="submit" className="h-10" disabled={pending}>
        {pending ? "Signing up…" : "Sign up"}
      </Button>
      <p className="text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href={logInHref}
          className="font-medium text-foreground underline"
        >
          Log in
        </Link>
      </p>
    </form>
  );
}
