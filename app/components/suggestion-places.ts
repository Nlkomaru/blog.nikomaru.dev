import { useEffect, useRef, useState } from "react";
import { locateMarkdown, type Suggestion } from "../lib/proofread";

const EDITOR = ".mdxeditor-root-contenteditable";
/** 本文の Markdown ではタグやコードになり、文字として比べられないもの。 */
const SKIPPED = ".cite, .mobile-break, .image-figure, .cm-editor";

function findPlaces(root: Element, suggestions: Suggestion[]): Map<string, Range> {
	const nodes: Text[] = [];
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	while (walker.nextNode()) {
		const node = walker.currentNode as Text;
		if (!node.parentElement?.closest(SKIPPED)) nodes.push(node);
	}
	const texts = nodes.map(({ data }) => data);
	const places = new Map<string, Range>();
	for (const { before } of suggestions) {
		const found = locateMarkdown(texts, before);
		const first = found && nodes[found.start.index];
		const last = found && nodes[found.end.index];
		if (!first || !last) continue;
		const range = document.createRange();
		range.setStart(first, found.start.offset);
		range.setEnd(last, found.end.offset);
		places.set(before, range);
	}
	return places;
}

/**
 * 提案の対象を本文の中で目立たせ、一覧と本文のどちらからでも対応が分かるようにする。
 * 本文の DOM はエディタが管理しているため、要素を足さずに CSS Custom Highlight で塗る。
 */
export function useSuggestionPlaces(suggestions: Suggestion[]) {
	const [active, setActive] = useState<string | null>(null);
	const [places, setPlaces] = useState(new Map<string, Range>());
	const listRef = useRef<HTMLUListElement | null>(null);

	useEffect(() => {
		const root = document.querySelector(EDITOR);
		if (!root) return;
		let frame = 0;
		const refresh = () => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => setPlaces(findPlaces(root, suggestions)));
		};
		refresh();
		const observer = new MutationObserver(refresh);
		observer.observe(root, { childList: true, characterData: true, subtree: true });
		return () => {
			cancelAnimationFrame(frame);
			observer.disconnect();
		};
	}, [suggestions]);

	useEffect(() => {
		// 対応していないブラウザでも、場所への移動は使える。
		if (!("highlights" in CSS)) return;
		const current = active === null ? undefined : places.get(active);
		const strong = new Highlight(...(current ? [current] : []));
		strong.priority = 1;
		CSS.highlights.set("suggestion", new Highlight(...places.values()));
		CSS.highlights.set("suggestion-active", strong);
		return () => {
			CSS.highlights.delete("suggestion");
			CSS.highlights.delete("suggestion-active");
		};
	}, [places, active]);

	useEffect(() => {
		const onSelect = () => {
			const { anchorNode, anchorOffset } = document.getSelection() ?? {};
			if (!anchorNode) return;
			const hit = [...places].find(([, range]) =>
				range.isPointInRange(anchorNode, anchorOffset ?? 0),
			);
			if (hit) setActive(hit[0]);
			// 狭い画面では一覧が本文の下にあるので、書いている場所から動かさない。
			if (!hit || !window.matchMedia("(min-width: 1280px)").matches) return;
			const index = suggestions.findIndex(({ before }) => before === hit[0]);
			listRef.current?.children[index]?.scrollIntoView({ block: "nearest" });
		};
		document.addEventListener("selectionchange", onSelect);
		return () => document.removeEventListener("selectionchange", onSelect);
	}, [places, suggestions]);

	/** 本文の対象の場所まで送る。 */
	function show(before: string) {
		setActive(before);
		const rect = places.get(before)?.getBoundingClientRect();
		if (!rect) return;
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		window.scrollTo({
			top: rect.top + window.scrollY - window.innerHeight / 3,
			behavior: reduced ? "auto" : "smooth",
		});
	}

	return { active, setActive, listRef, show };
}
