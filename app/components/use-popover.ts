import { useEffect, useRef, useState } from "react";

/** ボタンの下に開く小窓の開閉。外側を押すか Escape で閉じ、`close` はボタンへフォーカスを戻す。 */
export function usePopover() {
	const [open, setOpen] = useState(false);
	const containerRef = useRef<HTMLDivElement | null>(null);
	const triggerRef = useRef<HTMLButtonElement | null>(null);

	function close() {
		setOpen(false);
		triggerRef.current?.focus();
	}

	useEffect(() => {
		if (!open) return;
		function handlePointerDown(e: PointerEvent) {
			if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
		}
		function handleKeyDown(e: KeyboardEvent) {
			if (e.key !== "Escape") return;
			setOpen(false);
			triggerRef.current?.focus();
		}
		document.addEventListener("pointerdown", handlePointerDown);
		document.addEventListener("keydown", handleKeyDown);
		return () => {
			document.removeEventListener("pointerdown", handlePointerDown);
			document.removeEventListener("keydown", handleKeyDown);
		};
	}, [open]);

	return { open, setOpen, close, containerRef, triggerRef };
}
