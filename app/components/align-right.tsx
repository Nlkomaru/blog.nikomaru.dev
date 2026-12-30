import { NestedLexicalEditor } from "@mdxeditor/editor";
import type { DirectiveDescriptor } from "@morinoparty/hagaki/editor";
import type { ComponentProps } from "react";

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
