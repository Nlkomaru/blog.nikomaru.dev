import { describe, expect, test } from "vite-plus/test";
import { isAllowedLogin } from "./auth-allowlist";

describe("isAllowedLogin", () => {
	test("matches GitHub logins case-insensitively and trims whitespace", () => {
		expect(isAllowedLogin("nlkomaru", "Nlkomaru, other-user")).toBe(true);
		expect(isAllowedLogin("  Other-User ", "Nlkomaru, other-user")).toBe(true);
	});

	test("rejects missing or unlisted logins", () => {
		expect(isAllowedLogin(null, "Nlkomaru")).toBe(false);
		expect(isAllowedLogin(undefined, "Nlkomaru")).toBe(false);
		expect(isAllowedLogin("", "Nlkomaru")).toBe(false);
		expect(isAllowedLogin("stranger", "Nlkomaru")).toBe(false);
	});
});
