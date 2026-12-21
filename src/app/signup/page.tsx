import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { acceptInvitationAction } from "@/app/actions";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { safeNextPath } from "@/server/accounts";
import { invitationForAccountPage } from "@/server/invitations";
import { getCurrentUser } from "@/server/session";

export default function SignUpPage({ searchParams }: PageProps<"/signup">) {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Sign up</h1>
      <Suspense>
        <SignUp searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function param(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

async function SignUp({
  searchParams,
}: {
  searchParams: PageProps<"/signup">["searchParams"];
}) {
  const query = await searchParams;
  const invitation = await invitationForAccountPage(param(query.invitation));
  const signedIn = await getCurrentUser(await headers());

  if (invitation) {
    // Signed in already, or accepting failed right after sign-up: the
    // invitation page offers "Join" or says why not.
    if (signedIn) redirect(invitation.returnPath);
    return (
      <SignUpForm
        fixedEmail={invitation.email}
        afterSignUp={acceptInvitationAction.bind(null, invitation.id)}
        logInHref={`/login?invitation=${encodeURIComponent(invitation.id)}`}
      />
    );
  }

  const nextPath = safeNextPath(param(query.next));
  if (signedIn) redirect(nextPath);
  const logInHref =
    nextPath === "/" ? "/login" : `/login?next=${encodeURIComponent(nextPath)}`;
  return <SignUpForm next={nextPath} logInHref={logInHref} />;
}
