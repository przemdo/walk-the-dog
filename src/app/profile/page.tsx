import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AppTitle } from "@/components/app-title";
import { LogOutButton } from "@/components/auth/log-out-button";
import { NameForm } from "@/components/profile/name-form";
import { PasswordForm } from "@/components/profile/password-form";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getCurrentUser } from "@/server/session";

export default function ProfilePage() {
  return (
    <Suspense>
      <Profile />
    </Suspense>
  );
}

/** The signed-in user's own profile; a signed-out visitor is sent home. */
async function Profile() {
  const user = await getCurrentUser(await headers());
  if (!user) redirect("/");
  return (
    <>
      <header className="flex min-h-9 items-center justify-between gap-4">
        <AppTitle />
        <LogOutButton />
      </header>
      <Link
        href="/"
        className={cn(buttonVariants({ variant: "outline" }), "h-9 self-start")}
      >
        Back to home
      </Link>
      <section aria-labelledby="profile" className="flex flex-col gap-4">
        <h2 id="profile" className="text-lg font-semibold">
          Your profile
        </h2>
        <NameForm name={user.name} email={user.email} />
      </section>
      <section aria-labelledby="password" className="flex flex-col gap-4">
        <h2 id="password" className="text-lg font-semibold">
          Change password
        </h2>
        <PasswordForm />
      </section>
    </>
  );
}
