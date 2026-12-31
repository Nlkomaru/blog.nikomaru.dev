import { describe, expect, test } from "vite-plus/test";
import {
	assertAssetPaths,
	isValidSlug,
	validateCommitInput,
	validatePostUuid,
} from "./post-validation";

const POST_UUID = "11111111-1111-4111-8111-111111111111";
const IMAGE_UUID = "22222222-2222-4222-8222-222222222222";

function validInput(overrides: Record<string, unknown> = {}) {
	return {
		post: {
			title: "Hello",
			slug: "hello",
			uuid: POST_UUID,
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
	test("accepts valid payload with images and optional description", () => {
		const result = validateCommitInput(
			validInput({
				images: [{ imageId: IMAGE_UUID, base64: "AQID" }],
				deletePaths: [`content/article/${POST_UUID}/assets/${IMAGE_UUID}.avif`],
			}),
		);
		expect(result.images).toEqual([{ imageId: IMAGE_UUID, base64: "AQID" }]);
		expect(result.deletePaths).toEqual([`content/article/${POST_UUID}/assets/${IMAGE_UUID}.avif`]);
	});

	test("accepts a thumbnail and rejects one whose id is not a uuid", () => {
		const withThumbnail = (imageId: string) =>
			validInput({
				post: { ...(validInput().post as object), thumbnail: { imageId, blurhash64: "" } },
			});
		expect(validateCommitInput(withThumbnail(IMAGE_UUID)).post.thumbnail?.imageId).toBe(IMAGE_UUID);
		expect(() => validateCommitInput(withThumbnail("../x"))).toThrow(/thumbnail/);
	});

	test("rejects empty base64, invalid uuid, and invalid slug", () => {
		expect(() =>
			validateCommitInput(validInput({ images: [{ imageId: IMAGE_UUID, base64: "" }] })),
		).toThrow(/base64/i);
		expect(() =>
			validateCommitInput(
				validInput({
					post: { ...(validInput().post as object), uuid: "not-a-uuid" },
				}),
			),
		).toThrow(/uuid/i);
		expect(() =>
			validateCommitInput(
				validInput({
					post: { ...(validInput().post as object), slug: "a/b" },
				}),
			),
		).toThrow(/slug/i);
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

describe("validatePostUuid", () => {
	test("accepts a uuid and rejects anything that could become another repository path", () => {
		expect(validatePostUuid({ uuid: POST_UUID })).toBe(POST_UUID);
		for (const raw of [null, {}, [], { uuid: "" }, { uuid: ".." }, { uuid: `${POST_UUID}/..` }]) {
			expect(() => validatePostUuid(raw)).toThrow("invalid post uuid");
		}
	});
});

describe("assertAssetPaths", () => {
	const dir = `content/article/${POST_UUID}/assets/`;

	test("accepts only files directly inside the assets directory", () => {
		expect(() => assertAssetPaths([`${dir}a.avif`], dir)).not.toThrow();
		for (const path of ["README.md", dir, `${dir}..`, `${dir}../index.mdx`, `${dir}a/b`]) {
			expect(() => assertAssetPaths([path], dir)).toThrow("refusing to delete");
		}
	});
});
