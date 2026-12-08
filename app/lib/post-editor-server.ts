import { env } from "cloudflare:workers";
import type { WikiPostDetail } from "@morinoparty/hagaki";
import { committerFromBetterAuth } from "@morinoparty/hagaki/auth/better-auth";
import { validateAvifUpload } from "@morinoparty/hagaki/image";
import { HTTPException } from "hono/http-exception";
import type { AuthSession } from "./auth";
import { getHagakiClient } from "./hagaki";
import { imagePathsFor } from "./image-paths";
import type { EncodedImage } from "./post-editor-images";

export interface CommitPostInput {
	post: WikiPostDetail;
	/** Images referenced by the body that are not committed yet (base64 AVIF). */
	images: EncodedImage[];
	/** Repo paths of images that should be removed in this commit. */
	deletePaths?: string[];
}

/** Post and image ids become repo path segments — uuids only. */
const UUID_REGEX = /^[a-f0-9-]{36}$/i;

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
	const cdnPost = data.slug ? await client.posts.getBySlug(data.slug).catch(() => null) : null;
	// A non-uuid `?uuid=` must not leak into repo paths — ignore it.
	const knownUuid =
		data.knownUuid && UUID_REGEX.test(data.knownUuid) ? data.knownUuid : cdnPost?.uuid;
	// Read from the repo, not the CDN: a just-saved post is not deployed yet.
	// A failed read must not become a blank editor that can overwrite the post.
	const existing = knownUuid
		? ((await client.posts.getFromRepo(knownUuid).catch(() => null)) ??
			(cdnPost?.uuid === knownUuid
				? cdnPost
				: await client.posts.getByUuid(knownUuid).catch(() => null)))
		: null;
	if (knownUuid && !existing) throw new HTTPException(503, { message: "could not load post" });
	const uuid = knownUuid ?? crypto.randomUUID();
	const post: WikiPostDetail = existing ?? {
		title: "",
		slug: data.slug,
		uuid,
		description: "",
		category: "",
		thumbnail: null,
		// Derived by the content pipeline (git history) — never authored.
		created: null,
		updated: null,
		body: "",
	};
	// New posts derive their slug from the title; refuse slugs already in use.
	const takenSlugs = existing ? [] : (await client.posts.list().catch(() => [])).map((p) => p.slug);
	return { post, takenSlugs, cdnBaseUrl: env.HAGAKI_CDN_BASE_URL };
}

/**
 * Atomic save: validates every new image the editor sent, then commits the
 * post, those images and the removed images in a single commit.
 */
export async function commitPost(session: AuthSession, data: CommitPostInput) {
	const { uuid, slug } = data.post;
	// The uuid becomes a repo path segment — never trust the client.
	if (!UUID_REGEX.test(uuid))
		throw new HTTPException(400, { message: `invalid post uuid "${uuid}"` });
	if (!slug) throw new HTTPException(400, { message: "slug is required" });

	// A post only owns its own assets directory — never trust the client to stay in it.
	const assetsPrefix = imagePathsFor(uuid).repoDir;
	const files = data.images.map(({ imageId, base64 }) => {
		if (!UUID_REGEX.test(imageId))
			throw new HTTPException(400, { message: `invalid image id "${imageId}"` });
		const content = Uint8Array.fromBase64(base64);
		// 500KB + `ftyp` AVIF check — never commit arbitrary bytes.
		try {
			validateAvifUpload(content);
		} catch (e) {
			throw new HTTPException(400, { message: e instanceof Error ? e.message : String(e) });
		}
		return { path: `${assetsPrefix}${imageId}.avif`, content };
	});
	const deletePaths = data.deletePaths ?? [];
	for (const path of deletePaths) {
		if (!path.startsWith(assetsPrefix) || path.includes("..") || path.endsWith("/")) {
			throw new HTTPException(400, {
				message: `refusing to delete "${path}" — outside ${assetsPrefix}`,
			});
		}
	}

	// The committer id must be stable across logins: the GitHub login.
	const login = session.user.githubUsername as string;
	const committer = committerFromBetterAuth(
		{ user: { ...session.user, id: login } },
		{ defaultEmail: `${login}@users.noreply.github.com` },
	);
	return getHagakiClient().posts.save(data.post, {
		files,
		deletePaths,
		committer,
		commitMessage: commitMessage(slug, files.length, deletePaths.length),
	});
}

function commitMessage(slug: string, added: number, removed: number): string {
	const segments: string[] = [];
	if (added > 0) segments.push(`+${added} image${added === 1 ? "" : "s"}`);
	if (removed > 0) segments.push(`-${removed} image${removed === 1 ? "" : "s"}`);
	if (segments.length === 0) return `📝 Update post: ${slug}`;
	return `📝 Update post: ${slug} (${segments.join(", ")})`;
}
