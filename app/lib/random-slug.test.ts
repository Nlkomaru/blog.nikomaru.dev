import { describe, expect, test } from "vite-plus/test";
import { generateRandomSlug } from "./random-slug";

describe("generateRandomSlug", () => {
	test("generates lowercase alphanumeric slugs with default and custom lengths", () => {
		const slug = generateRandomSlug();
		expect(slug).toMatch(/^[0-9a-z]{10}$/);
		expect(generateRandomSlug(16)).toMatch(/^[0-9a-z]{16}$/);
	});

	test("produces distinct values across consecutive calls", () => {
		const slugs = new Set(Array.from({ length: 20 }, () => generateRandomSlug()));
		expect(slugs.size).toBe(20);
	});
});
