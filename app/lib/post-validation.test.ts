import { describe, expect, test, vi } from "vite-plus/test";
import { editorImageUrl, imagePathsFor } from "./image-paths";
import { isValidSlug, validateCommitInput } from "./post-validation";

// @morinoparty/hagaki/image のチャンクが Node ESM で拡張子なしの @jsquash/avif/encode を読むためモックする。
vi.mock("@morinoparty/hagaki/image", () => ({
	validateAvifUpload(bytes: Uint8Array) {
		const header = String.fromCharCode(...bytes.slice(4, 12));
		if (header !== "ftypavif") throw new Error("invalid avif");
	},
}));

const POST_UUID = "11111111-1111-4111-8111-111111111111";
const IMAGE_UUID = "22222222-2222-4222-8222-222222222222";

// 最小の AVIF ftyp ヘッダ（validateAvifUpload が通過するバイト列）。
const VALID_AVIF_BASE64 = new Uint8Array([
	0x00, 0x00, 0x00, 0x10, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66, 0x00, 0x00, 0x00, 0x00,
]).toBase64();

function validInput(overrides: Record<string, unknown> = {}) {
	return {
		post: {
			title: "Hello",
			slug: "hello",
			uuid: POST_UUID,
			description: "",
			category: "",
			thumbnail: null,
			created: null,
			updated: null,
			body: "body",
		},
		images: [],
		deletePaths: [],
		...overrides,
	};
}

describe("isValidSlug", () => {
	test("accepts clean and percent-encoded slugs, rejects path characters", () => {
		expect(isValidSlug("hello-world")).toBe(true);
		expect(isValidSlug("%E3%81%AB%E3%81%93")).toBe(true);
		expect(isValidSlug("")).toBe(false);
		expect(isValidSlug("..")).toBe(false);
		expect(isValidSlug("a/b")).toBe(false);
		expect(isValidSlug("a b")).toBe(false);
	});
});

describe("validateCommitInput", () => {
	test("builds asset paths from custom contentPath", () => {
		const result = validateCommitInput(
			validInput({
				images: [{ imageId: IMAGE_UUID, base64: VALID_AVIF_BASE64 }],
				deletePaths: [`custom/posts/${POST_UUID}/assets/${IMAGE_UUID}.avif`],
			}),
			"custom/posts",
		);
		expect(result.files[0]?.path).toBe(`custom/posts/${POST_UUID}/assets/${IMAGE_UUID}.avif`);
		expect(result.deletePaths).toEqual([`custom/posts/${POST_UUID}/assets/${IMAGE_UUID}.avif`]);
		expect(imagePathsFor(POST_UUID, "content/notes").urlPrefix).toBe(`/notes/${POST_UUID}/assets/`);
		expect(editorImageUrl(IMAGE_UUID, POST_UUID)).toBe(
			`/api/posts/image?uuid=${POST_UUID}&id=${IMAGE_UUID}`,
		);
	});

	test("rejects malformed base64, invalid uuid, and deletePaths outside post assets", () => {
		expect(() =>
			validateCommitInput(validInput({ images: [{ imageId: IMAGE_UUID, base64: "!!!" }] })),
		).toThrow(/base64/i);
		expect(() =>
			validateCommitInput(
				validInput({
					deletePaths: [`content/article/${POST_UUID}/assets/../secret.mdx`],
				}),
			),
		).toThrow(/refusing to delete/i);
		expect(() =>
			validateCommitInput(
				validInput({
					post: { ...(validInput().post as object), uuid: "not-a-uuid" },
				}),
			),
		).toThrow(/uuid/i);
	});

	test("validates optional option.date override", () => {
		expect(() =>
			validateCommitInput(
				validInput({
					post: { ...(validInput().post as object), option: { date: "2026-12-01" } },
				}),
			),
		).not.toThrow();
		expect(() =>
			validateCommitInput(
				validInput({
					post: { ...(validInput().post as object), option: { date: "2026-02-31" } },
				}),
			),
		).toThrow(/invalid date override/i);
		expect(() =>
			validateCommitInput(
				validInput({
					post: { ...(validInput().post as object), option: { date: "not-a-date" } },
				}),
			),
		).toThrow(/invalid date override/i);
	});
});
