import { env } from "cloudflare:workers";
import type { WikiPostDetail } from "@morinoparty/hagaki";
import { committerFromBetterAuth } from "@morinoparty/hagaki/auth/better-auth";
import { HTTPException } from "hono/http-exception";
import type { AuthSession } from "./auth";
import { loadAuthorDrafts } from "./drafts";
import { getHagakiClient } from "./hagaki";
import type { EncodedImage } from "./post-editor-images";
import { isValidUuid, validateCommitInput } from "./post-validation";
import { generateRandomSlug } from "./random-slug";

export interface CommitPostInput {
	post: WikiPostDetail;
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
	const cdnPost = data.slug ? await client.posts.getBySlug(data.slug).catch(() => null) : null;
	// A non-uuid `?uuid=` must not leak into repo paths — ignore it.
	const knownUuid = data.knownUuid && isValidUuid(data.knownUuid) ? data.knownUuid : cdnPost?.uuid;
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

	let slug = data.slug;
	if (!existing && !slug) {
		let cdnLoaded = true;
		const published = await client.posts.list().catch(() => {
			cdnLoaded = false;
			return [];
		});
		const drafts = await loadAuthorDrafts(client, new Set(published.map((p) => p.uuid)), cdnLoaded);
		const taken = new Set([...published.map((p) => p.slug), ...drafts.map((d) => d.slug)]);
		do {
			slug = generateRandomSlug();
		} while (taken.has(slug));
	}

	const post: WikiPostDetail = existing
		? { ...existing, created: existing.created ?? cdnPost?.created ?? null }
		: {
				title: "",
				slug,
				uuid,
				description: "",
				category: "",
				thumbnail: null,
				// Derived by the content pipeline (git history) — never authored.
				created: null,
				updated: null,
				draft: true,
				body: "",
			};

	return {
		post,
		isNew: !existing,
		cdnBaseUrl: env.HAGAKI_CDN_BASE_URL,
		contentPath: env.HAGAKI_GITHUB_CONTENT_PATH,
	};
}

/**
 * Atomic save: validates every new image the editor sent, then commits the
 * post, those images and the removed images in a single commit.
 */
export async function commitPost(session: AuthSession, rawData: CommitPostInput) {
	let validated: ReturnType<typeof validateCommitInput>;
	try {
		validated = validateCommitInput(rawData, env.HAGAKI_GITHUB_CONTENT_PATH);
	} catch (e) {
		throw new HTTPException(400, { message: e instanceof Error ? e.message : String(e) });
	}

	const { post, files, deletePaths } = validated;
	const { uuid, slug } = post;
	const client = getHagakiClient();

	// サーバー側でも既存公開記事とのスラッグ衝突を検証する。
	const existingBySlug = await client.posts.getBySlug(slug).catch(() => null);
	if (existingBySlug && existingBySlug.uuid !== uuid) {
		throw new HTTPException(409, { message: "slug is already taken" });
	}

	// The committer id must be stable across logins: the GitHub login.
	const login = session.user.githubUsername as string;
	const committer = committerFromBetterAuth(
		{ user: { ...session.user, id: login } },
		{ defaultEmail: `${login}@users.noreply.github.com` },
	);
	return client.posts.save(post, {
		files,
		deletePaths,
		committer,
		commitMessage: commitMessage(slug, files.length, deletePaths.length, post.draft),
	});
}

function commitMessage(slug: string, added: number, removed: number, draft?: boolean): string {
	const segments: string[] = [];
	if (added > 0) segments.push(`+${added} image${added === 1 ? "" : "s"}`);
	if (removed > 0) segments.push(`-${removed} image${removed === 1 ? "" : "s"}`);
	const action = draft ? "Save draft" : "Update post";
	if (segments.length === 0) return `📝 ${action}: ${slug}`;
	return `📝 ${action}: ${slug} (${segments.join(", ")})`;
}
