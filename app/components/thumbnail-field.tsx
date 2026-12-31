import type { Thumbnail } from "@morinoparty/hagaki";
import { useRef, useState } from "react";
import { usePopover } from "./use-popover";

interface ThumbnailFieldProps {
	thumbnail: Thumbnail | null;
	previewUrlFor: (imageId: string) => string;
	/** 画像の変換が終わると resolve する。 */
	onPick: (file: File) => Promise<void>;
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
	const { open, setOpen, close, containerRef, triggerRef } = usePopover();
	const [converting, setConverting] = useState(false);

	async function pick(file: File) {
		setOpen(false);
		setConverting(true);
		await onPick(file);
		setConverting(false);
	}

	return (
		// 狭い画面では小窓が右にはみ出すため、親の行の左端に揃える。
		<div ref={containerRef} className="sm:relative">
			<input
				ref={inputRef}
				type="file"
				accept="image/*"
				className="hidden"
				onChange={(e) => {
					const file = e.target.files?.[0];
					if (file) void pick(file);
					e.target.value = "";
				}}
			/>
			<button
				ref={triggerRef}
				type="button"
				className="meta-btn"
				aria-haspopup={thumbnail ? "dialog" : undefined}
				aria-expanded={thumbnail ? open : undefined}
				disabled={converting}
				onClick={() => (thumbnail ? setOpen(!open) : inputRef.current?.click())}
			>
				{converting ? (
					<span className="size-5 shrink-0 rounded-[5px] bg-rule" />
				) : thumbnail ? (
					<img
						src={previewUrlFor(thumbnail.imageId)}
						alt=""
						className="size-5 shrink-0 rounded-[5px] object-cover"
					/>
				) : (
					<svg
						aria-hidden="true"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.75"
						strokeLinecap="round"
						strokeLinejoin="round"
						className="size-3.5 shrink-0"
					>
						<rect width="18" height="18" x="3" y="3" rx="2" />
						<circle cx="9" cy="9" r="2" />
						<path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
					</svg>
				)}
				{converting ? "変換中" : "サムネイル"}
			</button>

			{open && thumbnail && (
				<div
					role="dialog"
					aria-label="サムネイル"
					className="popover top-full left-0 mt-2 w-[18.75rem] p-3"
				>
					<img
						src={previewUrlFor(thumbnail.imageId)}
						alt="サムネイル"
						className="aspect-[1.91] w-full rounded-lg object-cover"
					/>
					<p className="mt-2.5 px-0.5 text-xs text-sub">共有カードと関連記事に使います</p>
					<div className="mt-2.5 flex justify-end gap-1.5">
						<button
							type="button"
							className="ghost-btn text-xs text-taken hover:text-taken"
							onClick={() => {
								onRemove();
								close();
							}}
						>
							外す
						</button>
						<button
							type="button"
							className="ghost-btn bg-wash text-xs text-ink hover:bg-rule"
							onClick={() => inputRef.current?.click()}
						>
							画像を変更
						</button>
					</div>
				</div>
			)}
		</div>
	);
}
