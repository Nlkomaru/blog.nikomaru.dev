import type { PostDetail } from "@morinoparty/hagaki";
import { diffRemovedImagePaths, type ImagePathConfig } from "@morinoparty/hagaki/markdown";

type PostImages = Pick<PostDetail, "body" | "thumbnail">;

/**
 * 保存で不要になる画像のリポジトリ上のパス。
 * 取り込んだ記事では本文とサムネイルが同じ画像を指すことがあるため、どちらかが使う画像は残す。
 */
export function removedImagePaths(
	committed: PostImages,
	next: PostImages,
	config: ImagePathConfig,
): string[] {
	const pathOf = ({ thumbnail }: PostImages) =>
		thumbnail && `${config.repoDir}${thumbnail.imageId}.avif`;
	const removed = new Set(diffRemovedImagePaths(committed.body, next.body, config));
	const before = pathOf(committed);
	if (before && !next.body.includes(committed.thumbnail?.imageId ?? "")) removed.add(before);
	const after = pathOf(next);
	if (after) removed.delete(after);
	return [...removed];
}
