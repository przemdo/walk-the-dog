import { headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";

import { AppTitle } from "@/components/app-title";
import { LogOutButton } from "@/components/auth/log-out-button";
import { CreateFamilyForm } from "@/components/family/create-family-form";
import { ScheduleScreen } from "@/components/schedule/schedule-screen";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getSchedule } from "@/server/schedule";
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
  if (!user) return null;
  return (
    <div className="flex items-center gap-2">
      <Link
        href="/profile"
        className={cn(buttonVariants({ variant: "outline" }))}
      >
        Profile
      </Link>
      <LogOutButton />
    </div>
  );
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
          <Link href="/login" className={cn(buttonVariants(), "h-10")}>
            Log in
          </Link>
          <Link
            href="/signup"
            className={cn(buttonVariants({ variant: "outline" }), "h-10")}
          >
            Sign up
          </Link>
        </div>
      </>
    );
  }

  const result = await getSchedule(await headers());
  if (!result.ok) return null;
  return result.schedule ? (
    <ScheduleScreen
      schedule={result.schedule}
      action={
        <Link
          href="/family"
          className={cn(buttonVariants({ variant: "outline" }), "h-9")}
        >
          Family
        </Link>
      }
    />
  ) : (
    <CreateFamilyForm />
  );
}
