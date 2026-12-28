import { expect, it } from "vitest";
import { hourLabel, readReminder, REMINDER_OFF } from "../src/lib/reminder";

it("keeps a saved reminder and ignores damaged ones", () => {
  expect(readReminder('{"on":true,"hour":8}')).toEqual({ on: true, hour: 8 });
  for (const raw of [null, "", "{", "null", '{"on":true,"hour":3}', '{"on":"yes"}']) expect(readReminder(raw)).toEqual(REMINDER_OFF);
});

it("writes hours the way people say them", () => {
  expect([0, 8, 12, 13, 21].map(hourLabel)).toEqual(["12 am", "8 am", "12 pm", "1 pm", "9 pm"]);
});
