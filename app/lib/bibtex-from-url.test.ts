import { describe, expect, it } from "vite-plus/test";
import { extractReferenceUrl, parseGeneratedBibtex, parseMcpToolResult } from "./bibtex-from-url";

describe("extractReferenceUrl", () => {
	it("accepts trimmed http(s) URLs", () => {
		expect(extractReferenceUrl("  https://arxiv.org/abs/1706.03762  ")).toBe(
			"https://arxiv.org/abs/1706.03762",
		);
		expect(extractReferenceUrl("http://example.com/post?a=1")).toBe("http://example.com/post?a=1");
	});

	it("rejects BibTeX, non-http schemes, and multi-token text", () => {
		expect(extractReferenceUrl("@misc{a, title = {x}}")).toBeNull();
		expect(extractReferenceUrl("javascript:alert(1)")).toBeNull();
		expect(extractReferenceUrl("https://example.com extra")).toBeNull();
		expect(extractReferenceUrl("not a url")).toBeNull();
		expect(extractReferenceUrl("")).toBeNull();
	});
});

describe("parseGeneratedBibtex", () => {
	it("extracts a BibTeX entry from plain or fenced output", () => {
		const raw = `@article{vaswani2017,
  title = {Attention Is All You Need},
  author = {Vaswani, Ashish},
  year = {2017}
}`;
		expect(parseGeneratedBibtex(`\`\`\`bibtex\n${raw}\n\`\`\``)).toEqual({
			id: "vaswani2017",
			bibtex: raw,
		});
	});

	it("rejects empty or invalid output", () => {
		expect(() => parseGeneratedBibtex("")).toThrow("empty content");
		expect(() => parseGeneratedBibtex("no bibtex here")).toThrow("missing valid BibTeX entry");
	});
});

describe("parseMcpToolResult", () => {
	it("joins text content blocks", () => {
		expect(
			parseMcpToolResult({
				result: {
					content: [
						{ type: "text", text: "line 1" },
						{ type: "image", text: "ignored" },
						{ type: "text", text: "line 2" },
					],
				},
			}),
		).toBe("line 1\nline 2");
	});

	it("throws on JSON-RPC error or tool error", () => {
		expect(() => parseMcpToolResult({ error: { message: "boom" } })).toThrow("boom");
		expect(() =>
			parseMcpToolResult({
				result: { isError: true, content: [{ type: "text", text: "rate limited" }] },
			}),
		).toThrow("rate limited");
	});
});
