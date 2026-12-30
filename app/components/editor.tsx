import "@mdxeditor/editor/style.css";
import { defaultPlugins, HagakiEditor, type MDXEditorMethods } from "@morinoparty/hagaki/editor";
import { type RefObject, useEffect, useState } from "react";
import { alignRightDescriptor, alignRightPlugin } from "./align-right";
import { blockGapPlugin } from "./block-gap";
import { citePlugin } from "./cite";
import { editorI18n } from "./editor-i18n";
import { imageDragPlugin } from "./image-drag";

export interface EditorProps {
	markdown: string;
	onChange: (markdown: string) => void;
	/** 外部から `<Image />` などを挿入するためのエディタ参照 */
	editorRef: RefObject<MDXEditorMethods | null>;
	/** カーソル位置に `<Cite />` を入れる関数の受け渡し先 */
	insertCiteRef: RefObject<((id: string) => void) | null>;
	/** カーソル位置に `:::right` を入れる関数の受け渡し先 */
	insertAlignRightRef: RefObject<(() => void) | null>;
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
	insertAlignRightRef,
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
			directiveDescriptors: [alignRightDescriptor],
		}),
		alignRightPlugin({ insertRef: insertAlignRightRef }),
		citePlugin({ insertRef: insertCiteRef }),
		imageDragPlugin(),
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
