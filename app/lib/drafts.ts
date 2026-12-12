import type { HagakiClient } from "@morinoparty/hagaki";

/** 1 リクエスト内でリポジトリから取得する下書きの上限（Workers サブリクエスト上限対策）。 */
export const MAX_DRAFT_FETCHES = 20;

/** 下書き取得時の並列数上限。 */
export const DRAFT_CONCURRENCY = 5;

export interface DraftSummary {
	uuid: string;
	title: string;
	slug: string;
	description: string;
}

/**
 * 配列の各要素に対して同時実行数を制限しながら非同期関数を実行する。
 */
export async function mapWithConcurrency<T, R>(
	items: readonly T[],
	concurrency: number,
	fn: (item: T) => Promise<R>,
): Promise<R[]> {
	if (items.length === 0) return [];
	const limit = Math.max(1, Math.min(concurrency, items.length));
	const results = Array.from<R>({ length: items.length });
	let cursor = 0;

	async function worker() {
		while (cursor < items.length) {
			const index = cursor;
			cursor += 1;
			results[index] = await fn(items[index] as T);
		}
	}

	await Promise.all(Array.from({ length: limit }, () => worker()));
	return results;
}

/**
 * CDN マニフェストに含まれない下書き記事を GitHub リポジトリから安全に取得する。
 * CDN 取得が失敗した状態で記事数が多い場合は N+1 暴走を防ぐため取得をスキップし、
 * 取得結果はタイトル／スラッグの昇順で安定ソートする。
 */
export async function loadAuthorDrafts(
	client: Pick<HagakiClient, "posts">,
	publishedUuids: ReadonlySet<string>,
	cdnLoaded: boolean,
): Promise<DraftSummary[]> {
	const repoUuids = await client.posts.listUuidsInRepo().catch(() => []);
	if (!cdnLoaded && repoUuids.length > MAX_DRAFT_FETCHES) {
		return [];
	}

	const unpublished = repoUuids
		.filter((uuid) => !publishedUuids.has(uuid))
		.slice(0, MAX_DRAFT_FETCHES);
	const loaded = await mapWithConcurrency(unpublished, DRAFT_CONCURRENCY, (uuid) =>
		client.posts.getFromRepo(uuid).catch(() => null),
	);

	return loaded
		.filter((post): post is NonNullable<typeof post> => post !== null && Boolean(post.draft))
		.map(({ uuid, title, slug, description }) => ({ uuid, title, slug, description }))
		.sort((a, b) => (a.title || a.slug).localeCompare(b.title || b.slug, "ja"));
}
