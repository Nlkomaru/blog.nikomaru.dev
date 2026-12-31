import {
	activeEditor$,
	addComposerChild$,
	applyFormat$,
	currentFormat$,
	lexical,
	realmPlugin,
	rootEditor$,
} from "@mdxeditor/editor";
import { useCellValue, useRealm } from "@mdxeditor/gurx";
import { useEffect, useRef, useState } from "react";
import { ALIGNMENTS } from "../lib/alignments";
import { align, changeAlign, unalign } from "./editor-blocks";
import { FloatingMenu, MenuButton } from "./floating-menu";
import { insertMobileBreak } from "./mobile-break";

interface TextMenuParams {
	onPickImage: () => void;
	onImprove: (selection: string) => void;
}

interface Target {
	/** 文字を選択しているか、空の行にカーソルがあるか。 */
	kind: "text" | "empty";
	element: Element;
}

/** メニューを出す対象。コードブロックと表は、それぞれの操作があるので除く。 */
function findTarget(root: HTMLElement | null | undefined): Target | null {
	const selection = document.getSelection();
	const anchor = selection?.anchorNode;
	if (!root || !anchor || !root.contains(anchor)) return null;
	const element = anchor instanceof Element ? anchor : anchor.parentElement;
	const active = document.activeElement;
	if (!element || !(active instanceof HTMLElement) || !active.isContentEditable) return null;
	if (element.closest(".cm-editor, table")) return null;
	if (!selection.isCollapsed) {
		return selection.toString().trim() ? { kind: "text", element } : null;
	}
	const empty = element.tagName === "P" && element.parentElement === root && !element.textContent;
	return empty ? { kind: "empty", element } : null;
}

function TextMenu({ onPickImage, onImprove }: TextMenuParams) {
	const realm = useRealm();
	const format = useCellValue(currentFormat$);
	const [target, setTarget] = useState<Target | null>(null);
	const [open, setOpen] = useState(false);
	const selecting = useRef(false);

	useEffect(() => {
		const refresh = () => {
			// マウスで選び終わるまでは出さない。メニューの操作中は、そのまま残す。
			if (selecting.current || document.activeElement?.closest("[data-editor-menu]")) return;
			const next = findTarget(realm.getValue(rootEditor$)?.getRootElement());
			setTarget(next);
			if (next?.kind !== "empty") setOpen(false);
		};
		const onDown = (e: PointerEvent) => {
			if ((e.target as Element).closest("[data-editor-menu]")) return;
			selecting.current = true;
			setOpen(false);
		};
		const onUp = () => {
			selecting.current = false;
			// 選択の解除は pointerup の後に反映される。
			setTimeout(refresh);
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === "Escape") setTarget(null);
		};
		document.addEventListener("selectionchange", refresh);
		document.addEventListener("focusin", refresh);
		document.addEventListener("focusout", onUp);
		document.addEventListener("pointerdown", onDown);
		document.addEventListener("pointerup", onUp);
		document.addEventListener("pointercancel", onUp);
		document.addEventListener("keydown", onKey);
		return () => {
			document.removeEventListener("selectionchange", refresh);
			document.removeEventListener("focusin", refresh);
			document.removeEventListener("focusout", onUp);
			document.removeEventListener("pointerdown", onDown);
			document.removeEventListener("pointerup", onUp);
			document.removeEventListener("pointercancel", onUp);
			document.removeEventListener("keydown", onKey);
		};
	}, [realm]);

	if (!target) return null;
	const aligned = target.element.closest<HTMLElement>(".aligned");
	const alignButtons = ALIGNMENTS.map(({ name, label }) => {
		const pressed = aligned?.dataset.align === name;
		return (
			<MenuButton
				key={name}
				pressed={pressed}
				onClick={() => {
					if (!aligned) align(realm, name);
					else if (pressed) unalign(realm, aligned);
					else changeAlign(realm, aligned, name);
				}}
			>
				{label}
			</MenuButton>
		);
	});

	if (target.kind === "empty") {
		const { element } = target;
		return (
			<FloatingMenu
				key="empty"
				label="ブロックを追加"
				side={open ? "below" : "over"}
				className={open ? "" : "floating-plus"}
				align="start"
				getAnchor={() => {
					const rect = element.getBoundingClientRect();
					if (open) return rect;
					// 行の左の余白に置く。余白のない狭い画面では、行の右端に置く。
					const left = rect.left >= 40 ? rect.left - 36 : rect.right - 32;
					return new DOMRect(left, rect.top + rect.height / 2 - 17, 0, 0);
				}}
			>
				{open ? (
					<>
						<MenuButton onClick={onPickImage}>画像</MenuButton>
						{alignButtons}
					</>
				) : (
					<MenuButton aria-label="ブロックを追加" onClick={() => setOpen(true)}>
						＋
					</MenuButton>
				)}
			</FloatingMenu>
		);
	}

	return (
		<FloatingMenu
			key="text"
			label="文字の書式"
			// タッチ操作では、OS の選択メニューが上に出る。
			side={window.matchMedia("(pointer: coarse)").matches ? "below" : "above"}
			getAnchor={() => {
				const selection = document.getSelection();
				return selection?.rangeCount ? selection.getRangeAt(0).getBoundingClientRect() : undefined;
			}}
		>
			<MenuButton
				aria-label="打ち消し線"
				pressed={(format & lexical.IS_STRIKETHROUGH) !== 0}
				onClick={() => realm.pub(applyFormat$, "strikethrough")}
			>
				<s>S</s>
			</MenuButton>
			{alignButtons}
			<MenuButton
				title="選んだ文字の後ろに、スマホだけの改行を入れる（Ctrl+Shift+Enter）"
				onClick={() => insertMobileBreak(realm)}
			>
				スマホ改行
			</MenuButton>
			<MenuButton
				onClick={() => {
					const selection = realm
						.getValue(activeEditor$)
						?.read(() => lexical.$getSelection()?.getTextContent());
					if (selection?.trim()) onImprove(selection);
				}}
			>
				改善
			</MenuButton>
		</FloatingMenu>
	);
}

/**
 * 文字を選ぶと書式のメニュー、空の行ではブロックを足すボタンを出す。
 * ショートカットや Markdown の記号でできる操作（太字、見出し、引用、リンクなど）は載せない。
 */
export const textMenuPlugin = realmPlugin<TextMenuParams>({
	init(realm, params) {
		if (params) realm.pub(addComposerChild$, () => <TextMenu {...params} />);
	},
});
