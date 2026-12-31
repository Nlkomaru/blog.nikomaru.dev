import { type EncodedImage, isUuid, type PostDetail } from "@morinoparty/hagaki";
import { HTTPException } from "hono/http-exception";
import { isReferenceId, parseBibtex, type Reference } from "./bibliography";
import { isDateOnly } from "./format-date";

// 空白・パス区切り・URL予約文字（/, \, ?, #）を拒否する。
const INVALID_SLUG_CHARS = /[\s/\\?#]/;

function hasControlChar(value: string): boolean {
	for (let i = 0; i < value.length; i += 1) {
		const code = value.charCodeAt(i);
		if (code < 0x20 || code === 0x7f) return true;
	}
	return false;
}

/**
 * 値が記事の URL スラッグとして安全な非空文字列であるかを検証する。
 */
export function isValidSlug(value: unknown): value is string {
	if (typeof value !== "string" || value.length === 0) return false;
	if (value === "." || value === "..") return false;
	return !INVALID_SLUG_CHARS.test(value) && !hasControlChar(value);
}

/** 記事 1 件を対象にする API の本文 `{ uuid }` を検証する。uuid はリポジトリのパスになる。 */
export function validatePostUuid(raw: unknown): string {
	const uuid = (raw as { uuid?: unknown } | null)?.uuid;
	if (!isUuid(uuid)) throw new HTTPException(400, { message: "invalid post uuid" });
	return uuid;
}

export interface ValidatedCommitPayload {
	post: PostDetail;
	images: EncodedImage[];
	deletePaths: string[];
	/** 記事の文献すべて。変更がなければ `undefined`。 */
	references: Reference[] | undefined;
}

/**
 * 保存 API が受け取った JSON ペイロードの型・境界を検証する。
 * base64 デコード・AVIF 検証・`deletePaths` の所有ディレクトリ検査は `hagaki` の
 * `decodeImages` と `posts.save` に委ねる。
 */
export function validateCommitInput(raw: unknown): ValidatedCommitPayload {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
		throw new Error("invalid commit payload");
	}
	const input = raw as Record<string, unknown>;
	if (!input.post || typeof input.post !== "object" || Array.isArray(input.post)) {
		throw new Error("post is required");
	}
	const postRecord = input.post as Record<string, unknown>;
	if (!isUuid(postRecord.uuid)) {
		throw new Error(`invalid post uuid "${String(postRecord.uuid ?? "")}"`);
	}
	if (!isValidSlug(postRecord.slug)) {
		throw new Error(`invalid slug "${String(postRecord.slug ?? "")}"`);
	}
	if (typeof postRecord.title !== "string") throw new Error("title must be a string");
	if (postRecord.description !== undefined && typeof postRecord.description !== "string") {
		throw new Error("description must be a string");
	}
	if (postRecord.thumbnail) {
		const { imageId, blurhash64 } = postRecord.thumbnail as Record<string, unknown>;
		if (!isUuid(imageId) || typeof blurhash64 !== "string") throw new Error("invalid thumbnail");
	}
	if (typeof postRecord.body !== "string") throw new Error("body must be a string");
	if (postRecord.option !== undefined) {
		if (
			!postRecord.option ||
			typeof postRecord.option !== "object" ||
			Array.isArray(postRecord.option)
		) {
			throw new Error("option must be an object");
		}
		const optionRecord = postRecord.option as Record<string, unknown>;
		if (optionRecord.date !== undefined && !isDateOnly(optionRecord.date)) {
			throw new Error("invalid date override");
		}
	}

	if (!Array.isArray(input.images)) {
		throw new Error("images must be an array");
	}
	const images = input.images.map((item) => {
		if (!item || typeof item !== "object" || Array.isArray(item)) {
			throw new Error("invalid image item");
		}
		const { imageId, base64 } = item as Record<string, unknown>;
		if (!isUuid(imageId)) {
			throw new Error(`invalid image id "${String(imageId ?? "")}"`);
		}
		if (typeof base64 !== "string" || base64.length === 0) {
			throw new Error("image base64 payload must be a non-empty string");
		}
		return { imageId, base64 };
	});

	const rawDeletePaths = input.deletePaths ?? [];
	if (!Array.isArray(rawDeletePaths)) {
		throw new Error("deletePaths must be an array");
	}
	const deletePaths = rawDeletePaths.map((path) => {
		if (typeof path !== "string") {
			throw new Error("deletePaths entries must be strings");
		}
		return path;
	});

	return {
		post: input.post as PostDetail,
		images,
		deletePaths,
		references: validateReferences(input.references),
	};
}

/** 文献の id はファイル名に、中身はそのまま公開ファイルになる。 */
function validateReferences(raw: unknown): Reference[] | undefined {
	if (raw === undefined) return undefined;
	if (!Array.isArray(raw)) throw new Error("references must be an array");
	const references = raw.map((item) => {
		const { id, bibtex } = (item ?? {}) as Record<string, unknown>;
		if (!isReferenceId(id)) throw new Error(`invalid reference id "${String(id ?? "")}"`);
		if (typeof bibtex !== "string" || bibtex.length > 20_000 || parseBibtex(bibtex).length !== 1) {
			throw new Error(`invalid BibTeX for reference "${id}"`);
		}
		return { id, bibtex };
	});
	if (new Set(references.map(({ id }) => id)).size !== references.length) {
		throw new Error("duplicate reference id");
	}
	return references;
}

/**
 * `deletePaths` が記事の画像ディレクトリ直下のファイルだけを指すことを確かめる。
 * 文献を保存するときは hagaki の同じ検査を外すため、代わりにこれを呼ぶ。
 */
export function assertAssetPaths(paths: string[], assetsDir: string): void {
	for (const path of paths) {
		const name = path.startsWith(assetsDir) ? path.slice(assetsDir.length) : "";
		if (!name || name === "." || name === ".." || name.includes("/")) {
			throw new Error(`refusing to delete "${path}"`);
		}
	}
}
