import { env } from "cloudflare:workers";
import { decodeImages, type EncodedImage, type PostDetail } from "@morinoparty/hagaki";
import { committerFromBetterAuth } from "@morinoparty/hagaki/auth/better-auth";
import { ImageValidationError } from "@morinoparty/hagaki/image";
import { HTTPException } from "hono/http-exception";
import type { AuthSession } from "./auth";
import { getHagakiClient } from "./hagaki";
import { validateCommitInput } from "./post-validation";
import { generateRandomSlug } from "./random-slug";

export interface CommitPostInput {
	post: PostDetail;
	/** Images referenced by the body that are not committed yet (base64 AVIF). */
	images: EncodedImage[];
	/** Repo paths of images that should be removed in this commit. */
	deletePaths?: string[];
}

interface GetEditorPostInput {
	/** Empty for a brand-new post. */
	slug: string;
	/**
	 * uuid carried back in the URL after the first save. Reused for a
	 * not-yet-in-manifest post so a reload doesn't mint a fresh uuid and
	 * create a duplicate `content/article/<uuid>/` for the same slug.
	 */
	knownUuid?: string;
}

/** Editor page data. Callers must run `requireAuthorPage` first. */
export async function getEditorPost(data: GetEditorPostInput) {
	const client = getHagakiClient();
	const { post, isNew } = await client.posts.getForEdit({
		slug: data.slug || undefined,
		uuid: data.knownUuid,
	});
	// 既存記事を開こうとしてリポジトリ読み込みに失敗した場合は空エディタで上書きしない。
	if ((data.slug || data.knownUuid) && isNew) {
		throw new HTTPException(503, { message: "could not load post" });
	}

	if (isNew) {
		post.draft = true;
		let cdnLoaded = true;
		const published = await client.posts.list().catch(() => {
			cdnLoaded = false;
			return [];
		});
		const publishedUuids = new Set(published.map((p) => p.uuid));
		const drafts = await client.posts
			.listDrafts({ publishedUuids, cdnLoaded, limit: 20 })
			.catch(() => []);
		const taken = new Set([...published.map((p) => p.slug), ...drafts.map((d) => d.slug)]);
		let slug = post.slug;
		if (!slug) {
			do {
				slug = generateRandomSlug();
			} while (taken.has(slug));
			post.slug = slug;
		}
	}

	return {
		post,
		isNew,
		cdnBaseUrl: env.HAGAKI_CDN_BASE_URL,
		imagePaths: client.posts.imagePaths(post.uuid),
	};
}

/**
 * Atomic save: validates every new image the editor sent, then commits the
 * post, those images and the removed images in a single commit.
 */
export async function commitPost(session: AuthSession, rawData: CommitPostInput) {
	let validated: ReturnType<typeof validateCommitInput>;
	try {
		validated = validateCommitInput(rawData);
	} catch (e) {
		throw new HTTPException(400, { message: e instanceof Error ? e.message : String(e) });
	}

	const { post, images, deletePaths } = validated;
	let decoded: ReturnType<typeof decodeImages>;
	try {
		decoded = decodeImages(images);
	} catch (e) {
		throw new HTTPException(400, { message: e instanceof Error ? e.message : String(e) });
	}

	// The committer id must be stable across logins: the GitHub login.
	const login = session.user.githubUsername as string;
	const committer = committerFromBetterAuth(
		{ user: { ...session.user, id: login } },
		{ defaultEmail: `${login}@users.noreply.github.com` },
	);

	try {
		return await getHagakiClient().posts.save(post, {
			images: decoded,
			deletePaths,
			checkSlug: true,
			committer,
			commitMessage: commitMessage(post.slug, decoded.length, deletePaths.length, post.draft),
		});
	} catch (e) {
		if (e instanceof ImageValidationError) {
			throw new HTTPException(400, { message: e.message });
		}
		if (e instanceof Error && e.message.startsWith("savePost:")) {
			const status = e.message.includes("already used") ? 409 : 400;
			throw new HTTPException(status, { message: e.message });
		}
		throw e;
	}
}

function commitMessage(slug: string, added: number, removed: number, draft?: boolean): string {
	const segments: string[] = [];
	if (added > 0) segments.push(`+${added} image${added === 1 ? "" : "s"}`);
	if (removed > 0) segments.push(`-${removed} image${removed === 1 ? "" : "s"}`);
	const action = draft ? "Save draft" : "Update post";
	if (segments.length === 0) return `📝 ${action}: ${slug}`;
	return `📝 ${action}: ${slug} (${segments.join(", ")})`;
}
