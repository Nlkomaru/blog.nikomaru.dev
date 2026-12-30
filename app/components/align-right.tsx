import {
	$createDirectiveNode,
	activeEditor$,
	insertDirective$,
	// MDXEditor と同じ版の Lexical を使う。`lexical` を直接 import すると版が違い、実行時に失敗する。
	lexical,
	NestedLexicalEditor,
	realmPlugin,
} from "@mdxeditor/editor";
import type { DirectiveDescriptor } from "@morinoparty/hagaki/editor";
import type { ComponentProps, RefObject } from "react";

type DirectiveNode = ComponentProps<DirectiveDescriptor["Editor"]>["mdastNode"];

/** エディタで `:::right` の中身を、右揃えのまま編集できるようにする。 */
export const alignRightDescriptor: DirectiveDescriptor = {
	name: "right",
	type: "containerDirective",
	attributes: [],
	hasChildren: true,
	testNode: (node) => node.type === "containerDirective" && node.name === "right",
	Editor: () => (
		<div className="align-right">
			<NestedLexicalEditor<DirectiveNode>
				block
				getContent={(node) => node.children}
				getUpdatedMdastNode={(node, children) => ({ ...node, children }) as DirectiveNode}
			/>
		</div>
	),
};

/** カーソルを含む引用。 */
function $selectedQuote(): lexical.ElementNode | null {
	let node: lexical.LexicalNode | null = lexical.$getSelection()?.getNodes()[0] ?? null;
	while (node && node.getType() !== "quote") node = node.getParent();
	return lexical.$isElementNode(node) ? node : null;
}

interface AlignRightPluginParams {
	/** カーソル位置に空の `:::right` を入れる関数の受け渡し先。 */
	insertRef: RefObject<(() => void) | null>;
}

export const alignRightPlugin = realmPlugin<AlignRightPluginParams>({
	init(realm, params) {
		if (params) {
			params.insertRef.current = () => {
				const editor = realm.getValue(activeEditor$);
				// 標準の挿入は引用を分断して外に出すため、引用の中では末尾に足す。出典を書く位置になる。
				if (editor?.read($selectedQuote)) {
					editor.update(() => {
						const node = $createDirectiveNode({
							type: "containerDirective",
							name: "right",
							children: [],
						});
						$selectedQuote()?.append(node);
						// エディタが描画されてからでないと、フォーカスを移せない。
						setTimeout(() => node.select());
					});
				} else {
					realm.pub(insertDirective$, { type: "containerDirective", name: "right" });
				}
			};
		}
	},
});
