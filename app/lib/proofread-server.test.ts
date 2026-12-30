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
/** ヘッダーだけ届いて、本文が途中で止まった応答。 */
const stalled = () =>
	new Response(
		new ReadableStream({
			start: (stream) => stream.error(new DOMException("timed out", "TimeoutError")),
		}),
	);

afterEach(() => vi.restoreAllMocks());

describe("proofread", () => {
	test("retries once when the response body stalls", async () => {
		vi.spyOn(console, "warn").mockImplementation(() => {});
		const fetch = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValueOnce(stalled())
			.mockResolvedValueOnce(Response.json(completion));
		await expect(proofread({ body: "写真を取る。" })).resolves.toHaveLength(1);
		expect(fetch).toHaveBeenCalledTimes(2);
	});

	test("limits suggestions to the selected text", async () => {
		vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(completion));
		const body = "写真を取る。別の文。";
		await expect(proofread({ body, selection: "写真を取る。" })).resolves.toHaveLength(1);
		await expect(proofread({ body, selection: "別の文。" })).resolves.toEqual([]);
	});

	test("does not retry a rate limit", async () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		const fetch = vi
			.spyOn(globalThis, "fetch")
			.mockResolvedValue(new Response(null, { status: 429 }));
		await expect(proofread({ body: "写真を取る。" })).rejects.toMatchObject({ status: 502 });
		expect(fetch).toHaveBeenCalledTimes(1);
	});
});
