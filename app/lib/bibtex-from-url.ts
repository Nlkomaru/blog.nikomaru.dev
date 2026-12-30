import { parseBibtex, type Reference } from "./bibliography";

/** 入力文字列が単一の http(s) URL なら正規化した文字列を返す。 */
export function extractReferenceUrl(text: string): string | null {
	const trimmed = text.trim();
	if (!trimmed || /\s/.test(trimmed)) return null;
	if (!/^https?:\/\//i.test(trimmed)) return null;
	try {
		const url = new URL(trimmed);
		return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
	} catch {
		return null;
	}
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
