import { createRootEditorSubscription$, lexical, realmPlugin } from "@mdxeditor/editor";

/** 文字のカーソルをすぐ外に置けないブロック（引用、`:::right`、画像など）。 */
const isClosedBlock = (node: lexical.LexicalNode | null) =>
	!node || lexical.$isDecoratorNode(node) || node.getType() === "quote";

/** 引用の最後の空行で Enter を押したら、その段落を引用の外へ出す。 */
function $leaveQuote(): boolean {
	const selection = lexical.$getSelection();
	if (!lexical.$isRangeSelection(selection) || !selection.isCollapsed()) return false;
	const paragraph = selection.anchor.getNode();
	const quote = paragraph.getParent();
	if (!lexical.$isParagraphNode(paragraph) || !paragraph.isEmpty()) return false;
	if (quote?.getType() !== "quote" || !paragraph.getPreviousSibling()) return false;
	// 後ろに出典の `:::right` だけがある場合も、引用の終わりとみなす。
	if (paragraph.getNextSiblings().some((node) => !lexical.$isDecoratorNode(node))) return false;
	quote.insertAfter(paragraph);
	paragraph.select();
	return true;
}

/** ブロックの隙間のうち、どちら側にも文字を書けない場所に段落を作る。 */
function $insertParagraphAt(root: HTMLElement, y: number) {
	const blocks = [...root.children];
	const index = blocks.findIndex((block) => block.getBoundingClientRect().bottom > y);
	const next = index < 0 ? undefined : blocks[index];
	if (next && next.getBoundingClientRect().top <= y) return;
	const previous = index < 0 ? blocks.at(-1) : blocks[index - 1];
	const nodeOf = (block: Element | undefined) =>
		block ? lexical.$getNearestNodeFromDOMNode(block) : null;
	const before = nodeOf(previous);
	const after = nodeOf(next);
	if (!isClosedBlock(before) || !isClosedBlock(after)) return;
	const paragraph = lexical.$createParagraphNode();
	if (before) before.insertAfter(paragraph);
	else if (after) after.insertBefore(paragraph);
	else return;
	paragraph.select();
}

/** 引用や `:::right` の前後にも、普通の段落を書けるようにする。 */
export const blockGapPlugin = realmPlugin({
	init(realm) {
		realm.pub(createRootEditorSubscription$, (editor) => {
			const onClick = (event: MouseEvent) => {
				const root = editor.getRootElement();
				if (root && event.target === root) {
					editor.update(() => $insertParagraphAt(root, event.clientY));
				}
			};
			const offEnter = editor.registerCommand(
				lexical.KEY_ENTER_COMMAND,
				(event) => {
					if (event?.shiftKey || !$leaveQuote()) return false;
					event?.preventDefault();
					return true;
				},
				lexical.COMMAND_PRIORITY_HIGH,
			);
			const offRoot = editor.registerRootListener((root, previous) => {
				previous?.removeEventListener("click", onClick);
				root?.addEventListener("click", onClick);
			});
			return () => {
				offEnter();
				offRoot();
			};
		});
	},
});
