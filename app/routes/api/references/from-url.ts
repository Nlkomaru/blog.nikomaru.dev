import { defineHandler } from "void";
import { readAuthorRequest } from "../../../lib/author-request";
import { generateBibtexFromUrl } from "../../../lib/bibtex-from-url-server";

export const POST = defineHandler(async (c) => {
	const { payload } = await readAuthorRequest(c);
	return { reference: await generateBibtexFromUrl(payload) };
});
