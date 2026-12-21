import { cn } from "@/lib/utils";

export const NEEDS_SOMEONE = "Needs someone";

/** A slot as plain text, for children: the name, or "Needs someone". */
export function SlotText({ name }: { name: string | null }) {
  return (
    <span
      data-empty={name === null || undefined}
      className={cn(
        "flex h-11 min-w-0 items-center justify-end truncate text-right",
        name === null &&
          "rounded-md border border-dashed border-amber-500 px-2 text-amber-800",
      )}
    >
      {name ?? NEEDS_SOMEONE}
    </span>
  );
}
