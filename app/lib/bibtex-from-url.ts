import { parseBibtex, type Reference } from "./bibliography";

/** 長い貼り付けで API の費用が膨らまないようにする上限。 */
const MAX_REQUEST_LENGTH = 4_000;

/** 文章に書かれた `10:47~15:33` や `1:02:03` のような、動画の中の位置。 */
const TIME = String.raw`\d{1,2}:[0-5]\d(?::[0-5]\d)?`;
const TIME_RANGE = new RegExp(
	String.raw`(?<![\d:])(${TIME})(?:\s*(?:[-~〜～–—]+|から)\s*(${TIME}))?(?![\d:])`,
);

const YOUTUBE_HOST = /^(?:(?:www|m|music)\.)?youtube\.com$|^youtu\.be$/;

export interface ReferenceRequest {
	/** 文献の URL。YouTube で時間の指定があれば、その位置から始まる。 */
	url: string;
	/** YouTube で引用する時間。`10:47--15:33` の形。 */
	time: string | null;
	/** 入力された文章の全体。 */
	text: string;
}

function toSeconds(time: string): number {
	return time.split(":").reduce((total, part) => total * 60 + Number(part), 0);
}

/** 入力から文献の URL と、一緒に書かれた指定を取り出す。URL がなければ `null`。 */
export function extractReferenceRequest(input: string): ReferenceRequest | null {
	const text = input.trim();
	// 書きかけの BibTeX にも URL は入る。
	if (text.length > MAX_REQUEST_LENGTH || /@\w+\s*\{/.test(text)) return null;
	const found = /https?:\/\/[^\s<>"「」『』（）【】、。]+/i.exec(text)?.[0];
	if (!found || !URL.canParse(found)) return null;
	const url = new URL(found);
	const range = YOUTUBE_HOST.test(url.hostname) ? TIME_RANGE.exec(text.replace(found, " ")) : null;
	const [, start, end] = range ?? [];
	if (start) url.searchParams.set("t", `${toSeconds(start)}s`);
	return {
		url: url.toString(),
		time: start ? [start, end].filter(Boolean).join("--") : null,
		text,
	};
}

/** OpenRouter の Chat Completions API に渡す Keenable MCP ツール定義。 */
export const KEENABLE_TOOLS = [
	{
		type: "function",
		function: {
			name: "fetch_page_content",
			description:
				"Read web pages with Keenable and return each page as clean markdown (title, URL, publish date when known, content).",
			parameters: {
				type: "object",
				properties: {
					urls: {
						type: "array",
						items: { type: "string" },
						minItems: 1,
						maxItems: 10,
						description: "The URLs to read.",
					},
					max_chars: {
						type: "integer",
						minimum: 1,
						description: "Hard cap on characters returned per page.",
					},
					prompt: {
						type: "string",
						maxLength: 2000,
						description: "Optional extraction instruction for long pages.",
					},
					session_id: {
						type: "string",
						maxLength: 128,
						description: "Session ID from an earlier Keenable call in this conversation.",
					},
				},
				required: ["urls"],
				additionalProperties: false,
			},
		},
	},
	{
		type: "function",
		function: {
			name: "search_web_pages",
			description:
				"Search the live web with Keenable to verify citation metadata (authors, venue, year, DOI, arXiv ID) when missing from the page.",
			parameters: {
				type: "object",
				properties: {
					query: {
						type: "string",
						description: "Natural language search query.",
					},
					site: {
						type: "string",
						description: "Restrict results to a specific host name.",
					},
					max_results: {
						type: "integer",
						minimum: 1,
						maximum: 10,
						description: "Number of results to return.",
					},
					objective: {
						type: "string",
						maxLength: 1000,
						description: "Brief context on what citation metadata is needed.",
					},
					session_id: {
						type: "string",
						maxLength: 128,
						description: "Session ID from an earlier Keenable call in this conversation.",
					},
				},
				required: ["query"],
			},
		},
	},
] as const;

export const ALLOWED_KEENABLE_TOOLS = new Set(KEENABLE_TOOLS.map((tool) => tool.function.name));

/** Keenable MCP の JSON-RPC 応答からツール出力テキストを取り出す。 */
export function parseMcpToolResult(data: unknown): string {
	const payload = data as {
		error?: { message?: unknown; code?: unknown };
		result?: {
			isError?: boolean;
			content?: { type?: unknown; text?: unknown }[];
		};
	} | null;
	if (payload?.error) {
		throw new Error(`Keenable MCP error: ${String(payload.error.message ?? payload.error.code)}`);
	}
	const texts = (payload?.result?.content ?? [])
		.filter((item) => item?.type === "text" && typeof item.text === "string")
		.map((item) => item.text as string);
	const output = texts.join("\n").trim();
	if (payload?.result?.isError) {
		throw new Error(output || "Keenable tool call failed");
	}
	return output;
}

/** モデルの最終出力から単一の有効な BibTeX エントリを取り出す。 */
export function parseGeneratedBibtex(content: unknown): Reference {
	if (typeof content !== "string" || !content.trim()) {
		throw new Error("no usable output: empty content");
	}
	const entries = parseBibtex(content);
	const first = entries[0];
	if (!first) {
		throw new Error("no usable output: missing valid BibTeX entry");
	}
	return { id: first.id, bibtex: first.bibtex };
}
