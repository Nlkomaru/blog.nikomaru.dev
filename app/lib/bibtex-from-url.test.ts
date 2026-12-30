import { describe, expect, it } from "vite-plus/test";
import {
	extractReferenceRequest,
	parseGeneratedBibtex,
	parseMcpToolResult,
} from "./bibtex-from-url";

describe("extractReferenceRequest", () => {
	it("accepts a URL alone or inside text", () => {
		const url = "https://arxiv.org/abs/1706.03762";
		expect(extractReferenceRequest(`  ${url}  `)).toEqual({ url, time: null, text: url });
		expect(extractReferenceRequest(`この論文「${url}」の3章`)).toMatchObject({ url, time: null });
	});

	it("reads the quoted time of a YouTube video", () => {
		const video = "https://www.youtube.com/watch?v=k2jbKFIP--s";
		expect(extractReferenceRequest(`${video}\n\n10:47~15:33\n\nこれを引用したい`)).toMatchObject({
			url: `${video}&t=647s`,
			time: "10:47--15:33",
		});
		expect(extractReferenceRequest(`https://youtu.be/k2jbKFIP--s 1:02:03から`)).toMatchObject({
			url: "https://youtu.be/k2jbKFIP--s?t=3723s",
			time: "1:02:03",
		});
		expect(extractReferenceRequest("https://example.com/a 10:47")).toMatchObject({
			url: "https://example.com/a",
			time: null,
		});
	});

	it("rejects BibTeX, non-http schemes, and text without a URL", () => {
		expect(extractReferenceRequest("@misc{a, url = {https://example.com}")).toBeNull();
		expect(extractReferenceRequest("javascript:alert(1)")).toBeNull();
		expect(extractReferenceRequest("not a url")).toBeNull();
		expect(extractReferenceRequest("")).toBeNull();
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
