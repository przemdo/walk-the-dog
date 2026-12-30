import type { ReactNode } from "react";

import type { ScheduleView } from "@/server/schedule";

import { SlotPicker } from "./slot-picker";
import { SlotText } from "./slot-text";
import { DayHeading, TodayRoot } from "./today";

/**
 * The family's name and weekly schedule, Monday to Sunday, three slots a day, with
 * today marked. Parents get a picker on every slot; children see plain text.
 */
export function ScheduleScreen({
  schedule,
  action,
}: {
  schedule: ScheduleView;
  /** Shown next to the title, such as the link to the family page. */
  action?: ReactNode;
}) {
  return (
    <TodayRoot labelledBy="schedule-title" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm wrap-anywhere text-muted-foreground">
            {schedule.familyName}
          </p>
          <h2 id="schedule-title" className="text-lg font-semibold">
            {schedule.choreName}
          </h2>
        </div>
        {action}
      </div>
      {schedule.days.map((day) => (
        <section
          key={day.weekday}
          aria-labelledby={`day-${day.weekday}`}
          data-weekday={day.weekday}
          className="schedule-day scroll-mt-4 rounded-lg border px-3 py-2"
        >
          <DayHeading
            weekday={day.weekday}
            id={`day-${day.weekday}`}
            className="flex items-center gap-2 font-medium"
          >
            {day.label}
            <span className="today-badge hidden rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
              Today
            </span>
          </DayHeading>
          <ul className="flex flex-col divide-y">
            {day.slots.map((slot) => (
              <li
                key={slot.timeOfDay}
                className="flex min-h-11 items-center justify-between gap-3"
              >
                <span className="shrink-0 text-sm text-muted-foreground">
                  {slot.label}
                </span>
                {schedule.canEdit ? (
                  <SlotPicker
                    choreId={schedule.choreId}
                    weekday={day.weekday}
                    timeOfDay={slot.timeOfDay}
                    memberId={slot.member?.memberId ?? null}
                    members={schedule.members}
                  />
                ) : (
                  <SlotText name={slot.member?.name ?? null} />
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </TodayRoot>
  );
}
