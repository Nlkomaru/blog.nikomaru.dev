import "@mdxeditor/editor/style.css";
import { HagakiEditor, type MDXEditorMethods } from "@morinoparty/hagaki/editor";
import { type ClipboardEvent, type DragEvent, type MutableRefObject, useEffect } from "react";
import { editorI18n } from "./editor-i18n";

export interface EditorProps {
	markdown: string;
	onChange: (markdown: string) => void;
	/** 外部から `<Image />` などを挿入するためのエディタ参照 */
	editorRef?: MutableRefObject<MDXEditorMethods | null>;
	/** エディタのマウント完了時に呼ばれるコールバック */
	onReady?: () => void;
	/** ペースト・ドロップで受け取った画像ファイルを `<Image />` として挿入する */
	onInsertImageFile?: (file: File) => void;
	/** `<Image />` の imageId → 表示 URL（未コミットは object URL、それ以外は CDN） */
	imagePreviewUrlFor?: (id: string) => string;
	/** 旧形式 `![alt](url)` 画像の表示 URL 解決（後方互換） */
	onImagePreview?: (src: string) => Promise<string>;
}

function collectImageFiles(files: FileList | null | undefined): File[] {
	if (!files) return [];
	return Array.from(files).filter((file) => file.type.startsWith("image/"));
}

export function Editor({ onInsertImageFile, onReady, ...props }: EditorProps) {
	useEffect(() => {
		onReady?.();
	}, [onReady]);

	function handlePasteCapture(e: ClipboardEvent<HTMLDivElement>) {
		if (!onInsertImageFile) return;
		const images = collectImageFiles(e.clipboardData?.files);
		if (images.length === 0) return;
		// 素の MDXEditor に渡すと標準の <img> 挿入が走るため、独自フローへ横取りする。
		e.preventDefault();
		e.stopPropagation();
		for (const file of images) onInsertImageFile(file);
	}

	function handleDragOver(e: DragEvent<HTMLDivElement>) {
		if (e.dataTransfer?.types.includes("Files")) {
			e.preventDefault();
		}
	}

	function handleDropCapture(e: DragEvent<HTMLDivElement>) {
		if (!onInsertImageFile) return;
		const images = collectImageFiles(e.dataTransfer?.files);
		if (images.length === 0) return;
		e.preventDefault();
		e.stopPropagation();
		for (const file of images) onInsertImageFile(file);
	}

	return (
		<div
			onPasteCapture={handlePasteCapture}
			onDragOver={handleDragOver}
			onDropCapture={handleDropCapture}
		>
			<HagakiEditor {...props} i18n={editorI18n}>
				<HagakiEditor.Content className="article min-h-96" />
			</HagakiEditor>
		</div>
	);
}
