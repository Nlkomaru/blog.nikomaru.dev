import { env } from "cloudflare:workers";
import { HTTPException } from "hono/http-exception";
import type { Suggestion } from "shuhitsu";
import { createProofreader, openRouter, RateLimitError } from "shuhitsu/ai";

/** 1 回に校正できる本文の長さ（文字数）。 */
const MAX_PROOFREAD_LENGTH = 30_000;

/**
 * 本文を Gemini Helium に読ませ、そのまま適用できる修正案を返す。
 * `selection`（選んだ文字）があれば、校正ではなく、その範囲を読みやすくする案にする。
 */
export async function proofread(payload: unknown): Promise<Suggestion[]> {
	const { body, selection } = payload as { body?: unknown; selection?: unknown };
	if (typeof body !== "string" || !body.trim()) {
		throw new HTTPException(400, { message: "本文がありません" });
	}
	if (body.length > MAX_PROOFREAD_LENGTH) {
		throw new HTTPException(413, {
			message: `一度に読めるのは ${MAX_PROOFREAD_LENGTH.toLocaleString("ja-JP")} 文字までです`,
		});
	}
	const failed = `${typeof selection === "string" ? "改善案を作れませんでした" : "校正できませんでした"}。もう一度試してください`;
	if (!env.OPENROUTER_API_KEY) {
		console.error("OPENROUTER_API_KEY is not set");
		throw new HTTPException(502, { message: failed });
	}

	const proofreader = createProofreader({
		complete: openRouter({
			apiKey: env.OPENROUTER_API_KEY,
			model: "google/gemini-helium",
			headers: { "HTTP-Referer": "https://blog.nikomaru.dev", "X-Title": "blog.nikomaru.dev" },
		}),
	});
	try {
		return typeof selection === "string"
			? await proofreader.improve(body, selection)
			: await proofreader.proofread(body);
	} catch (e) {
		console.error("proofread failed", e);
		const message =
			e instanceof RateLimitError
				? "AI が混み合っています。少し待ってからもう一度試してください"
				: failed;
		throw new HTTPException(502, { message });
	}
}
