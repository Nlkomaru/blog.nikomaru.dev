// `lexical` を直接 import すると MDXEditor の中の Lexical と版が違い、実行時に失敗する。
import { createRootEditorSubscription$, lexical, realmPlugin } from "@mdxeditor/editor";

const IMAGE_MOVE_MIME = "application/x-hagaki-image-move";

/**
 * マウスの座標にいちばん近い、エディタ直下のブロック要素と挿入位置（前か後ろか）を返す。
 */
function findDropTarget(
	root: HTMLElement,
	y: number,
): { element: HTMLElement; before: boolean } | null {
	const blocks = Array.from(root.children).filter(
		(child): child is HTMLElement => child instanceof HTMLElement,
	);
	if (blocks.length === 0) return null;

	for (const block of blocks) {
		const rect = block.getBoundingClientRect();
		if (y < rect.top + rect.height / 2) {
			return { element: block, before: true };
		}
		if (y <= rect.bottom) {
			return { element: block, before: false };
		}
	}
	return { element: blocks[blocks.length - 1]!, before: false };
}

/** 移動先を示す 2px の横線を作る。 */
function createIndicator(): HTMLDivElement {
	const line = document.createElement("div");
	line.setAttribute("aria-hidden", "true");
	Object.assign(line.style, {
		position: "fixed",
		height: "2px",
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

		const showIndicator = (target: HTMLElement, before: boolean) => {
			if (!indicator) {
				indicator = createIndicator();
				document.body.appendChild(indicator);
			}
			const rect = target.getBoundingClientRect();
			const top = before ? rect.top - 1 : rect.bottom - 1;
			indicator.style.left = `${rect.left}px`;
			indicator.style.width = `${rect.width}px`;
			indicator.style.top = `${top}px`;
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
			const drop = findDropTarget(currentRoot, event.clientY);
			if (drop) showIndicator(drop.element, drop.before);
			else hideIndicator();
		};

		const onDrop = (event: DragEvent) => {
			const key = draggedKey ?? event.dataTransfer?.getData(IMAGE_MOVE_MIME) ?? null;
			if (!key || !currentRoot || !currentEditor) return;

			event.preventDefault();
			event.stopPropagation();

			const drop = findDropTarget(currentRoot, event.clientY);
			clearDrag();
			if (!drop) return;

			currentEditor.update(() => {
				const dragged = lexical.$getNodeByKey(key);
				const target = topLevelNode(lexical.$getNearestNodeFromDOMNode(drop.element));
				if (!dragged || !target || dragged === target) return;
				if (drop.before) target.insertBefore(dragged);
				else target.insertAfter(dragged);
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
