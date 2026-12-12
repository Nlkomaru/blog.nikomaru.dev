import "@mdxeditor/editor/style.css";
import { HagakiEditor, type MDXEditorMethods } from "@morinoparty/hagaki/editor";
import type { ImageComponentAttrs } from "@morinoparty/hagaki/markdown";
import { type MutableRefObject, useEffect } from "react";
import { editorI18n } from "./editor-i18n";

export interface EditorProps {
	markdown: string;
	onChange: (markdown: string) => void;
	/** 外部から `<Image />` などを挿入するためのエディタ参照 */
	editorRef?: MutableRefObject<MDXEditorMethods | null>;
	/** エディタのマウント完了時に呼ばれるコールバック */
	onReady?: () => void;
	/** ペースト・ドロップで受け取った画像ファイルを `<Image />` として挿入する */
	onInsertImage?: (file: File) => Promise<ImageComponentAttrs>;
	/** 画像挿入時などのエラー通知 */
	onError?: (error: unknown) => void;
	/** `<Image />` の imageId → 表示 URL（未コミットは object URL、それ以外は認証付き API） */
	imagePreviewUrlFor?: (id: string) => string;
	/** 旧形式 `![alt](url)` 画像の表示 URL 解決（後方互換） */
	onImagePreview?: (src: string) => Promise<string>;
}

export function Editor({ onReady, ...props }: EditorProps) {
	useEffect(() => {
		onReady?.();
	}, [onReady]);

	return (
		<HagakiEditor {...props} placeholder="本文を書く…" i18n={editorI18n}>
			<HagakiEditor.Content className="article min-h-96" />
		</HagakiEditor>
	);
}
