import { type ReactNode, useState } from "react";
import { createPortal } from "react-dom";

/** 中の画像を押すと画面いっぱいに拡大し、どこかを押すか Esc で戻る。 */
export function Zoomable({ alt, children }: { alt: string; children: ReactNode }) {
	const [src, setSrc] = useState<string | null>(null);
	const close = () => setSrc(null);
	return (
		<>
			<button
				type="button"
				className="zoomable"
				aria-label={`画像を拡大: ${alt}`}
				onClick={(e) => {
					// 読み込み中のぼかし画像ではなく、本物の画像を使う。
					const image = e.currentTarget.querySelector<HTMLImageElement>("img:not([aria-hidden])");
					if (image) setSrc(image.currentSrc || image.src);
				}}
			>
				{children}
			</button>
			{src &&
				createPortal(
					<dialog
						ref={(dialog) => {
							if (dialog && !dialog.open) dialog.showModal();
						}}
						className="zoomed"
						aria-label={alt || "拡大した画像"}
						onClick={(e) => e.currentTarget.close()}
						onClose={close}
					>
						<button type="button" aria-label="閉じる" className="zoomed-close">
							<svg
								aria-hidden="true"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
								className="size-5"
							>
								<path d="M18 6 6 18M6 6l12 12" />
							</svg>
						</button>
						<img src={src} alt={alt} />
					</dialog>,
					document.body,
				)}
		</>
	);
}
