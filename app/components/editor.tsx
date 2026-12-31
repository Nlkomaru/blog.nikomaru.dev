import "@mdxeditor/editor/style.css";
import { defaultPlugins, HagakiEditor, type MDXEditorMethods } from "@morinoparty/hagaki/editor";
import { type RefObject, useEffect, useState } from "react";
import { alignDescriptors } from "./align";
import { blockGapPlugin } from "./block-gap";
import { citePlugin } from "./cite";
import { editorI18n } from "./editor-i18n";
import { imageDragPlugin } from "./image-drag";
import { imageMenuPlugin } from "./image-menu";
import { mobileBreakPlugin } from "./mobile-break";
import { textMenuPlugin } from "./text-menu";

export interface EditorProps {
	markdown: string;
	onChange: (markdown: string) => void;
	/** 外部から `<Image />` などを挿入するためのエディタ参照 */
	editorRef: RefObject<MDXEditorMethods | null>;
	/** カーソル位置に `<Cite />` を入れる関数の受け渡し先 */
	insertCiteRef: RefObject<((id: string) => void) | null>;
	/** 画像ファイルの選択を開く。選んだ画像は PostEditor が挿入する。 */
	onPickImage: () => void;
	/** 選んだ文字を読みやすくする案を求める。 */
	onImprove: (selection: string) => void;
	/** エディタのマウント完了時に呼ばれるコールバック */
	onReady?: () => void;
	/** エディタ内のエラー通知 */
	onError?: (error: unknown) => void;
	/** `<Image />` の imageId → 表示 URL（未コミットは object URL、それ以外は認証付き API） */
	imagePreviewUrlFor: (id: string) => string;
	/** 旧形式 `![alt](url)` 画像の表示 URL 解決（後方互換） */
	onImagePreview: (src: string) => Promise<string>;
}

export function Editor({
	onReady,
	insertCiteRef,
	onPickImage,
	onImprove,
	imagePreviewUrlFor,
	onImagePreview,
	...props
}: EditorProps) {
	useEffect(() => {
		onReady?.();
	}, [onReady]);
	// `plugins` を渡すと hagaki の画像ペースト処理は外れる。PostEditor が代わりに受け取る。
	const [plugins] = useState(() => [
		...defaultPlugins({
			imagePreviewUrlFor,
			imagePreviewHandler: onImagePreview,
			directiveDescriptors: alignDescriptors,
		}),
		citePlugin({ insertRef: insertCiteRef }),
		mobileBreakPlugin(),
		imageMenuPlugin(),
		imageDragPlugin(),
		textMenuPlugin({ onPickImage, onImprove }),
		blockGapPlugin(),
	]);

	return (
		<HagakiEditor
			{...props}
			plugins={plugins}
			placeholder="本文を書く…"
			i18n={editorI18n}
			contentEditableClassName="article min-h-96"
		/>
	);
}
