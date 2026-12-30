import type { ReferenceSummary } from "./bibliography";
import { toJstDateOnly } from "./format-date";

export const CANONICAL_ORIGIN = "https://www.nikomaru.dev";
export const BLOG_ORIGIN = "https://blog.nikomaru.dev";
export const SITE_NAME = "にこまるのぶろぐ";
export const DEFAULT_DESCRIPTION = "にこまるのブログ。日々の出来事や技術・学びの記録。";

export interface SeoPostItem {
	slug: string;
	title: string;
	created: string | null;
	updated?: string | null;
}

export function canonicalPostUrl(slug: string): string {
	return `${CANONICAL_ORIGIN}/blog/${encodeURIComponent(slug)}`;
}

export function blogMarkdownUrl(slug: string): string {
	return `${BLOG_ORIGIN}/posts/${encodeURIComponent(slug)}.md`;
}

/** Markdown / MDX 本文から検索結果や OGP 向けの短い説明文を作る。 */
export function extractExcerpt(markdown: string, maxLength = 140): string {
	const cleaned = markdown
		.replace(/```[\s\S]*?```/g, " ")
		.replace(/~~~[\s\S]*?~~~/g, " ")
		.replace(/<Image\b[^>]*\/>/g, " ")
		.replace(/<Cite\b[^>]*\/>/g, " ")
		.replace(/^:::.*$/gm, " ")
		.replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
		.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
		.replace(/`([^`]+)`/g, "$1")
		.replace(/^#{1,6}\s+/gm, "")
		.replace(/[*_~>]/g, "")
		.replace(/\s+/g, " ")
		.trim();
	if (cleaned.length <= maxLength) return cleaned;
	return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}

export function buildArticleJsonLd(input: {
	title: string;
	description: string;
	slug: string;
	created: string | null;
	updated?: string | null;
	imageUrl?: string | null;
}): string {
	const url = canonicalPostUrl(input.slug);
	const data: Record<string, unknown> = {
		"@context": "https://schema.org",
		"@type": "BlogPosting",
		headline: input.title,
		description: input.description,
		url,
		mainEntityOfPage: url,
		inLanguage: "ja",
		author: {
			"@type": "Person",
			name: "Nikomaru",
			url: CANONICAL_ORIGIN,
		},
		publisher: {
			"@type": "Person",
			name: "Nikomaru",
			url: CANONICAL_ORIGIN,
		},
		...(input.created ? { datePublished: input.created } : {}),
		...(input.updated ? { dateModified: input.updated } : {}),
		...(input.imageUrl ? { image: input.imageUrl } : {}),
	};
	return JSON.stringify(data)
		.replace(/</g, "\\u003c")
		.replace(/>/g, "\\u003e")
		.replace(/&/g, "\\u0026");
}

function escapeXml(value: string): string {
	return value
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

export function buildSitemapXml(posts: readonly SeoPostItem[]): string {
	const entries = [
		`  <url><loc>${escapeXml(`${CANONICAL_ORIGIN}/talks`)}</loc></url>`,
		...posts.map((post) => {
			const loc = escapeXml(canonicalPostUrl(post.slug));
			const lastmodRaw = post.updated ?? post.created;
			const lastmod = lastmodRaw
				? `<lastmod>${escapeXml(toJstDateOnly(lastmodRaw))}</lastmod>`
				: "";
			return `  <url><loc>${loc}</loc>${lastmod}</url>`;
		}),
	].join("\n");

	return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`;
}

export function buildLlmsTxt(posts: readonly SeoPostItem[]): string {
	const lines = [
		`# ${SITE_NAME}`,
		"",
		`> ${DEFAULT_DESCRIPTION}`,
		"",
		`Canonical archive: ${CANONICAL_ORIGIN}/talks`,
		"",
		"## Posts",
		"",
		...posts.map((post) => {
			const date = post.created ? `${toJstDateOnly(post.created)} — ` : "";
			return `- [${post.title || post.slug}](${canonicalPostUrl(post.slug)}): ${date}Markdown: ${blogMarkdownUrl(post.slug)}`;
		}),
		"",
	];
	return lines.join("\n");
}

export function buildPostMarkdown(input: {
	title: string;
	slug: string;
	created: string | null;
	body: string;
	references: readonly ReferenceSummary[];
}): string {
	const lines = [`# ${input.title || input.slug}`, ""];
	if (input.created) lines.push(`Published: ${toJstDateOnly(input.created)}`);
	lines.push(`Canonical: ${canonicalPostUrl(input.slug)}`, "", input.body.trim());
	if (input.references.length > 0) {
		lines.push("", "## References", "");
		input.references.forEach((ref, i) => {
			const parts = [
				ref.authors ? `${ref.authors.replace(/\.$/, "")}.` : "",
				ref.url ? `[${ref.title}](${ref.url})` : ref.title,
				[ref.venue, ref.year].filter(Boolean).join(", "),
			].filter(Boolean);
			lines.push(`[${i + 1}] ${parts.join(" ")}`);
		});
	}
	return `${lines.join("\n")}\n`;
}
