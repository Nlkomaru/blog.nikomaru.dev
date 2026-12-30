import { env } from "cloudflare:workers";
import { defineHandler, defineHead, type InferProps } from "void";
import type { PageParams } from "void/routes";
import { resolvePostDate } from "../../lib/format-date";
import { getHagakiClient } from "../../lib/hagaki";
import { buildRelatedGraph } from "../../lib/related-graph";
import { getCitedReferences } from "../../lib/references";
import { getRelatedIndex } from "../../lib/related-posts";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
	const { slug } = c.req.param() as PageParams<"/posts/[slug]">;
	const [post, relatedIndex] = await Promise.all([
		getHagakiClient()
			.posts.getBySlug(slug)
			.catch(() => null),
		getRelatedIndex(),
	]);
	if (!post) return c.notFound();
	c.header(
		"Cache-Control",
		c.req.header("cookie") ? "private, no-store" : "public, max-age=60, stale-while-revalidate=300",
	);
	const { title, uuid, description, body } = post;
	const created = resolvePostDate(post);
	return {
		title,
		slug,
		uuid,
		description,
		created,
		body,
		references: await getCitedReferences(uuid, body),
		related: buildRelatedGraph(relatedIndex, uuid),
		cdnBaseUrl: env.HAGAKI_CDN_BASE_URL,
	};
});

export const head = defineHead<Props>((_c, post) => ({
	title: `${post.title || post.slug} - にこまるのぶろぐ`,
	...(post.description ? { meta: [{ name: "description", content: post.description }] } : {}),
}));
