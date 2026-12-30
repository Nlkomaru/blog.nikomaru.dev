import { defineHandler } from "void";
import { postDateSortKey, resolvePostDate } from "../lib/format-date";
import { getHagakiClient } from "../lib/hagaki";
import { buildSitemapXml } from "../lib/seo";

export const GET = defineHandler(async (c) => {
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

	return c.body(buildSitemapXml(posts), 200, {
		"Content-Type": "application/xml; charset=utf-8",
		"Cache-Control": "public, max-age=300",
	});
});
