import Link from "next/link";

import { FormMessage } from "@/components/form-field";
import { MESSAGES } from "@/server/accounts";

/** Shown when the session ended while the profile page was open. */
export function SignedOutMessage() {
  return (
    <FormMessage>
      {MESSAGES.signedOut}{" "}
      <Link href="/login?next=/profile" className="font-medium underline">
        Log in again
      </Link>
    </FormMessage>
  );
}
