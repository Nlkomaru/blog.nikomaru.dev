import { env } from "cloudflare:workers";

export interface RelatedPost {
	slug: string;
	title: string;
	/** 埋め込みベクトルのコサイン類似度。 */
	score: number;
}

/**
 * 公開記事の uuid ごとに、類似度の高い順の関連記事（最大 5 件）を返す。
 * `related.json` は記事の保存ごとに走る blog-content のビルド（scripts/related.mjs）が生成する。
 * 関連記事は補助的な表示なので、取得に失敗しても記事ページは表示する。
 */
export async function getRelatedPosts(): Promise<Record<string, RelatedPost[]>> {
	try {
		const res = await fetch(`${env.HAGAKI_CDN_BASE_URL}/related.json`, {
			signal: AbortSignal.timeout(2000),
		});
		return res.ok ? await res.json() : {};
	} catch {
		return {};
	}
}
