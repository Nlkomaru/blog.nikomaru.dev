import { describe, expect, test } from "vite-plus/test";
import {
	formatDate,
	isDateOnly,
	postDateSortKey,
	resolvePostDate,
	toJstDateOnly,
} from "./format-date";

describe("isDateOnly", () => {
	test("accepts valid calendar dates and rejects invalid ones", () => {
		expect(isDateOnly("2026-12-01")).toBe(true);
		expect(isDateOnly("2024-02-29")).toBe(true);
		expect(isDateOnly("2026-02-31")).toBe(false);
		expect(isDateOnly("2026-12-1")).toBe(false);
		expect(isDateOnly("2026-12-01T00:00:00Z")).toBe(false);
	});
});

describe("formatDate", () => {
	test("converts UTC timestamps near JST midnight to the JST calendar date", () => {
		expect(formatDate("2026-12-05T16:30:00.000Z")).toBe("2026/12/6");
		expect(formatDate("2026-12-05T14:59:59.000Z")).toBe("2026/12/5");
	});

	test("formats YYYY-MM-DD overrides directly without shifting", () => {
		expect(formatDate("2026-01-09")).toBe("2026/1/9");
	});

	test("returns invalid or empty strings as-is", () => {
		expect(formatDate("")).toBe("");
		expect(formatDate("not-a-date")).toBe("not-a-date");
	});
});

describe("resolvePostDate & postDateSortKey", () => {
	test("prefers valid option.date over created and sorts mixed dates accurately", () => {
		expect(
			resolvePostDate({
				created: "2026-12-10T00:00:00.000Z",
				option: { date: "2026-11-01" },
			}),
		).toBe("2026-11-01");
		expect(
			resolvePostDate({
				created: "2026-12-10T00:00:00.000Z",
				option: { date: "2026-02-31" },
			}),
		).toBe("2026-12-10T00:00:00.000Z");

		const dates = ["2026-12-05T14:30:00.000Z", "2026-12-07", "2026-12-06"];
		const sorted = [...dates].sort((a, b) => postDateSortKey(b).localeCompare(postDateSortKey(a)));
		expect(sorted).toEqual(["2026-12-07", "2026-12-06", "2026-12-05T14:30:00.000Z"]);
	});

	test("converts Date and ISO timestamps to JST YYYY-MM-DD", () => {
		expect(toJstDateOnly("2026-12-05T16:30:00.000Z")).toBe("2026-12-06");
		expect(toJstDateOnly(new Date("2026-12-05T14:59:59.000Z"))).toBe("2026-12-05");
		expect(toJstDateOnly("2026-12-01")).toBe("2026-12-01");
	});
});
