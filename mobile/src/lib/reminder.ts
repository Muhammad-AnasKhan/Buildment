// The daily reminder's choices, kept apart from the phone's notification system.

export type Reminder = { on: boolean; hour: number };
export const REMINDER_HOURS = [8, 13, 18, 21] as const;
export const REMINDER_OFF: Reminder = { on: false, hour: 18 };

export function readReminder(raw: string | null): Reminder {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<Reminder> | null;
    const hour = REMINDER_HOURS.find((option) => option === value?.hour);
    return hour === undefined ? REMINDER_OFF : { on: value?.on === true, hour };
  } catch {
    return REMINDER_OFF;
  }
}

export function hourLabel(hour: number): string {
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve} ${hour < 12 ? "am" : "pm"}`;
}
