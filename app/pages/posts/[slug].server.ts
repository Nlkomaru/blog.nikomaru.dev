import { env } from "cloudflare:workers";
import { defaultImageUrl } from "@morinoparty/hagaki/react";
import { defineHandler, defineHead, type InferProps } from "void";
import type { PageParams } from "void/routes";
import { isAllowedAuthor } from "../../lib/auth";
import { resolvePostDate } from "../../lib/format-date";
import { getHagakiClient } from "../../lib/hagaki";
import { findDraftBySlug, findSavedPost } from "../../lib/post-editor-server";
import { getCitedReferences, getDraftCitedReferences } from "../../lib/references";
import { buildRelatedGraph } from "../../lib/related-graph";
import { getRelatedIndex } from "../../lib/related-posts";
import {
	buildArticleJsonLd,
	canonicalPostUrl,
	extractExcerpt,
	isPublicIndexingEnabled,
	SITE_NAME,
} from "../../lib/seo";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
	const { slug } = c.req.param() as PageParams<"/posts/[slug]">;
	// リポジトリの内容は執筆者にだけ見せる。読者のリクエストでは GitHub API を叩かない。
	const isAuthor = isAllowedAuthor(c.get("authSession")?.user);
	// エディタは保存後に uuid を付けて移ってくる。CDN への反映を待たずに保存した内容を見せる。
	const savedUuid = isAuthor ? c.req.query("uuid") : undefined;
	const [saved, published, relatedIndex] = await Promise.all([
		savedUuid ? findSavedPost(savedUuid, slug) : null,
		getHagakiClient()
			.posts.getBySlug(slug)
			.catch(() => null),
		getRelatedIndex(),
	]);
	const fromRepo = saved ?? (!published && isAuthor ? await findDraftBySlug(slug) : null);
	const post = fromRepo ?? published;
	if (!post) return c.notFound();
	c.header(
		"Cache-Control",
		c.req.header("cookie") ? "private, no-store" : "public, max-age=60, stale-while-revalidate=300",
	);
	const { title, uuid, description, body, updated } = post;
	const created = resolvePostDate(post);
	const imageId = post.thumbnail?.imageId ?? relatedIndex[uuid]?.imageId ?? null;
	const ogImageUrl = imageId
		? defaultImageUrl({ cdnBaseUrl: env.HAGAKI_CDN_BASE_URL, articleId: uuid, imageId })
		: null;
	const excerpt = description || extractExcerpt(body);
	return {
		title,
		slug,
		uuid,
		description,
		excerpt,
		created,
		updated: updated ?? null,
		ogImageUrl,
		body,
		draft: Boolean(post.draft),
		/** Read from the repository, so its images and references may not be on the CDN yet. */
		fromRepo: fromRepo !== null,
		references: await (fromRepo ? getDraftCitedReferences : getCitedReferences)(uuid, body),
		related: buildRelatedGraph(relatedIndex, uuid),
		cdnBaseUrl: env.HAGAKI_CDN_BASE_URL,
	};
});

export const head = defineHead<Props>((_c, post) => {
	const publicIndexing = isPublicIndexingEnabled(env.BLOG_PUBLIC_INDEXING);
	const title = post.title || post.slug;
	const pageTitle = `${title} - ${SITE_NAME}`;
	const canonical = canonicalPostUrl(post.slug, publicIndexing);
	const description = post.excerpt || title;
	return {
		title: pageTitle,
		meta: [
			...(!publicIndexing || post.draft ? [{ name: "robots", content: "noindex, nofollow" }] : []),
			{ name: "description", content: description },
			{ property: "og:site_name", content: SITE_NAME },
			{ property: "og:type", content: "article" },
			{ property: "og:title", content: title },
			{ property: "og:description", content: description },
			{ property: "og:url", content: canonical },
			{ property: "og:locale", content: "ja_JP" },
			...(post.ogImageUrl ? [{ property: "og:image", content: post.ogImageUrl }] : []),
			{ name: "twitter:card", content: post.ogImageUrl ? "summary_large_image" : "summary" },
			{ name: "twitter:title", content: title },
			{ name: "twitter:description", content: description },
			...(post.ogImageUrl ? [{ name: "twitter:image", content: post.ogImageUrl }] : []),
		],
		link: [{ rel: "canonical", href: canonical }],
		script: [
			{
				type: "application/ld+json",
				innerHTML: buildArticleJsonLd({
					title,
					description,
					slug: post.slug,
					created: post.created,
					updated: post.updated,
					imageUrl: post.ogImageUrl,
					publicIndexing,
				}),
			},
		],
	};
});
