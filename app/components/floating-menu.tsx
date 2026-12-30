import { type ComponentProps, type ReactNode, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

const GAP = 8;
/** 画面下に固定された操作バーの高さ。 */
const BOTTOM_BAR = 72;

interface FloatingMenuProps {
	label: string;
	/** 基準にする要素や選択範囲の位置（ビューポート座標）。 */
	getAnchor: () => DOMRect | undefined;
	/** 出す側。入らなければ反対側に出す。`over` は基準の位置にそのまま重ねる。 */
	side?: "above" | "below" | "over";
	/** `start` は左端、`center` は中央をそろえる。 */
	align?: "start" | "center";
	className?: string;
	children: ReactNode;
}

/** エディタの上に浮かべるメニュー。本文の DOM に混ざらないよう、body の直下に描く。 */
export function FloatingMenu({
	label,
	getAnchor,
	side = "above",
	align = "center",
	className = "",
	children,
}: FloatingMenuProps) {
	const ref = useRef<HTMLDivElement | null>(null);

	// 内容や画像の大きさが変わるたびに位置を合わせる。ページの座標で置くのでスクロールには追従する。
	useLayoutEffect(() => {
		const place = () => {
			const menu = ref.current;
			const anchor = getAnchor();
			if (!menu || !anchor) return;
			const { offsetWidth: width, offsetHeight: height } = menu;
			const fitsAbove = anchor.top - height - GAP > 0;
			const fitsBelow = anchor.bottom + GAP + height < window.innerHeight - BOTTOM_BAR;
			const above = fitsAbove && (side === "above" || !fitsBelow);
			const beside = above ? anchor.top - height - GAP : anchor.bottom + GAP;
			const top = side === "over" ? anchor.top : beside;
			// html の幅には、scrollbar-gutter で空けた分も含まれる。
			const limit = document.body.clientWidth - width - GAP;
			const start = align === "start" ? anchor.left : anchor.left + (anchor.width - width) / 2;
			const left = Math.max(GAP, Math.min(start, limit));
			menu.style.top = `${top + window.scrollY}px`;
			menu.style.left = `${left + window.scrollX}px`;
		};
		place();
		const observer = new ResizeObserver(place);
		observer.observe(document.body);
		window.addEventListener("resize", place);
		return () => {
			observer.disconnect();
			window.removeEventListener("resize", place);
		};
	});

	return createPortal(
		<div
			ref={ref}
			role="toolbar"
			aria-label={label}
			data-editor-menu=""
			className={`floating-menu ${className}`}
			// 本文の選択を保ったまま操作できるようにする。
			onMouseDown={(e) => {
				if (!(e.target as Element).closest("input, select")) e.preventDefault();
			}}
		>
			{children}
		</div>,
		document.body,
	);
}

interface MenuButtonProps extends ComponentProps<"button"> {
	pressed?: boolean;
}

export function MenuButton({ pressed, ...props }: MenuButtonProps) {
	return <button type="button" aria-pressed={pressed} className="menu-btn" {...props} />;
}
