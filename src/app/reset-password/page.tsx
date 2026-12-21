import { Suspense } from "react";

import {
  ResetLinkInvalid,
  ResetPasswordForm,
} from "@/components/auth/reset-password-form";
import { isResetTokenValid } from "@/server/password-reset";

export default function ResetPasswordPage({
  searchParams,
}: PageProps<"/reset-password">) {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">
        Choose a new password
      </h1>
      <Suspense>
        <ResetPassword searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ResetPassword({
  searchParams,
}: {
  searchParams: PageProps<"/reset-password">["searchParams"];
}) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : undefined;
  if (!value || !(await isResetTokenValid(value))) return <ResetLinkInvalid />;
  return <ResetPasswordForm token={value} />;
}
