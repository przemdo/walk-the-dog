import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function NotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground">
        This page doesn&apos;t exist or has moved.
      </p>
      <Link href="/" className={cn(buttonVariants(), "self-start")}>
        Go to the home page
      </Link>
    </>
  );
}
