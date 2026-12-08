import { defineHandler, type InferProps } from "void";
import { getHagakiClient } from "../lib/hagaki";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async () => {
	const posts = await getHagakiClient()
		.posts.list({ sortBy: "created", order: "desc" })
		// Before the first content deploy the CDN has no manifest yet.
		.catch(() => []);
	return {
		posts: posts.map(({ title, slug, description, created }) => ({
			title,
			slug,
			description,
			created,
		})),
	};
});
