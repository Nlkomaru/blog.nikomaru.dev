import { env } from "cloudflare:workers";
import { defineHandler, defineHead, type InferProps } from "void";
import { isAllowedAuthor } from "../lib/auth";
import { postDateSortKey, resolvePostDate } from "../lib/format-date";
import { getHagakiClient } from "../lib/hagaki";
import { getRelatedIndex } from "../lib/related-posts";
import {
	canonicalIndexUrl,
	DEFAULT_DESCRIPTION,
	isPublicIndexingEnabled,
	SITE_NAME,
} from "../lib/seo";
import { buildTopConstellation } from "../lib/top-constellation";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
	const client = getHagakiClient();
	let cdnLoaded = true;
	const [published, relatedIndex] = await Promise.all([
		client.posts
			.list({ sortBy: "created", order: "desc" })
			// Before the first content deploy the CDN has no manifest yet.
			.catch(() => {
				cdnLoaded = false;
				return [];
			}),
		getRelatedIndex(),
	]);

	// 執筆者がログインしているときだけリポジトリ内の下書きを取得し、公開読者には GitHub API を叩かない。
	const drafts = isAllowedAuthor(c.get("authSession")?.user)
		? (
				await client.posts
					.listDrafts({
						publishedUuids: new Set(published.map((p) => p.uuid)),
						cdnLoaded,
						limit: 20,
					})
					.catch(() => [])
			).map(({ uuid, title, slug }) => ({ uuid, title, slug }))
		: [];

	c.header(
		"Cache-Control",
		c.req.header("cookie") ? "private, no-store" : "public, max-age=60, stale-while-revalidate=300",
	);

	const posts = published
		.map((post) => ({
			uuid: post.uuid,
			title: post.title,
			slug: post.slug,
			created: resolvePostDate(post),
		}))
		.sort((a, b) => postDateSortKey(b.created).localeCompare(postDateSortKey(a.created)));

	const constellation = buildTopConstellation(posts, relatedIndex);

	return {
		drafts,
		posts,
		constellation,
	};
});

export const head = defineHead(() => {
	const publicIndexing = isPublicIndexingEnabled(env.BLOG_PUBLIC_INDEXING);
	const indexUrl = canonicalIndexUrl(publicIndexing);
	return {
		title: SITE_NAME,
		meta: [
			...(!publicIndexing ? [{ name: "robots", content: "noindex, nofollow" }] : []),
			{ name: "description", content: DEFAULT_DESCRIPTION },
			{ property: "og:site_name", content: SITE_NAME },
			{ property: "og:type", content: "website" },
			{ property: "og:title", content: SITE_NAME },
			{ property: "og:description", content: DEFAULT_DESCRIPTION },
			{ property: "og:url", content: indexUrl },
			{ property: "og:locale", content: "ja_JP" },
			{ name: "twitter:card", content: "summary" },
			{ name: "twitter:title", content: SITE_NAME },
			{ name: "twitter:description", content: DEFAULT_DESCRIPTION },
		],
		link: [{ rel: "canonical", href: indexUrl }],
	};
});
