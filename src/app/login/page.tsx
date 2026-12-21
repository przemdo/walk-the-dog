import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LogInForm } from "@/components/auth/log-in-form";
import { safeNextPath } from "@/server/accounts";
import { invitationForAccountPage } from "@/server/invitations";
import { getCurrentUser } from "@/server/session";

export default function LogInPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Log in</h1>
      <Suspense>
        <LogIn searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function param(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

async function LogIn({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const query = await searchParams;
  const invitation = await invitationForAccountPage(param(query.invitation));
  const nextPath = invitation?.returnPath ?? safeNextPath(param(query.next));
  if (await getCurrentUser(await headers())) redirect(nextPath);

  const signUpHref = invitation
    ? `/signup?invitation=${encodeURIComponent(invitation.id)}`
    : nextPath === "/"
      ? "/signup"
      : `/signup?next=${encodeURIComponent(nextPath)}`;

  return (
    <LogInForm
      next={nextPath}
      signUpHref={signUpHref}
      defaultEmail={invitation?.email}
    />
  );
}
