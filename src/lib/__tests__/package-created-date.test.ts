import { describe, expect, it } from "vitest";
import { getPackageCreatedDate } from "@/lib/package-created-date";

describe("Home package creation date", () => {
  it.each([
    ["2026-12-03T10:00:00Z", "03/12", "03/12/2026"],
    ["2026-12-02T22:30:00Z", "03/12", "03/12/2026"],
    ["2026-12-31T22:30:00Z", "01/01", "01/01/2027"],
    ["2026-06-01T21:30:00Z", "02/06", "02/06/2026"],
    ["2024-02-29T10:00:00Z", "29/02", "29/02/2024"],
  ])("formats %s in Israel time", (createdAt, label, fullDate) => {
    expect(getPackageCreatedDate(createdAt)).toEqual({ label, fullDate, dateTime: createdAt.replace("Z", ".000Z") });
  });

  it.each([undefined, "", "   ", "invalid", "2026-13-42T10:00:00Z"])("hides absent/invalid creation date %s", createdAt => {
    expect(getPackageCreatedDate(createdAt)).toBeNull();
  });
});
