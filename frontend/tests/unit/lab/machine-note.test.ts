import { describe, expect, it } from "vitest";
import { machineNotes } from "@/components/shell-labs/machine-note";

describe("what the lab page says about the machine", () => {
  it("says that a new machine does not have the work of earlier steps", () => {
    expect(machineNotes({ topic: "linux", passedAtStart: 1 }).join(" ")).toContain("not on this new machine");
    expect(machineNotes({ topic: "linux", passedAtStart: 0 })).toEqual([]);
  });

  it("says that a Docker machine has its images already and no internet", () => {
    const [note] = machineNotes({ topic: "docker", passedAtStart: 0 });
    expect(note).toContain("no internet");
    expect(note).toContain("docker pull");
  });
});
