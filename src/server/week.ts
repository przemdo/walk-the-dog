// The shape of the repeating weekly template. Pure and free of server-only
// imports, so client components can use it too.

/** ISO weekday: 1 = Monday … 7 = Sunday. Weeks start on Monday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const WEEKDAYS: readonly { weekday: Weekday; label: string }[] = [
  { weekday: 1, label: "Monday" },
  { weekday: 2, label: "Tuesday" },
  { weekday: 3, label: "Wednesday" },
  { weekday: 4, label: "Thursday" },
  { weekday: 5, label: "Friday" },
  { weekday: 6, label: "Saturday" },
  { weekday: 7, label: "Sunday" },
];

export const TIME_OF_DAY_KEYS = ["morning", "afternoon", "evening"] as const;

export type TimeOfDay = (typeof TIME_OF_DAY_KEYS)[number];

export const TIMES_OF_DAY: readonly { timeOfDay: TimeOfDay; label: string }[] =
  [
    { timeOfDay: "morning", label: "Morning" },
    { timeOfDay: "afternoon", label: "Afternoon" },
    { timeOfDay: "evening", label: "Evening" },
  ];

/**
 * The ISO weekday of a moment in the runtime's local time zone. In the
 * browser that is the viewer's device, which decides what "today" is.
 */
export function isoWeekday(date: Date): Weekday {
  return (((date.getDay() + 6) % 7) + 1) as Weekday;
}

/** A slot's name for people, e.g. "Monday morning". */
export function slotLabel(weekday: Weekday, timeOfDay: TimeOfDay): string {
  const day = WEEKDAYS[weekday - 1].label;
  return `${day} ${timeOfDay}`;
}
