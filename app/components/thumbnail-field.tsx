import type { Thumbnail } from "@morinoparty/hagaki";
import { useRef } from "react";

interface ThumbnailFieldProps {
	thumbnail: Thumbnail | null;
	previewUrlFor: (imageId: string) => string;
	onPick: (file: File) => void;
	onRemove: () => void;
}

/** 記事のサムネイル。未設定なら、関連記事の図や共有時のカードには本文の最初の画像が使われる。 */
export function ThumbnailField({
	thumbnail,
	previewUrlFor,
	onPick,
	onRemove,
}: ThumbnailFieldProps) {
	const inputRef = useRef<HTMLInputElement | null>(null);
	return (
		<div className="mt-3 flex flex-wrap items-center gap-2">
			{thumbnail && (
				<img
					src={previewUrlFor(thumbnail.imageId)}
					alt="サムネイル"
					className="h-20 rounded-lg object-contain"
				/>
			)}
			<input
				ref={inputRef}
				type="file"
				accept="image/*"
				className="hidden"
				onChange={(e) => {
					const file = e.target.files?.[0];
					if (file) onPick(file);
					e.target.value = "";
				}}
			/>
			<button type="button" className="ghost-btn" onClick={() => inputRef.current?.click()}>
				{thumbnail ? "サムネイルを変更" : "サムネイルを追加"}
			</button>
			{thumbnail && (
				<button type="button" className="ghost-btn" onClick={onRemove}>
					外す
				</button>
			)}
		</div>
	);
}
