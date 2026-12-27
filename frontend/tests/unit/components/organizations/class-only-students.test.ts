import { describe, expect, it } from "vitest";
import { filterClassOnlyStudents } from "@/components/organizations/class-only-students";
import type { OrganizationClassOnlyStudentRow } from "@/shared/api/organizations";

const rows: OrganizationClassOnlyStudentRow[] = [
  { userId: "u1", name: "Ben Mentee", email: "ben@example.com", classIds: ["c1"], joinedAt: "2026-12-01T00:00:00.000Z" },
  { userId: "u2", name: "Cara Student", email: null, classIds: ["c2", "c1"], joinedAt: "2026-12-02T00:00:00.000Z" },
];

describe("filterClassOnlyStudents", () => {
  it("keeps everyone with no filters", () => {
    expect(filterClassOnlyStudents(rows, "", "ALL").map((row) => row.userId)).toEqual(["u1", "u2"]);
  });

  it("matches name or email, ignoring case", () => {
    expect(filterClassOnlyStudents(rows, "BEN@", "ALL").map((row) => row.userId)).toEqual(["u1"]);
    expect(filterClassOnlyStudents(rows, "cara", "ALL").map((row) => row.userId)).toEqual(["u2"]);
  });

  it("filters by class, and shows nobody under 'no class assigned'", () => {
    expect(filterClassOnlyStudents(rows, "", "c2").map((row) => row.userId)).toEqual(["u2"]);
    expect(filterClassOnlyStudents(rows, "", "UNASSIGNED")).toEqual([]);
  });
});
