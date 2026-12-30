import { insertDirective$, NestedLexicalEditor, realmPlugin } from "@mdxeditor/editor";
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

interface AlignRightPluginParams {
	/** カーソル位置に空の `:::right` を入れる関数の受け渡し先。 */
	insertRef: RefObject<(() => void) | null>;
}

export const alignRightPlugin = realmPlugin<AlignRightPluginParams>({
	init(realm, params) {
		if (params) {
			params.insertRef.current = () =>
				realm.pub(insertDirective$, { type: "containerDirective", name: "right" });
		}
	},
});
