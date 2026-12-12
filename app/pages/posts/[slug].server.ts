import { env } from "cloudflare:workers";
import { defineHandler, defineHead, type InferProps } from "void";
import type { PageParams } from "void/routes";
import { resolvePostDate } from "../../lib/format-date";
import { getHagakiClient } from "../../lib/hagaki";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
	const { slug } = c.req.param() as PageParams<"/posts/[slug]">;
	const post = await getHagakiClient()
		.posts.getBySlug(slug)
		.catch(() => null);
	if (!post) return c.notFound();
	c.header(
		"Cache-Control",
		c.req.header("cookie") ? "private, no-store" : "public, max-age=60, stale-while-revalidate=300",
	);
	const { title, uuid, description, body } = post;
	const created = resolvePostDate(post);
	return { title, slug, uuid, description, created, body, cdnBaseUrl: env.HAGAKI_CDN_BASE_URL };
});

export const head = defineHead<Props>((_c, post) => ({
	title: `${post.title || post.slug} - にこまるのぶろぐ`,
	...(post.description ? { meta: [{ name: "description", content: post.description }] } : {}),
}));
