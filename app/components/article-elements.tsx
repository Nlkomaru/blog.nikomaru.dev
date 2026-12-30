import { type HagakiImageProps, Image } from "@morinoparty/hagaki/react";
import {
	Children,
	type ComponentProps,
	createContext,
	createElement,
	Fragment,
	isValidElement,
	type ReactNode,
	useContext,
} from "react";
import { ImageFigure } from "./image-figure";
import { phrases } from "./phrases";
import { Zoomable } from "./zoomable";

/** 文献一覧の項目へのリンク。後ろに文献の id が付く。 */
export const CITE_HREF = "#ref-";

/** 見出しと引用の中か。中の文字は文節で改行する。 */
const PhrasedContext = createContext(false);

/** 本文の `<Cite />` から作ったリンクだけを `[1]` の見た目にする。 */
function BodyLink({ href, children, ...props }: ComponentProps<"a">) {
	const cite = href?.startsWith(CITE_HREF);
	const phrased = useContext(PhrasedContext);
	return (
		<a {...props} href={href} className={cite ? "cite" : undefined}>
			{cite ? <>[{children}]</> : withBreaks(children, phrased)}
		</a>
	);
}

const breaking = (tag: "p" | "li" | "strong" | "em" | "del") =>
	function Breaking({ children, ...props }: { children?: ReactNode }) {
		return createElement(tag, props, withBreaks(children, useContext(PhrasedContext)));
	};

const phrased = (tag: "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "blockquote") =>
	function Phrased({ children, ...props }: { children?: ReactNode }) {
		return (
			<PhrasedContext value={true}>
				{createElement(tag, { ...props, className: "phrased" }, withBreaks(children, true))}
			</PhrasedContext>
		);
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
	h1: phrased("h1"),
	h2: phrased("h2"),
	h3: phrased("h3"),
	h4: phrased("h4"),
	h5: phrased("h5"),
	h6: phrased("h6"),
	blockquote: phrased("blockquote"),
	strong,
	em,
	del,
};

const INLINE = new Set<unknown>([BodyLink, strong, em, del, "code", "input", "sup"]);

/**
 * 段落の中の改行を `<br>` にする。エディタは改行を `\n` のまま保存し、改行として見せるが、
 * Markdown の仕様では空白になるため、記事の見た目をエディタにそろえる。
 */
function withBreaks(children: ReactNode, phrased: boolean): ReactNode {
	const nodes = Children.toArray(children);
	// 改行だけの文字列は、行の区切りのほかに、ブロック要素や強制改行の前後にも整形用に入っている。
	const isInline = (node: ReactNode) =>
		typeof node === "string" || (isValidElement(node) && INLINE.has(node.type));
	return nodes.flatMap((node, i): ReactNode[] => {
		if (typeof node !== "string") return [node];
		if (node === "\n" && !(isInline(nodes[i - 1]) && isInline(nodes[i + 1]))) return [node];
		return node
			.split("\n")
			.flatMap((line, n) => [
				...(n === 0 ? [] : [<br key={`br-${i}-${n}`} />]),
				phrased ? <Fragment key={`line-${i}-${n}`}>{phrases(line)}</Fragment> : line,
			]);
	});
}
