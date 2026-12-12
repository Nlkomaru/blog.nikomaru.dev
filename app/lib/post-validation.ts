import type { WikiPostDetail } from "@morinoparty/hagaki";
import { validateAvifUpload } from "@morinoparty/hagaki/image";
import { isDateOnly } from "./format-date";
import { DEFAULT_CONTENT_PATH, imagePathsFor } from "./image-paths";

const UUID_REGEX = /^[a-f0-9-]{36}$/i;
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
 * 値が UUID 形式の文字列であるかを検証する。
 */
export function isValidUuid(value: unknown): value is string {
	return typeof value === "string" && UUID_REGEX.test(value);
}

/**
 * 値が記事の URL スラッグとして安全な非空文字列であるかを検証する。
 */
export function isValidSlug(value: unknown): value is string {
	if (typeof value !== "string" || value.length === 0) return false;
	if (value === "." || value === "..") return false;
	return !INVALID_SLUG_CHARS.test(value) && !hasControlChar(value);
}

/**
 * base64 文字列をバイト列へデコードする。不正な文字列は明示的な Error を投げる。
 */
export function decodeBase64Bytes(base64: unknown): Uint8Array {
	if (typeof base64 !== "string" || base64.length === 0) {
		throw new Error("image base64 payload must be a non-empty string");
	}
	try {
		return Uint8Array.fromBase64(base64);
	} catch {
		throw new Error("invalid base64 image payload");
	}
}

export interface ValidatedCommitPayload {
	post: WikiPostDetail;
	files: { path: string; content: Uint8Array }[];
	deletePaths: string[];
}

/**
 * 保存 API が受け取った JSON ペイロードを検証し、安全な書き込みデータへ正規化する。
 */
export function validateCommitInput(
	raw: unknown,
	contentPath = DEFAULT_CONTENT_PATH,
): ValidatedCommitPayload {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
		throw new Error("invalid commit payload");
	}
	const input = raw as Record<string, unknown>;
	if (!input.post || typeof input.post !== "object" || Array.isArray(input.post)) {
		throw new Error("post is required");
	}
	const postRecord = input.post as Record<string, unknown>;
	if (!isValidUuid(postRecord.uuid)) {
		throw new Error(`invalid post uuid "${String(postRecord.uuid ?? "")}"`);
	}
	if (!isValidSlug(postRecord.slug)) {
		throw new Error(`invalid slug "${String(postRecord.slug ?? "")}"`);
	}
	if (typeof postRecord.title !== "string") throw new Error("title must be a string");
	if (typeof postRecord.description !== "string") throw new Error("description must be a string");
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
	const assetsPrefix = imagePathsFor(postRecord.uuid, contentPath).repoDir;
	const files = input.images.map((item) => {
		if (!item || typeof item !== "object" || Array.isArray(item)) {
			throw new Error("invalid image item");
		}
		const { imageId, base64 } = item as Record<string, unknown>;
		if (!isValidUuid(imageId)) {
			throw new Error(`invalid image id "${String(imageId ?? "")}"`);
		}
		const content = decodeBase64Bytes(base64);
		// 500KB + `ftyp` AVIF check — never commit arbitrary bytes.
		validateAvifUpload(content);
		return { path: `${assetsPrefix}${imageId}.avif`, content };
	});

	const rawDeletePaths = input.deletePaths ?? [];
	if (!Array.isArray(rawDeletePaths)) {
		throw new Error("deletePaths must be an array");
	}
	const deletePaths = rawDeletePaths.map((path) => {
		if (typeof path !== "string") {
			throw new Error("deletePaths entries must be strings");
		}
		if (!path.startsWith(assetsPrefix) || path.includes("..") || path.endsWith("/")) {
			throw new Error(`refusing to delete "${path}" — outside ${assetsPrefix}`);
		}
		return path;
	});

	return {
		post: input.post as WikiPostDetail,
		files,
		deletePaths,
	};
}
