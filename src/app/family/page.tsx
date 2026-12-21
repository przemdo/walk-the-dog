import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AppTitle } from "@/components/app-title";
import { LogOutButton } from "@/components/auth/log-out-button";
import { FamilyScreen } from "@/components/family/family-screen";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getMyFamily } from "@/server/families";

export default function FamilyPage() {
  return (
    <Suspense>
      <Family />
    </Suspense>
  );
}

/** The family screen; anyone without a family is sent to the home page. */
async function Family() {
  const result = await getMyFamily(await headers());
  if (!result.ok || !result.family) redirect("/");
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
        Back to schedule
      </Link>
      <FamilyScreen family={result.family} />
    </>
  );
}
