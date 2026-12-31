import { describe, expect, test } from "vite-plus/test";
import { removedImagePaths } from "./post-images";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const config = { urlPrefix: "/article/x/assets/", repoDir: "content/article/x/assets/" };
const path = (id: string) => `${config.repoDir}${id}.avif`;
const image = (id: string) => `<Image imageId="${id}" alt="" />`;
const thumbnail = (imageId: string) => ({ imageId, blurhash64: "" });

describe("removedImagePaths", () => {
	test("removes a replaced or cleared thumbnail", () => {
		const before = { body: "", thumbnail: thumbnail(A) };
		expect(removedImagePaths(before, { body: "", thumbnail: thumbnail(B) }, config)).toEqual([
			path(A),
		]);
		expect(removedImagePaths(before, { body: "", thumbnail: null }, config)).toEqual([path(A)]);
		expect(removedImagePaths(before, before, config)).toEqual([]);
	});

	test("keeps an image that the body or the thumbnail still uses", () => {
		const both = { body: image(A), thumbnail: thumbnail(A) };
		expect(removedImagePaths(both, { ...both, thumbnail: null }, config)).toEqual([]);
		expect(removedImagePaths(both, { ...both, body: "" }, config)).toEqual([]);
		expect(removedImagePaths(both, { body: "", thumbnail: null }, config)).toEqual([path(A)]);
	});
});
