// `lexical` を直接 import すると MDXEditor の中の Lexical と版が違い、実行時に失敗する。
import {
	createRootEditorSubscription$,
	type JsxEditorProps,
	lexical,
	realmPlugin,
} from "@mdxeditor/editor";

const IMAGE_MOVE_MIME = "application/x-hagaki-image-move";

interface DropTarget {
	element: HTMLElement;
	before: boolean;
	/** 横に並んだ画像の、左か右に入れるか。 */
	beside: boolean;
}

/**
 * マウスの座標にいちばん近い、エディタ直下のブロック要素と挿入位置（前か後ろか）を返す。
 */
function findDropTarget(root: HTMLElement, x: number, y: number): DropTarget | null {
	const blocks = Array.from(root.children).filter(
		(child): child is HTMLElement => child instanceof HTMLElement,
	);
	if (blocks.length === 0) return null;

	for (const block of blocks) {
		const rect = block.getBoundingClientRect();
		const row = blocks.filter((b) => Math.abs(b.getBoundingClientRect().top - rect.top) < 1);
		if (row.length > 1 && y >= rect.top && y <= rect.bottom) {
			const element = row.find((b) => x <= b.getBoundingClientRect().right) ?? row.at(-1)!;
			const { left, width } = element.getBoundingClientRect();
			return { element, before: x < left + width / 2, beside: true };
		}
		if (y < rect.top + rect.height / 2) {
			return { element: block, before: true, beside: false };
		}
		if (y <= rect.bottom) {
			return { element: block, before: false, beside: false };
		}
	}
	return { element: blocks[blocks.length - 1]!, before: false, beside: false };
}

/** 移動先を示す 2px の線を作る。 */
function createIndicator(): HTMLDivElement {
	const line = document.createElement("div");
	line.setAttribute("aria-hidden", "true");
	Object.assign(line.style, {
		position: "fixed",
		borderRadius: "1px",
		background: "var(--color-accent)",
		pointerEvents: "none",
		zIndex: "50",
		display: "none",
	});
	return line;
}

/** 対象ブロックまで親をたどって、エディタ直下のノードを返す。 */
function topLevelNode(node: lexical.LexicalNode | null): lexical.LexicalNode | null {
	const root = lexical.$getRoot();
	let current = node;
	while (current && current.getParent() !== root) {
		current = current.getParent();
	}
	return current;
}

type JsxNode = lexical.LexicalNode & {
	getMdastNode: () => JsxEditorProps["mdastNode"];
	setMdastNode: (node: JsxEditorProps["mdastNode"]) => void;
};

/** MDXEditor は JSX のノードの型を公開していない。 */
const isJsxNode = (node: lexical.LexicalNode): node is JsxNode => node.getType() === "jsx";

/** 「次の画像と横並び」の指定を、`from` から `to` へ移す。 */
function $moveRow(from: lexical.LexicalNode, to: lexical.LexicalNode) {
	if (!isJsxNode(from) || !isJsxNode(to)) return;
	const isRow = (a: JsxEditorProps["mdastNode"]["attributes"][number]) =>
		a.type === "mdxJsxAttribute" && a.name === "row";
	const source = from.getMdastNode();
	const row = source.attributes.find(isRow);
	if (!row) return;
	const target = to.getMdastNode();
	from.setMdastNode({ ...source, attributes: source.attributes.filter((a) => a !== row) });
	to.setMdastNode({ ...target, attributes: [...target.attributes.filter((a) => !isRow(a)), row] });
}

/**
 * エディタ内の `<Image />` ブロックをマウスでドラッグして並べ替えるプラグイン。
 */
