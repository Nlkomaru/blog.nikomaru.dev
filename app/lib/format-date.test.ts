import { describe, expect, test } from "vite-plus/test";
import { formatDate } from "./format-date";

describe("formatDate", () => {
	test("converts UTC timestamps near JST midnight to the JST calendar date", () => {
		expect(formatDate("2026-12-05T16:30:00.000Z")).toBe("2026/12/6");
		expect(formatDate("2026-12-05T14:59:59.000Z")).toBe("2026/12/5");
	});

	test("returns invalid or empty strings as-is", () => {
		expect(formatDate("")).toBe("");
		expect(formatDate("not-a-date")).toBe("not-a-date");
	});
});
