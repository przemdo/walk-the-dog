import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Reset your password
      </h1>
      <p className="text-muted-foreground">
        Enter your email address and we&apos;ll send you a link to choose a new
        password.
      </p>
      <ForgotPasswordForm />
    </>
  );
}
