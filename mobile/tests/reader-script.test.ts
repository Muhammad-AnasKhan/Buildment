import { expect, it } from "vitest";
import { fromReader, READER_SCRIPT, readReaderMessage } from "../src/lib/reader-script";

it("is valid JavaScript", () => {
  expect(() => new Function(READER_SCRIPT)).not.toThrow();
});

it("reads only its own messages from the lesson page", () => {
  expect(readReaderMessage('{"type":"link","href":"/x"}')).toEqual({ type: "link", href: "/x" });
  expect(readReaderMessage('{"type":"sound","extra":1}')).toEqual({ type: "sound" });
  for (const raw of ["", "null", "1", '{"type":"link"}', '{"type":"other","href":"/x"}']) expect(readReaderMessage(raw)).toBeNull();
});

it("knows its own page by the site alone, which is all Android tells", () => {
  const site = "https://www.edorax.com";
  for (const from of [site, `${site}/`, `${site}/courses/a/b?c=1`]) expect(fromReader(from, site)).toBe(true);
  for (const from of ["", "null", "about:blank", "http://www.edorax.com", `${site}.evil.com`, `${site}:444/`, "https://evil.com/https://www.edorax.com/"]) expect(fromReader(from, site)).toBe(false);
});
