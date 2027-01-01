import { afterEach, describe, expect, test, vi } from "vite-plus/test";
import { proofread } from "./proofread-server";

vi.mock("cloudflare:workers", () => ({ env: { OPENROUTER_API_KEY: "test" } }));

const completion = {
	choices: [
		{
			finish_reason: "stop",
			message: {
				content: JSON.stringify({ suggestions: [{ before: "取る", after: "撮る", reason: "" }] }),
			},
		},
	],
};
afterEach(() => vi.restoreAllMocks());

describe("proofread", () => {
	test("limits suggestions to the selected text", async () => {
		vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(completion));
		const body = "写真を取る。別の文。";
		await expect(proofread({ body, selection: "写真を取る。" })).resolves.toHaveLength(1);
		await expect(proofread({ body, selection: "別の文。" })).resolves.toEqual([]);
	});

	test("reports a rate limit", async () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 429 }));
		await expect(proofread({ body: "写真を取る。" })).rejects.toMatchObject({
			status: 502,
			message: expect.stringContaining("混み合っています"),
		});
	});
});
