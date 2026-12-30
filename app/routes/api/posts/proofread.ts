import { defineHandler } from "void";
import { readAuthorRequest } from "../../../lib/author-request";
import { proofread } from "../../../lib/proofread-server";

export const POST = defineHandler(async (c) => {
	const { payload } = await readAuthorRequest(c);
	return { suggestions: await proofread(payload) };
});
