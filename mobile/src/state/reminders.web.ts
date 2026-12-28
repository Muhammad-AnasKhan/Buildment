// A browser cannot schedule a reminder for later, so the setting is not shown there.
export const remindersWork = false;
export const setDailyReminder = async (_hour: number) => false;
export const clearDailyReminder = async () => undefined;
