"use client";

import { useOptimistic, useState, useTransition } from "react";

import { setSlotAction } from "@/app/actions";
import { cn } from "@/lib/utils";
import type { ScheduleMember } from "@/server/schedule";
import { slotLabel, type TimeOfDay, type Weekday } from "@/server/week";

import { NEEDS_SOMEONE } from "./slot-text";

/**
 * A parent's control for one slot: the phone's own picker, listing
 * "Needs someone" and every member. The choice shows at once and reverts,
 * with a message, if the server refuses it.
 */
export function SlotPicker({
  choreId,
  weekday,
  timeOfDay,
  memberId,
  members,
}: {
  choreId: string;
  weekday: Weekday;
  timeOfDay: TimeOfDay;
  memberId: string | null;
  members: ScheduleMember[];
}) {
  const [optimistic, setOptimistic] = useOptimistic(memberId);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const empty = optimistic === null;

  function choose(value: string) {
    const next = value === "" ? null : value;
    setError(undefined);
    startTransition(async () => {
      setOptimistic(next);
      const result = await setSlotAction({
        choreId,
        weekday,
        timeOfDay,
        memberId: next,
      });
      if (result.error) setError(result.error);
    });
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col items-end gap-1">
      <select
        aria-label={slotLabel(weekday, timeOfDay)}
        value={optimistic ?? ""}
        onChange={(event) => choose(event.target.value)}
        aria-busy={pending || undefined}
        data-empty={empty || undefined}
        className={cn(
          "h-11 w-full max-w-48 truncate rounded-md border bg-background px-2 text-right text-base",
          empty && "border-dashed border-amber-500 text-amber-800",
        )}
      >
        <option value="">{NEEDS_SOMEONE}</option>
        {members.map((member) => (
          <option key={member.memberId} value={member.memberId}>
            {member.name}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="text-right text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
