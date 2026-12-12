import { describe, expect, test } from "vite-plus/test";
import { formatAvatarUrl } from "./user-avatar";

describe("formatAvatarUrl", () => {
	test("rejects non-https and invalid URLs", () => {
		expect(formatAvatarUrl(null, 64)).toBeNull();
		expect(formatAvatarUrl("http://avatars.githubusercontent.com/u/1", 64)).toBeNull();
		expect(formatAvatarUrl("javascript:alert(1)", 64)).toBeNull();
		expect(formatAvatarUrl("not a url", 64)).toBeNull();
	});

	test("adds size parameter for GitHub avatars and preserves other https URLs", () => {
		expect(formatAvatarUrl("https://avatars.githubusercontent.com/u/1?v=4", 64)).toBe(
			"https://avatars.githubusercontent.com/u/1?v=4&s=64",
		);
		expect(formatAvatarUrl("https://example.com/avatar.png", 64)).toBe(
			"https://example.com/avatar.png",
		);
	});
});
