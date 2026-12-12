import { describe, expect, test, vi } from "vite-plus/test";
import { loadAuthorDrafts, MAX_DRAFT_FETCHES } from "./drafts";

function makePost(uuid: string, title: string, draft = true) {
	return {
		uuid,
		title,
		slug: title.toLowerCase(),
		description: "",
		category: "",
		thumbnail: null,
		created: null,
		updated: null,
		draft,
		body: "",
	};
}

describe("loadAuthorDrafts", () => {
	test("skips repo fetches when CDN failed and repo exceeds MAX_DRAFT_FETCHES", async () => {
		const getFromRepo = vi.fn();
		const uuids = Array.from({ length: MAX_DRAFT_FETCHES + 1 }, (_, i) => `u-${i}`);
		const drafts = await loadAuthorDrafts(
			{
				posts: {
					listUuidsInRepo: async () => uuids,
					getFromRepo,
				},
			} as never,
			new Set(),
			false,
		);
		expect(drafts).toEqual([]);
		expect(getFromRepo).not.toHaveBeenCalled();
	});

	test("filters non-drafts and sorts drafts deterministically", async () => {
		const drafts = await loadAuthorDrafts(
			{
				posts: {
					listUuidsInRepo: async () => ["u-pub", "u-b", "u-a"],
					getFromRepo: async (uuid: string) => {
						if (uuid === "u-pub") return makePost(uuid, "Published", false);
						if (uuid === "u-b") return makePost(uuid, "Beta", true);
						return makePost(uuid, "Alpha", true);
					},
				},
			} as never,
			new Set(),
			true,
		);
		expect(drafts.map((d) => d.title)).toEqual(["Alpha", "Beta"]);
	});
});
