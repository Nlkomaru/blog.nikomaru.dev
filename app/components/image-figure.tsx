import { type ReactNode, useContext } from "react";
import { CitedIdsContext } from "./cited-ids";
import { phrases } from "./phrases";

interface ImageFigureProps {
	alt: string;
	/** `<Image />` に書かれた、見た目と出典の属性。 */
	attributes: Record<string, string | undefined>;
	/** 出典の番号の描き方。記事ではリンクにする。 */
	renderCite: (id: string, number: string) => ReactNode;
	children: ReactNode;
}

/** 画像の外枠。ポラロイドか、出典がある画像には、下に説明を出す。記事とエディタで共通に使う。 */
export function ImageFigure({ alt, attributes, renderCite, children }: ImageFigureProps) {
	const ids = useContext(CitedIdsContext);
	const { size, frame, row, cite } = attributes;
	return (
		<span className="image-figure" data-size={size} data-frame={frame} data-row={row}>
			{children}
			{(cite || frame === "polaroid") && (
				<span className="image-caption phrased">
					{phrases(alt)}
					{cite && renderCite(cite, `[${ids.indexOf(cite) + 1 || "?"}]`)}
				</span>
			)}
		</span>
	);
}
