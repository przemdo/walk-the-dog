"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
} from "react";

import { InlineScript } from "@/components/inline-script";
import { isoWeekday, type Weekday } from "@/server/week";

// "Today" is the viewer's device's day, in its own time zone. The server
// can't know it, so it renders no day marked; an inline script marks the
// right day before the first paint, and the hook below keeps it current.

function msUntilNextMidnight(now: Date): number {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime() - now.getTime();
}

function subscribe(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const atMidnight = () => {
    onChange();
    timer = setTimeout(atMidnight, msUntilNextMidnight(new Date()) + 1000);
  };
  timer = setTimeout(atMidnight, msUntilNextMidnight(new Date()) + 1000);
  document.addEventListener("visibilitychange", onChange);
  window.addEventListener("focus", onChange);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onChange);
    window.removeEventListener("focus", onChange);
  };
}

/**
 * Today's ISO weekday on this device, or null while rendering on the server
 * and during hydration. Updates at midnight and when the page is shown again.
 */
export function useIsoWeekday(): Weekday | null {
  return useSyncExternalStore(
    subscribe,
    () => isoWeekday(new Date()),
    () => null,
  );
}

const TodayContext = createContext<Weekday | null>(null);

/** Same rule as isoWeekday, for the inline script. */
export const TODAY_SCRIPT = (id: string) =>
  `{var n=document.getElementById(${JSON.stringify(id)});if(n)n.setAttribute("data-today",String((new Date().getDay()+6)%7+1))}`;

/**
 * Wraps the schedule and sets `data-today` on it, which CSS uses to
 * highlight today's card. On first load, scrolls today's card into view.
 */
export function TodayRoot({
  className,
  labelledBy,
  children,
}: {
  className?: string;
  labelledBy: string;
  children: ReactNode;
}) {
  const id = useId();
  const today = useIsoWeekday();
  const ref = useRef<HTMLElement>(null);
  const scrolled = useRef(false);

  useEffect(() => {
    if (today === null || scrolled.current) return;
    scrolled.current = true;
    const card = ref.current?.querySelector(`[data-weekday="${today}"]`);
    if (!card) return;
    const { top, bottom } = card.getBoundingClientRect();
    if (top < 0 || bottom > window.innerHeight) {
      card.scrollIntoView({ block: "start" });
    }
  }, [today]);

  return (
    <TodayContext value={today}>
      <section
        id={id}
        ref={ref}
        aria-labelledby={labelledBy}
        data-schedule=""
        data-today={today ?? undefined}
        suppressHydrationWarning
        className={className}
      >
        {children}
      </section>
      <InlineScript html={TODAY_SCRIPT(id)} />
    </TodayContext>
  );
}

/** A day's heading, marked as the current date when it is today. */
export function DayHeading({
  weekday,
  id,
  className,
  children,
}: {
  weekday: Weekday;
  id: string;
  className?: string;
  children: ReactNode;
}) {
  const today = useContext(TodayContext);
  return (
    <h3
      id={id}
      aria-current={today === weekday ? "date" : undefined}
      className={className}
    >
      {children}
    </h3>
  );
}
