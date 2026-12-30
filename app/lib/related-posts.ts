import { env } from "cloudflare:workers";
import type { RelatedIndex } from "./related-graph";

/**
 * 全公開記事の関連記事を CDN から取得する。`related.json` は記事の保存ごとに走る blog-content の
 * ビルドが生成する。補助的な表示なので、取得に失敗しても記事ページは表示する。
 */
export async function getRelatedIndex(): Promise<RelatedIndex> {
	try {
		const res = await fetch(`${env.HAGAKI_CDN_BASE_URL}/related.json`, {
			signal: AbortSignal.timeout(2000),
		});
		return res.ok ? await res.json() : {};
	} catch {
		return {};
	}
}
