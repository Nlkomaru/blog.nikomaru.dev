import { env } from "cloudflare:workers";
import { defineHandler } from "void";
import { postDateSortKey, resolvePostDate } from "../lib/format-date";
import { getHagakiClient } from "../lib/hagaki";
import { buildSitemapXml, isPublicIndexingEnabled } from "../lib/seo";

export const GET = defineHandler(async (c) => {
	const publicIndexing = isPublicIndexingEnabled(env.BLOG_PUBLIC_INDEXING);
	if (!publicIndexing) {
		return c.text("Not Found", 404, { "Cache-Control": "public, max-age=300" });
	}
	const published = await getHagakiClient()
		.posts.list({ sortBy: "created", order: "desc" })
		.catch(() => []);
	const posts = published
		.map((post) => ({
			slug: post.slug,
			title: post.title,
			created: resolvePostDate(post),
			updated: post.updated ?? null,
		}))
		.sort((a, b) => postDateSortKey(b.created).localeCompare(postDateSortKey(a.created)));

	return c.body(buildSitemapXml(posts, publicIndexing), 200, {
		"Content-Type": "application/xml; charset=utf-8",
		"Cache-Control": "public, max-age=300",
	});
});
