import {
	$createDirectiveNode,
	activeEditor$,
	exportLexicalTreeToMdast,
	exportVisitors$,
	jsxComponentDescriptors$,
	jsxIsAvailable$,
	lexical,
	rootEditor$,
} from "@mdxeditor/editor";
import type { Realm } from "@mdxeditor/gurx";

type Editor = lexical.LexicalEditor;

const isQuote = (node: lexical.LexicalNode | null) => node?.getType() === "quote";

/** 見出しと引用のクラスは MDXEditor が公開していないため、登録済みのものを使う。 */
function $create(editor: Editor, type: "heading" | "quote", tag?: string): lexical.ElementNode {
	const Klass = editor._nodes.get(type)?.klass as unknown as new (
		tag?: string,
	) => lexical.ElementNode;
	return lexical.$applyNodeReplacement(new Klass(tag));
}

/** `> ` で作った引用は文字を直接持つので、段落で包んでそろえる。 */
function $wrapInlineChildren(quote: lexical.ElementNode) {
	let paragraph: lexical.ParagraphNode | null = null;
	for (const child of quote.getChildren()) {
		const inline = lexical.$isElementNode(child)
			? child.isInline()
			: !lexical.$isDecoratorNode(child) || child.isInline();
		if (!inline) {
			paragraph = null;
			continue;
		}
		if (!paragraph) {
			paragraph = lexical.$createParagraphNode();
			child.insertBefore(paragraph);
		}
		paragraph.append(child);
	}
}

/** 選択範囲にかかるブロック。引用の中では、その中の段落を返す。 */
function $selectedBlocks(): lexical.ElementNode[] {
	const selection = lexical.$getSelection();
	if (!lexical.$isRangeSelection(selection)) return [];
	const nodes = selection.getNodes();
	// 3 回クリックで段落を選ぶと、選択の終わりが次の段落の先頭になる。その段落は含めない。
	const end = selection.isBackward() ? selection.anchor : selection.focus;
	if (!selection.isCollapsed() && end.offset === 0) {
		const last = end.getNode();
		while (nodes.length > 1 && (nodes.at(-1)?.is(last) || nodes.at(-1)?.isParentOf(last))) {
			nodes.pop();
		}
	}
	for (const node of nodes) {
		const quote = isQuote(node) ? node : node.getParents().find(isQuote);
		if (lexical.$isElementNode(quote)) $wrapInlineChildren(quote);
	}
	const blocks = new Map<string, lexical.ElementNode>();
	for (const node of nodes) {
		const block = [node, ...node.getParents()].find((candidate) => {
			const parent = candidate.getParent();
			return !isQuote(candidate) && (lexical.$isRootNode(parent) || isQuote(parent));
		});
		if (lexical.$isElementNode(block)) blocks.set(block.getKey(), block);
	}
	return [...blocks.values()];
}

function updateActive(realm: Realm, change: (editor: Editor) => void) {
	const editor = realm.getValue(activeEditor$);
	editor?.update(() => change(editor));
}

export function toggleHeading(realm: Realm) {
	updateActive(realm, (editor) => {
		const blocks = $selectedBlocks().filter(
			(block) => ["paragraph", "heading"].includes(block.getType()) && !isQuote(block.getParent()),
		);
		const off = blocks.every((block) => block.getType() === "heading");
		for (const block of blocks) {
			block.replace(off ? lexical.$createParagraphNode() : $create(editor, "heading", "h2"), true);
		}
	});
}

export function toggleQuote(realm: Realm) {
	updateActive(realm, (editor) => {
		const blocks = $selectedBlocks();
		const quotes = new Set(blocks.map((block) => block.getParent()).filter(isQuote));
		if (quotes.size > 0) {
			for (const quote of quotes) {
				for (const child of quote?.getChildren() ?? []) quote?.insertBefore(child);
				quote?.remove();
			}
			return;
		}
		const quote = $create(editor, "quote");
		blocks[0]?.insertBefore(quote);
		quote.append(...blocks);
	});
}

/** 選んだ段落を `:::right` に入れる。 */
export function alignRight(realm: Realm) {
	updateActive(realm, (editor) => {
		const blocks = $selectedBlocks();
		if (!blocks[0]) return;
		// 選んだブロックだけを Markdown の木に変換するため、いったん仮の入れ物に集める。
		const container = $create(editor, "quote");
		blocks[0].insertBefore(container);
		container.append(...blocks);
		const { children } = exportLexicalTreeToMdast({
			root: container as lexical.RootNode,
			visitors: realm.getValue(exportVisitors$),
			jsxComponentDescriptors: realm.getValue(jsxComponentDescriptors$),
			jsxIsAvailable: realm.getValue(jsxIsAvailable$),
			addImportStatements: false,
		});
		const node = $createDirectiveNode({
			type: "containerDirective",
			name: "right",
			children: children as never,
		});
		lexical.$setSelection(null);
		container.replace(node);
		// 中のエディタが描画されてからでないと、フォーカスを移せない。
		setTimeout(() => {
			node.select();
			// 中身が空だと select() だけではフォーカスが移らない。
			editor
				.getElementByKey(node.getKey())
				?.querySelector<HTMLElement>("[contenteditable]")
				?.focus();
		});
	});
}

/** カーソルのある `:::right` を、普通の段落に戻す。 */
export function unalignRight(realm: Realm, element: Element) {
	const root = realm.getValue(rootEditor$);
	const nested = realm.getValue(activeEditor$);
	if (!root || !nested || nested === root) return;
	const { children } = nested.getEditorState().toJSON().root;
	root.update(
		() => {
			const directive = lexical.$getNearestNodeFromDOMNode(element);
			if (!directive) return;
			const nodes = children.map((child) => lexical.$parseSerializedNode(child));
			for (const node of nodes) directive.insertBefore(node);
			directive.remove();
			nodes.at(-1)?.selectEnd();
		},
		{ onUpdate: () => root.focus() },
	);
}
