// Deliberately untested code for the CI coverage gate check. Do not merge.
export function slotLabel(slot: string): string {
  if (slot === "morning") return "Morning";
  if (slot === "afternoon") return "Afternoon";
  if (slot === "evening") return "Evening";
  return "Unknown";
}

export function weekdayLabel(day: number): string {
  const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const name = names[day];
  if (name === undefined) throw new Error("day out of range");
  return name;
}

export function countAssigned(slots: (string | null)[]): number {
  let count = 0;
  for (const slot of slots) {
    if (slot !== null) count += 1;
  }
  return count;
}
