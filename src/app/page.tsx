import { headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";

import { AppTitle } from "@/components/app-title";
import { LogOutButton } from "@/components/auth/log-out-button";
import { CreateFamilyForm } from "@/components/family/create-family-form";
import { FamilyScreen } from "@/components/family/family-screen";
import { buttonVariants } from "@/components/ui/button";
import { getMyFamily } from "@/server/families";
import { getCurrentUser } from "@/server/session";

export default function Home() {
  return (
    <>
      <header className="flex min-h-9 items-center justify-between gap-4">
        <AppTitle />
        <Suspense>
          <SignedInControls />
        </Suspense>
      </header>
      <Suspense>
        <HomeContent />
      </Suspense>
    </>
  );
}

async function SignedInControls() {
  const user = await getCurrentUser(await headers());
  return user ? <LogOutButton /> : null;
}

async function HomeContent() {
  const user = await getCurrentUser(await headers());

  if (!user) {
    return (
      <>
        <p className="text-muted-foreground">
          Share your family&apos;s dog walks.
        </p>
        <div className="flex flex-col gap-3">
          <Link href="/login" className={buttonVariants({ className: "h-10" })}>
            Log in
          </Link>
          <Link
            href="/signup"
            className={buttonVariants({
              variant: "outline",
              className: "h-10",
            })}
          >
            Sign up
          </Link>
        </div>
      </>
    );
  }

  const result = await getMyFamily(await headers());
  if (!result.ok) return null;
  return result.family ? (
    <FamilyScreen family={result.family} />
  ) : (
    <CreateFamilyForm />
  );
}
