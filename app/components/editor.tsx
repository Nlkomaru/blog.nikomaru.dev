import "@mdxeditor/editor/style.css";
import { HagakiEditor } from "@morinoparty/hagaki/editor";
import type { ImageComponentAttrs } from "@morinoparty/hagaki/markdown";
import { ImagePlus } from "lucide-react";
import { editorI18n } from "./editor-i18n";

export interface EditorProps {
	markdown: string;
	onChange: (markdown: string) => void;
	/** ファイル → startPending を行い `<Image />` の属性を返す */
	onInsertImage?: (file: File) => Promise<ImageComponentAttrs>;
	/** `<Image />` の imageId → 表示 URL（未コミットは object URL、それ以外は CDN） */
	imagePreviewUrlFor?: (id: string) => string;
	/** 旧形式 `![alt](url)` 画像の表示 URL 解決（後方互換） */
	onImagePreview?: (src: string) => Promise<string>;
}

export function Editor(props: EditorProps) {
	return (
		<HagakiEditor {...props} i18n={editorI18n}>
			<HagakiEditor.Toolbar>
				<HagakiEditor.UndoRedo />
				<HagakiEditor.Separator />
				<HagakiEditor.BlockTypeSelect />
				<HagakiEditor.BoldItalicUnderlineToggles />
				<HagakiEditor.InsertImage.ComponentButton title="画像を挿入">
					<ImagePlus className="size-4" />
				</HagakiEditor.InsertImage.ComponentButton>
				<HagakiEditor.InsertThematicBreak />
			</HagakiEditor.Toolbar>
			<HagakiEditor.Content className="article min-h-96" />
		</HagakiEditor>
	);
}
