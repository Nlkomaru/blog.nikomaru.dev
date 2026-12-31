import { describe, expect, test } from "vite-plus/test";
import {
	buildArticleJsonLd,
	buildLlmsTxt,
	buildPostMarkdown,
	buildRobotsTxt,
	buildSitemapXml,
	canonicalIndexUrl,
	canonicalPostUrl,
	extractExcerpt,
	isPublicIndexingEnabled,
} from "./seo";

describe("seo helpers", () => {
	test("builds canonical URLs for integrated and standalone modes", () => {
		expect(canonicalPostUrl("ar6ozewf0n")).toBe("https://www.nikomaru.dev/blog/ar6ozewf0n");
		expect(canonicalPostUrl("a b")).toBe("https://www.nikomaru.dev/blog/a%20b");
		expect(canonicalPostUrl("ar6ozewf0n", true)).toBe("https://blog.nikomaru.dev/posts/ar6ozewf0n");
		expect(canonicalIndexUrl(false)).toBe("https://www.nikomaru.dev/talks");
		expect(canonicalIndexUrl(true)).toBe("https://blog.nikomaru.dev/");
	});

	test("toggles robots.txt between authoring-only block and standalone public indexing", () => {
		expect(isPublicIndexingEnabled("true")).toBe(true);
		expect(isPublicIndexingEnabled("false")).toBe(false);
		expect(isPublicIndexingEnabled(undefined)).toBe(false);

		const blocked = buildRobotsTxt(false);
		expect(blocked).toBe("User-agent: *\nDisallow: /\n");
		expect(blocked).not.toContain("Allow:");
		expect(blocked).not.toContain("Sitemap:");

		const open = buildRobotsTxt(true);
		expect(open).toContain("Allow: /");
		expect(open).toContain("Sitemap: https://blog.nikomaru.dev/sitemap.xml");
	});

	test("extracts plain text excerpt without MDX tags or code blocks", () => {
		const md = [
			"# Heading",
			'<Image id="abc" alt="x" />',
			"```ts",
			"const hidden = 1;",
			"```",
			'カメラを買って[SONY α7C](https://sony.jp)を使っています。<Cite id="ref1" />',
		].join("\n\n");
		expect(extractExcerpt(md)).toBe("Heading カメラを買ってSONY α7Cを使っています。");
	});

	test("escapes HTML-sensitive characters in JSON-LD", () => {
		const raw = buildArticleJsonLd({
			title: "A <script>&",
			description: "desc",
			slug: "test-slug",
			created: "2026-02-22",
			imageUrl: "https://example.com/a.avif",
		});
		expect(raw).not.toContain("<script>");
		expect(raw).toContain("\\u003cscript\\u003e\\u0026");
		expect(JSON.parse(raw)).toMatchObject({
			"@type": "BlogPosting",
			url: "https://www.nikomaru.dev/blog/test-slug",
			inLanguage: "ja",
		});
	});

	test("builds sitemap XML and llms.txt with canonical and markdown URLs", () => {
		const posts = [
			{ slug: "post-a", title: "A & B", created: "2026-02-22", updated: "2026-03-01" },
		];
		const xml = buildSitemapXml(posts);
		expect(xml).toContain("<loc>https://www.nikomaru.dev/talks</loc>");
		expect(xml).toContain("<loc>https://www.nikomaru.dev/blog/post-a</loc>");
		expect(xml).toContain("<lastmod>2026-03-01</lastmod>");

		const llms = buildLlmsTxt(posts);
		expect(llms).toContain("[A & B](https://www.nikomaru.dev/blog/post-a)");
		expect(llms).toContain("https://blog.nikomaru.dev/posts/post-a.md");
	});

	test("builds markdown document with references", () => {
		const md = buildPostMarkdown({
			title: "Title",
			slug: "s",
			created: "2026-02-22",
			body: "Body<MobileBreak /> text. `<MobileBreak />`",
			references: [
				{
					id: "r1",
					title: "Paper",
					authors: "Alice",
					venue: "Conf",
					year: "2026",
					time: "",
					url: "https://example.com",
				},
			],
		});
		expect(md).toContain("# Title");
		expect(md).toContain("\nBody text. `<MobileBreak />`\n");
		expect(md).toContain("Published: 2026-02-22");
		expect(md).toContain("Canonical: https://www.nikomaru.dev/blog/s");
		expect(md).toContain("[1] Alice. [Paper](https://example.com) Conf, 2026");
	});
});
