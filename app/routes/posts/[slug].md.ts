import { defineHandler } from "void";
import { resolvePostDate } from "../../lib/format-date";
import { getHagakiClient } from "../../lib/hagaki";
import { getCitedReferences } from "../../lib/references";
import { buildPostMarkdown } from "../../lib/seo";

export const GET = defineHandler(async (c) => {
	const slug = c.req.param("slug");
	if (!slug) return c.notFound();
	const post = await getHagakiClient()
		.posts.getBySlug(slug)
		.catch(() => null);
	if (!post) return c.notFound();
	const references = await getCitedReferences(post.uuid, post.body);
	const markdown = buildPostMarkdown({
		title: post.title,
		slug,
		created: resolvePostDate(post),
		body: post.body,
		references,
	});
	return c.body(markdown, 200, {
		"Content-Type": "text/markdown; charset=utf-8",
		"Cache-Control": "public, max-age=300",
	});
});
