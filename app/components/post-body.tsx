import { HagakiImageConfig, type HagakiImageUrlResolver } from "@morinoparty/hagaki/react";
import {
	type AdmonitionKind,
	type HagakiAdmonitionProps,
	type HagakiDirectiveProps,
	HagakiMarkdown,
} from "@morinoparty/hagaki/react/mdx";
import { ALIGNMENTS, type Alignment } from "../lib/alignments";
import { citedIds, replaceCites } from "../lib/bibliography";
import { ARTICLE_COMPONENTS, CITE_HREF } from "./article-elements";
import { CitedIdsContext } from "./cited-ids";

const ADMONITION_LABELS: Record<AdmonitionKind, string> = {
	note: "メモ",
	tip: "ヒント",
	info: "情報",
	caution: "注意",
	danger: "警告",
};

function HagakiAdmonition({ kind, children }: HagakiAdmonitionProps) {
	return (
		<aside data-admonition={kind} className="admonition">
			<p className="admonition-label">{ADMONITION_LABELS[kind]}</p>
			{children}
		</aside>
	);
}

const aligned = (name: Alignment) =>
	function Aligned({ children }: HagakiDirectiveProps) {
		return (
			<div className="aligned" data-align={name}>
				{children}
			</div>
		);
	};

const DIRECTIVES = Object.fromEntries(ALIGNMENTS.map(({ name }) => [name, aligned(name)]));

/** `<Cite />` を文献一覧へのリンクにする。hagaki は未知の JSX を文字のまま出すため、描画の前に行う。 */
function linkCites(markdown: string, ids: string[]): string {
	return replaceCites(markdown, (id) => `[${ids.indexOf(id) + 1}](${CITE_HREF}${id})`);
}

/** リポジトリから読んだ記事の画像は CDN にまだないことがあるため、認証付き API から読む。 */
const repoImageUrl: HagakiImageUrlResolver = ({ articleId, imageId }) =>
	`/api/posts/image?uuid=${encodeURIComponent(articleId)}&id=${encodeURIComponent(imageId)}`;

export interface PostBodyProps {
	markdown: string;
	/** 記事 uuid — `<Image>` の URL 解決(articleId)に使う。 */
	articleId: string;
	cdnBaseUrl: string;
	fromRepo?: boolean;
	className?: string;
}

export function PostBody({ markdown, articleId, cdnBaseUrl, fromRepo, className }: PostBodyProps) {
	const ids = citedIds(markdown);
	return (
		<div className={className}>
			<HagakiImageConfig
				articleId={articleId}
				cdnBaseUrl={cdnBaseUrl}
				urlFor={fromRepo ? repoImageUrl : undefined}
			>
				<CitedIdsContext value={ids}>
					<HagakiMarkdown
						source={linkCites(markdown, ids)}
						admonition={HagakiAdmonition}
						components={ARTICLE_COMPONENTS}
						directives={DIRECTIVES}
					/>
				</CitedIdsContext>
			</HagakiImageConfig>
		</div>
	);
}
