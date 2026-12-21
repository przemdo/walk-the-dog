"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function LogOutButton({ redirectTo = "/" }: { redirectTo?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logOut() {
    setPending(true);
    await authClient.signOut();
    router.replace(redirectTo);
    router.refresh();
    setPending(false);
  }

  return (
    <Button variant="outline" onClick={logOut} disabled={pending}>
      Log out
    </Button>
  );
}
