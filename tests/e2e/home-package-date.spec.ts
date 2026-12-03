import { expect, test, type Page } from "@playwright/test";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { initialAppState } from "../../src/lib/demo-data";
import type { DeliveryPackage } from "../../src/lib/types";

const sampleNames = [
  "איתי כהן",
  "נימרה הרגיל אילון",
  "משתמשת בדיקה בעלת שם משפחה ארוך במיוחד",
  "Example Alexanderson שם בדיקה",
  "דנה לוי-כהן (בדיקה)",
  "שםארוךמאודללאמרווחיםלבדיקתגלישה",
];

async function seed(page: Page, names = sampleNames, overrides: Partial<DeliveryPackage>[] = []) {
  const state = structuredClone(initialAppState);
  state.packages = names.map((ownerName, index) => ({
    id: `date-test-${index}`,
    ownerName,
    ownerUserId: index % 2 === 0 ? "u-admin" : "u-hila",
    pickupLocationId: "post-office",
    status: "waiting",
    publicSummary: "ממתינה לאיסוף",
    createdAt: "2026-12-03T10:00:00Z",
    updatedAt: new Date().toISOString(),
    ...overrides[index],
  }));
  await page.addInitScript(state => {
    localStorage.clear();
    localStorage.setItem("lahav-packages-demo-state", JSON.stringify({
      version: "2026-06-29-pitzutz-opening-hours", state,
    }));
  }, state);
  await page.goto("/?e2eDemo=1");
  await expect(page.locator(".package-card")).toHaveCount(names.length);
  await page.evaluate(() => document.fonts.ready);
}

async function layout(page: Page) {
  return page.locator(".package-card").evaluateAll(cards => cards.map(card => {
    const element = (selector: string) => card.querySelector<HTMLElement>(selector)!;
    const box = (selector: string) => element(selector).getBoundingClientRect();
    const name = box(".package-name");
    const location = box(".package-meta");
    const badge = box(".package-status-slot");
    const date = box(".package-created-date");
    const contact = box(".package-whatsapp-link");
    const outer = card.getBoundingClientRect();
    const center = (rect: DOMRect) => rect.top + rect.height / 2;
    const expectedDateCenter = Math.max(center(location), badge.bottom + 6 + date.height / 2);
    return {
      name: element(".package-name").textContent,
      lines: Math.round(name.height / parseFloat(getComputedStyle(element(".package-name")).lineHeight)),
      nameFont: getComputedStyle(element(".package-name")).fontSize,
      locationFont: getComputedStyle(element(".package-meta")).fontSize,
      dateFont: getComputedStyle(element(".package-created-date")).fontSize,
      dateDirection: getComputedStyle(element(".package-created-date")).direction,
      gap: date.top - badge.bottom,
      badgeOffset: Math.abs(center(name) - center(badge)),
      dateOffset: Math.abs(center(date) - expectedDateCenter),
      horizontalOffset: Math.abs((badge.left + badge.width / 2) - (date.left + date.width / 2)),
      overlap: badge.right > name.left + 1 || date.right > location.left + 1,
      overflow: element(".package-name").scrollWidth > name.width + 1 || date.bottom > outer.bottom - 4,
      contactOffset: contact.top - outer.top,
      contentWithinCard: name.left >= outer.left && name.right <= contact.left && date.left >= outer.left,
    };
  }));
}

async function assertLayout(page: Page) {
  await expect.poll(async () => (await layout(page)).every(row =>
    row.gap >= 5.8 && row.badgeOffset < 1 && row.dateOffset < 1 &&
    row.horizontalOffset < 1 && !row.overlap && !row.overflow && row.contentWithinCard,
  )).toBe(true);
  const rows = await layout(page);
  for (const row of rows) {
    expect(row.nameFont).toBe("15px");
    expect(row.locationFont).toBe("12px");
    expect(row.dateFont).toBe("11px");
    expect(row.dateDirection).toBe("ltr");
    expect(row.contactOffset).toBeCloseTo(rows[0].contactOffset, 0);
  }
  return rows;
}

for (const width of [320, 375, 414, 1280]) {
  test(`Home creation dates align short and wrapped names at ${width}px`, async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.setViewportSize({ width, height: 896 });
    await seed(page);
    const rows = await assertLayout(page);
    if (width >= 375) expect(rows[0].lines).toBe(1);
    expect(rows.some(row => row.lines > 1)).toBe(true);
    await expect(page.locator(".package-created-date")).toHaveText(Array(sampleNames.length).fill("03/12"));
    await expect(page.locator(".package-remove-button")).toHaveCount(3);
    await page.screenshot({ path: testInfo.outputPath(`home-dates-${width}.png`) });
    await page.setViewportSize({ width: width === 320 ? 414 : 320, height: 896 });
    await assertLayout(page);
    // Font changes can change wrapping without a viewport resize.
    await page.addStyleTag({ content: ".package-name { font-size:19px !important; }" });
    await expect.poll(async () => (await layout(page)).every(row => row.badgeOffset < 1 && row.gap >= 5.8 && !row.overflow)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("Home creation dates use createdAt, hide unknown dates, and leave other statuses unchanged", async ({ page }) => {
  await seed(page, ["יצירה", "חסר", "לא תקין", "נאספה", "נמסרה"], [
    { updatedAt: "2026-12-20T10:00:00Z" },
    { createdAt: undefined },
    { createdAt: "bad-date" },
    { status: "collected" },
    { status: "arrived" },
  ]);
  await expect(page.locator(".package-created-date")).toHaveCount(1);
  await expect(page.locator(".package-created-date")).toHaveText("03/12");
  await expect(page.locator(".package-created-date")).toHaveAttribute("datetime", "2026-12-03T10:00:00.000Z");
  await expect(page.locator(".package-created-date")).toHaveAttribute("title", "נוספה ב־03/12/2026");
  const card = page.locator(".package-card").filter({ hasText: "יצירה" });
  await expect(card.getByRole("link")).toHaveAttribute("href", "https://wa.me/972584411883");
  await card.getByRole("button", { name: "ממתינה לאיסוף" }).click();
  await expect(page.locator(".location-button")).not.toHaveCount(0);
});

test("Home dates support the read-only existing-user name audit", async ({ page }, testInfo) => {
  test.skip(!process.env.HOME_NAME_AUDIT_FILE, "Optional local-only personal-name audit; synthetic cases always run above.");
  const audit = JSON.parse(readFileSync(process.env.HOME_NAME_AUDIT_FILE!, "utf8")) as { names: string[] };
  await page.setViewportSize({ width: 320, height: 896 });
  await seed(page, audit.names);
  const wrapped = new Map<string, { name: string; lines: number; widths: number[] }>();
  const counts: Record<number, number> = {};
  for (const width of [320, 375, 414]) {
    await page.setViewportSize({ width, height: 896 });
    const rows = await assertLayout(page);
    counts[width] = rows.filter(row => row.lines > 1).length;
    for (const row of rows.filter(row => row.lines > 1)) {
      const entry = wrapped.get(row.name!) ?? { name: row.name!, lines: row.lines, widths: [] };
      entry.widths.push(width);
      wrapped.set(row.name!, entry);
    }
  }
  mkdirSync("output/guide-preview", { recursive: true });
  writeFileSync("output/guide-preview/wrapped-name-audit.json", JSON.stringify({ viewport: 320, tested: audit.names.length, counts, wrapped: [...wrapped.values()] }, null, 2));
  await page.screenshot({ path: testInfo.outputPath("existing-user-names.png") });
  expect(wrapped.size).toBeGreaterThan(0);
});
