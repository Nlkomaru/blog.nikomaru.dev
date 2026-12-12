import { describe, expect, test } from "vite-plus/test";
import { buildCalendarDays } from "./date-picker";

describe("buildCalendarDays", () => {
	test("builds a fixed 42-day grid with leading and trailing month days", () => {
		// 2026-12-01 は火曜日（日曜始まりで先頭に 11/29, 11/30 が入る）。
		const cells = buildCalendarDays(2026, 12);
		expect(cells).toHaveLength(42);
		expect(cells[0]).toEqual({ date: "2026-11-29", day: 29, inMonth: false });
		expect(cells[2]).toEqual({ date: "2026-12-01", day: 1, inMonth: true });
		expect(cells[32]).toEqual({ date: "2026-12-31", day: 31, inMonth: true });
		expect(cells[41]).toEqual({ date: "2027-01-09", day: 9, inMonth: false });
	});

	test("handles leap year February correctly", () => {
		const cells = buildCalendarDays(2024, 2);
		const febDays = cells.filter((c) => c.inMonth);
		expect(febDays).toHaveLength(29);
		expect(febDays[28]?.date).toBe("2024-02-29");
	});
});
