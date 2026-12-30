import { NestedLexicalEditor } from "@mdxeditor/editor";
import type { DirectiveDescriptor } from "@morinoparty/hagaki/editor";
import type { ComponentProps } from "react";
import { ALIGNMENTS } from "../lib/alignments";

type DirectiveEditorProps = ComponentProps<DirectiveDescriptor["Editor"]>;
type DirectiveNode = DirectiveEditorProps["mdastNode"];

/** すべての揃え方で同じ部品を使い、切り替えても中の編集内容が残るようにする。 */
function AlignEditor({ mdastNode }: DirectiveEditorProps) {
	return (
		<div className="aligned" data-align={mdastNode.name}>
			<NestedLexicalEditor<DirectiveNode>
				block
				getContent={(node) => node.children}
				getUpdatedMdastNode={(node, children) => ({ ...node, children }) as DirectiveNode}
			/>
		</div>
	);
}

/** エディタで `:::center` や `:::right` の中身を、揃えたまま編集できるようにする。 */
export const alignDescriptors: DirectiveDescriptor[] = ALIGNMENTS.map(({ name }) => ({
	name,
	type: "containerDirective",
	attributes: [],
	hasChildren: true,
	testNode: (node) => node.type === "containerDirective" && node.name === name,
	Editor: AlignEditor,
}));
