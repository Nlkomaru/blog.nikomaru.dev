import { env } from "cloudflare:workers";
import {
	decodeImages,
	type EncodedImage,
	type PostDetail,
	SaveConflictError,
} from "@morinoparty/hagaki";
import { committerFromBetterAuth } from "@morinoparty/hagaki/auth/better-auth";
import { ImageValidationError } from "@morinoparty/hagaki/image";
import { HTTPException } from "hono/http-exception";
import type { AuthSession } from "./auth";
import type { Reference } from "./bibliography";
import { getHagakiClient } from "./hagaki";
import { assertAssetPaths, validateCommitInput } from "./post-validation";
import { generateRandomSlug } from "./random-slug";
import { listReferences, referenceDir } from "./references";

export interface CommitPostInput {
	post: PostDetail;
	/** Images referenced by the body that are not committed yet (base64 AVIF). */
	images: EncodedImage[];
	/** Repo paths of images that should be removed in this commit. */
	deletePaths?: string[];
	/** Every reference of the post, sent only when they changed. */
	references?: Reference[];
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

/** 公開記事と、リポジトリにある下書き。 */
async function listPublishedAndDrafts() {
	const { posts } = getHagakiClient();
	let cdnLoaded = true;
	const published = await posts.list().catch(() => {
		cdnLoaded = false;
		return [];
	});
	const publishedUuids = new Set(published.map((p) => p.uuid));
	const drafts = await posts.listDrafts({ publishedUuids, cdnLoaded, limit: 20 }).catch(() => []);
	return { published, drafts };
}

/** slug が一致する下書き。呼び出し側で執筆者かどうかを確かめること。 */
export async function findDraftBySlug(slug: string): Promise<PostDetail | null> {
	const { drafts } = await listPublishedAndDrafts();
	return drafts.find((draft) => draft.slug === slug) ?? null;
}

/** リポジトリにある最新の記事。呼び出し側で執筆者かどうかを確かめること。 */
export async function findSavedPost(uuid: string, slug: string): Promise<PostDetail | null> {
	const post = await getHagakiClient()
		.posts.getFromRepo(uuid)
		.catch(() => null);
	return post?.slug === slug ? post : null;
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
		const { published, drafts } = await listPublishedAndDrafts();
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
		references: isNew ? [] : await listReferences(post.uuid),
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

	const { post, images, deletePaths, references } = validated;
	const client = getHagakiClient();
	let decoded: ReturnType<typeof decodeImages>;
	try {
		decoded = decodeImages(images);
		assertAssetPaths(deletePaths, client.posts.imagePaths(post.uuid).repoDir);
	} catch (e) {
		throw new HTTPException(400, { message: e instanceof Error ? e.message : String(e) });
	}

	try {
		const referenceFiles = references && (await referenceChanges(post.uuid, references));
		return await client.posts.save(post, {
			images: decoded,
			files: referenceFiles?.files,
			deletePaths: [...deletePaths, ...(referenceFiles?.deletePaths ?? [])],
			// reference/ is next to assets/. Every path is built or checked above.
			allowPathsOutsidePost: true,
			checkSlug: true,
			committer: committerOf(session),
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

/** Files that turn the post's `reference/` directory into exactly `references`. */
async function referenceChanges(uuid: string, references: Reference[]) {
	const dir = referenceDir(uuid);
	const current = new Map((await listReferences(uuid)).map(({ id, bibtex }) => [id, bibtex]));
	const kept = new Set(references.map(({ id }) => id));
	return {
		files: references
			.map(({ id, bibtex }) => ({ id, content: `${bibtex}\n` }))
			.filter(({ id, content }) => current.get(id) !== content)
			.map(({ id, content }) => ({ path: `${dir}${id}.bib`, content })),
		deletePaths: [...current.keys()].filter((id) => !kept.has(id)).map((id) => `${dir}${id}.bib`),
	};
}

/** The committer id must be stable across logins: the GitHub login. */
function committerOf(session: AuthSession) {
	const login = session.user.githubUsername as string;
	return committerFromBetterAuth(
		{ user: { ...session.user, id: login } },
		{ defaultEmail: `${login}@users.noreply.github.com` },
	);
}

/** Marks the repository copy as a draft, so edits that are not deployed yet are kept. */
export async function unpublishPost(session: AuthSession, uuid: string): Promise<string> {
	const { posts } = getHagakiClient();
	const post = await posts.getFromRepo(uuid);
	if (!post) throw new HTTPException(404, { message: "post not found" });
	const { sha, ...detail } = post;
	try {
		const { commitSha } = await posts.save(
			{ ...detail, draft: true },
			{
				expectedSha: sha,
				committer: committerOf(session),
				commitMessage: commitMessage(post.slug, 0, 0, true),
			},
		);
		return commitSha;
	} catch (e) {
		if (e instanceof SaveConflictError) {
			throw new HTTPException(409, { message: "post was changed at the same time" });
		}
		throw e;
	}
}

/** Deletes the post and its images in one commit. The git history still has them. */
export async function deletePost(session: AuthSession, uuid: string): Promise<string> {
	const client = getHagakiClient();
	const deletePaths = await client.posts.repoPaths(uuid);
	if (deletePaths.length === 0) throw new HTTPException(404, { message: "post not found" });
	const { commitSha } = await client.commits.commitFiles({
		deletePaths,
		committer: committerOf(session),
		commitMessage: `🔥 Delete post: ${uuid}`,
	});
	return commitSha;
}

function commitMessage(slug: string, added: number, removed: number, draft?: boolean): string {
	const segments: string[] = [];
	if (added > 0) segments.push(`+${added} image${added === 1 ? "" : "s"}`);
	if (removed > 0) segments.push(`-${removed} image${removed === 1 ? "" : "s"}`);
	const action = draft ? "Save draft" : "Update post";
	if (segments.length === 0) return `📝 ${action}: ${slug}`;
	return `📝 ${action}: ${slug} (${segments.join(", ")})`;
}
