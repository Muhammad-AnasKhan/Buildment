import { expect, it } from "vitest";
import { READER_SCRIPT, readReaderMessage } from "../src/lib/reader-script";

it("is valid JavaScript", () => {
  expect(() => new Function(READER_SCRIPT)).not.toThrow();
});

it("reads only its own messages from the lesson page", () => {
  expect(readReaderMessage('{"type":"link","href":"/x"}')).toEqual({ type: "link", href: "/x" });
  expect(readReaderMessage('{"type":"sound","extra":1}')).toEqual({ type: "sound" });
  for (const raw of ["", "null", "1", '{"type":"link"}', '{"type":"other","href":"/x"}']) expect(readReaderMessage(raw)).toBeNull();
});
