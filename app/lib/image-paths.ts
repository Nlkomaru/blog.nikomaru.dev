import type { ImagePathConfig } from "@morinoparty/hagaki/markdown";

/** `HAGAKI_GITHUB_CONTENT_PATH` が省略された場合の既定コンテンツパス。 */
export const DEFAULT_CONTENT_PATH = "content/article";

/**
 * 記事単位の画像配置パスを返す。
 * 各記事は `<contentPath>/<uuid>/` を所有し、画像は `assets/` 配下に保存する。
 */
export function imagePathsFor(uuid: string, contentPath = DEFAULT_CONTENT_PATH): ImagePathConfig {
	const normalized = contentPath.replace(/^\/+|\/+$/g, "") || DEFAULT_CONTENT_PATH;
	// repoDir は `content/article/<uuid>/assets/` のようにリポジトリルート相対で組み立てる。
	// urlPrefix は CDN の公開ルート（`/article/<uuid>/assets/`）と一致させる。
	const publicSegment = normalized.replace(/^content\//, "");
	return {
		urlPrefix: `/${publicSegment}/${uuid}/assets/`,
		repoDir: `${normalized}/${uuid}/assets/`,
	};
}

/** エディタ内のコミット済み画像プレビュー URL（下書き・CDN 未反映でも読める認証付き API）。 */
export function editorImageUrl(id: string, postUuid: string): string {
	return `/api/posts/image?uuid=${encodeURIComponent(postUuid)}&id=${encodeURIComponent(id)}`;
}
