import { env } from "cloudflare:workers";
import {
	citedIds,
	type Reference,
	type ReferenceSummary,
	summarizeReference,
} from "./bibliography";
import { getHagakiClient } from "./hagaki";

/** 記事ディレクトリの中の、文献を置くディレクトリ。 */
export const referenceDir = (uuid: string) =>
	`${env.HAGAKI_GITHUB_CONTENT_PATH}/${uuid}/reference/`;

/** リポジトリにある記事の文献。まだデプロイされていないものも含む（エディタ用）。 */
export async function listReferences(uuid: string): Promise<Reference[]> {
	const { posts, files } = getHagakiClient();
	const dir = referenceDir(uuid);
	const paths = (await posts.repoPaths(uuid)).filter(
		(path) => path.startsWith(dir) && path.endsWith(".bib"),
	);
	return Promise.all(
		paths.map(async (path) => {
			const file = await files.get(path);
			return { id: path.slice(dir.length, -".bib".length), bibtex: file?.text ?? "" };
		}),
	);
}

/** 本文で引用している文献を番号順に返す。取得できない文献は id だけを出す。 */
export async function getCitedReferences(uuid: string, body: string): Promise<ReferenceSummary[]> {
	return Promise.all(
		citedIds(body).map(async (id) => {
			const url = `${env.HAGAKI_CDN_BASE_URL}/article/${uuid}/reference/${id}.bib`;
			const bibtex = await fetch(url, { signal: AbortSignal.timeout(2000) })
				.then((res) => (res.ok ? res.text() : ""))
				.catch(() => "");
			return summarizeReference({ id, bibtex });
		}),
	);
}

/** 下書きの本文で引用している文献。CDN にはまだないので、リポジトリから読む。 */
export async function getDraftCitedReferences(
	uuid: string,
	body: string,
): Promise<ReferenceSummary[]> {
	const ids = citedIds(body);
	if (ids.length === 0) return [];
	const references = new Map((await listReferences(uuid)).map((ref) => [ref.id, ref]));
	return ids.map((id) => summarizeReference(references.get(id) ?? { id, bibtex: "" }));
}
