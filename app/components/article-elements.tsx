import { type HagakiImageProps, Image } from "@morinoparty/hagaki/react";
import {
	Children,
	type ComponentProps,
	createElement,
	isValidElement,
	type ReactNode,
} from "react";
import { MOBILE_BREAK } from "../lib/mobile-break";
import { ImageFigure } from "./image-figure";
import { Zoomable } from "./zoomable";

/** 文献一覧の項目へのリンク。後ろに文献の id が付く。 */
export const CITE_HREF = "#ref-";

/** 本文の `<Cite />` から作ったリンクだけを `[1]` の見た目にする。 */
function BodyLink({ href, children, ...props }: ComponentProps<"a">) {
	const cite = href?.startsWith(CITE_HREF);
	return (
		<a {...props} href={href} className={cite ? "cite" : undefined}>
			{cite ? <>[{children}]</> : withBreaks(children)}
		</a>
	);
}

type BreakingTag = "p" | "li" | "strong" | "em" | "del" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6";

const breaking = (tag: BreakingTag) =>
	function Breaking({ children, ...props }: { children?: ReactNode }) {
		return createElement(tag, props, withBreaks(children));
	};

const strong = breaking("strong");
const em = breaking("em");
const del = breaking("del");

function ArticleImage(props: HagakiImageProps) {
	return (
		<ImageFigure
			alt={props.alt ?? ""}
			attributes={props.extra ?? {}}
			renderCite={(id, number) => (
				<a href={CITE_HREF + id} className="cite">
					{number}
				</a>
			)}
		>
			<Zoomable alt={props.alt ?? ""}>
				<Image {...props} />
			</Zoomable>
		</ImageFigure>
	);
}

/** `HagakiMarkdown` に渡す、記事本文の要素。 */
export const ARTICLE_COMPONENTS = {
	Image: ArticleImage,
	a: BodyLink,
	p: breaking("p"),
	li: breaking("li"),
	h1: breaking("h1"),
	h2: breaking("h2"),
	h3: breaking("h3"),
	h4: breaking("h4"),
	h5: breaking("h5"),
	h6: breaking("h6"),
	strong,
	em,
	del,
};

const INLINE = new Set<unknown>([BodyLink, strong, em, del, "code", "input", "sup"]);

/**
 * 段落の中の改行を `<br>` にする。エディタは改行を `\n` のまま保存し、改行として見せるが、
 * Markdown の仕様では空白になるため、記事の見た目をエディタにそろえる。
 * hagaki が文字のまま残す `<MobileBreak />` は、狭い画面だけの `<br>` にする。
 */
function withBreaks(children: ReactNode): ReactNode {
	const nodes = Children.toArray(children);
	// 改行だけの文字列は、行の区切りのほかに、ブロック要素や強制改行の前後にも整形用に入っている。
	const isInline = (node: ReactNode) =>
		typeof node === "string" || (isValidElement(node) && INLINE.has(node.type));
	return nodes.flatMap((node, i): ReactNode[] => {
		if (typeof node !== "string") return [node];
		if (node === "\n" && !(isInline(nodes[i - 1]) && isInline(nodes[i + 1]))) return [node];
		return node.split("\n").flatMap((line, n) => {
			const parts = line
				.split(MOBILE_BREAK)
				.flatMap((part, m) =>
					m === 0 ? [part] : [<br key={`mobile-${i}-${n}-${m}`} className="sm:hidden" />, part],
				);
			return n === 0 ? parts : [<br key={`br-${i}-${n}`} />, ...parts];
		});
	});
}