export const imageDragPlugin = realmPlugin({
	init(realm) {
		let currentRoot: HTMLElement | null = null;
		let currentEditor: {
			read: (fn: () => void) => void;
			update: (fn: () => void) => void;
		} | null = null;
		let draggedKey: string | null = null;
		let indicator: HTMLDivElement | null = null;

		const hideIndicator = () => {
			if (indicator) indicator.style.display = "none";
		};

		const showIndicator = ({ element, before, beside }: DropTarget) => {
			if (!indicator) {
				indicator = createIndicator();
				document.body.appendChild(indicator);
			}
			const rect = element.getBoundingClientRect();
			const left = beside && !before ? rect.right : rect.left;
			const top = beside || before ? rect.top : rect.bottom;
			indicator.style.left = `${beside ? left - 1 : left}px`;
			indicator.style.top = `${beside ? top : top - 1}px`;
			indicator.style.width = beside ? "2px" : `${rect.width}px`;
			indicator.style.height = beside ? `${rect.height}px` : "2px";
			indicator.style.display = "block";
		};

		const clearDrag = () => {
			draggedKey = null;
			hideIndicator();
		};

		const onDragStart = (event: DragEvent) => {
			if (!currentEditor) return;
			const target = event.target instanceof Element ? event.target : null;
			const wrapper = target?.closest("[data-hagaki-img]");
			if (!wrapper) return;

			let key: string | null = null;
			currentEditor.read(() => {
				const node = topLevelNode(lexical.$getNearestNodeFromDOMNode(wrapper));
				key = node ? node.getKey() : null;
			});
			if (!key) return;

			draggedKey = key;
			if (event.dataTransfer) {
				event.dataTransfer.effectAllowed = "move";
				event.dataTransfer.setData(IMAGE_MOVE_MIME, key);
			}
		};

		const onDragOver = (event: DragEvent) => {
			if (!draggedKey || !currentRoot) return;
			event.preventDefault();
			if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
			const drop = findDropTarget(currentRoot, event.clientX, event.clientY);
			if (drop) showIndicator(drop);
			else hideIndicator();
		};

		const onDrop = (event: DragEvent) => {
			const key = draggedKey ?? event.dataTransfer?.getData(IMAGE_MOVE_MIME) ?? null;
			if (!key || !currentRoot || !currentEditor) return;

			event.preventDefault();
			event.stopPropagation();

			const drop = findDropTarget(currentRoot, event.clientX, event.clientY);
			clearDrag();
			if (!drop) return;

			currentEditor.update(() => {
				const dragged = lexical.$getNodeByKey(key);
				const target = topLevelNode(lexical.$getNearestNodeFromDOMNode(drop.element));
				if (!dragged || !target || dragged === target) return;
				const next = dragged.getNextSibling();
				const previous = dragged.getPreviousSibling();
				if (drop.before) target.insertBefore(dragged);
				else target.insertAfter(dragged);
				// 隣同士を入れ替えたときは、横並びの指定を新しい左の画像へ移す。
				if (target.is(next) && !drop.before) $moveRow(dragged, target);
				if (target.is(previous) && drop.before) $moveRow(target, dragged);
			});
		};

		const onDragLeave = (event: DragEvent) => {
			if (!draggedKey || !currentRoot) return;
			const next = event.relatedTarget;
			if (!(next instanceof Node) || !currentRoot.contains(next)) {
				hideIndicator();
			}
		};

		const detach = () => {
			currentRoot?.removeEventListener("dragstart", onDragStart, true);
			currentRoot?.removeEventListener("dragover", onDragOver, true);
			currentRoot?.removeEventListener("drop", onDrop, true);
			currentRoot?.removeEventListener("dragleave", onDragLeave, true);
			currentRoot?.removeEventListener("dragend", clearDrag, true);
			clearDrag();
		};

		realm.pub(createRootEditorSubscription$, (editor) => {
			currentEditor = editor;
			const offRoot = editor.registerRootListener((root) => {
				detach();
				currentRoot = root;
				if (!root) return;
				root.addEventListener("dragstart", onDragStart, true);
				root.addEventListener("dragover", onDragOver, true);
				root.addEventListener("drop", onDrop, true);
				root.addEventListener("dragleave", onDragLeave, true);
				root.addEventListener("dragend", clearDrag, true);
			});
			return () => {
				offRoot();
				detach();
				indicator?.remove();
				indicator = null;
				currentEditor = null;
			};
		});
	},
});
