import type { EncodedImage, Thumbnail } from "@morinoparty/hagaki";
import { blurhashToBase64, type ImageComponentAttrs } from "@morinoparty/hagaki/markdown";
import {
	encodePendingImages,
	findUncommittedImageIds,
	PendingImageError,
	removePending,
	startPending,
} from "@morinoparty/hagaki/pending-images";

/**
 * 編集中の画像はアップロードしない。AVIF にエンコードした Blob をタブの
 * メモリ (`hagaki/pending-images`) に置き、プレビューは object URL で出す。
 * 保存時に本文と一緒にサーバへ送り、同じコミットに載せる。
 */

/**
 * エディタの `onInsertImage`。`startPending` は blurhash が出た時点で
 * resolve するので、エンコードを待たずに `<Image />` を挿入できる。
 */
export async function handleInsertImage(file: File): Promise<ImageComponentAttrs> {
	const entry = await startPending({ file });
	return {
		id: entry.id,
		blurhash: entry.blurhash,
		width: entry.width,
		height: entry.height,
		alt: "",
	};
}

/** サムネイル用の画像。本文に現れず失敗を後から回収できないため、エンコードの完了まで待つ。 */
export async function createThumbnail(file: File): Promise<Thumbnail> {
	const { id, blurhash, done } = await startPending({ file });
	try {
		await done;
	} catch (e) {
		removePending(id);
		throw e;
	}
	return { imageId: id, blurhash64: blurhashToBase64(blurhash) };
}

/**
 * 保存ペイロードの画像部分。本文が参照していて、まだコミットされていない
 * 画像と、新しいサムネイルのエンコード完了を待ち、base64 にして返す。
 */
export async function collectNewImages(
	body: string,
	committedBody: string,
	newThumbnailId?: string,
): Promise<EncodedImage[]> {
	try {
		const ids = findUncommittedImageIds(body, committedBody);
		return await encodePendingImages(newThumbnailId ? [...ids, newThumbnailId] : ids);
	} catch (e) {
		if (e instanceof PendingImageError) {
			throw new Error(
				e.failedIds.length > 0
					? "画像の変換に失敗しています。失敗した画像を削除するか挿入し直してから保存してください"
					: "ページを再読み込みしたため、保存前の画像が失われました。画像を挿入し直してから保存してください",
			);
		}
		throw e;
	}
}
