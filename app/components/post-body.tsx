import { HagakiImageConfig, type HagakiImageUrlResolver } from "@morinoparty/hagaki/react";
import {
	type AdmonitionKind,
	type HagakiAdmonitionProps,
	type HagakiDirectiveProps,
	HagakiMarkdown,
} from "@morinoparty/hagaki/react/mdx";
import type { ComponentProps } from "react";
import { citedIds, replaceCites } from "../lib/bibliography";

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

function AlignRight({ children }: HagakiDirectiveProps) {
	return <div className="align-right">{children}</div>;
}

/** `linkCites` が作ったリンクだけを `[1]` の見た目にする。 */
function BodyLink({ href, children, ...props }: ComponentProps<"a">) {
	const cite = href?.startsWith(CITE_HREF);
	return (
		<a {...props} href={href} className={cite ? "cite" : undefined}>
			{cite ? <>[{children}]</> : children}
		</a>
	);
}

const COMPONENTS = { a: BodyLink };
const DIRECTIVES = { right: AlignRight };
const CITE_HREF = "#ref-";

/** `<Cite />` を文献一覧へのリンクにする。hagaki は未知の JSX を文字のまま出すため、描画の前に行う。 */
function linkCites(markdown: string): string {
	const ids = citedIds(markdown);
	return replaceCites(markdown, (id) => `[${ids.indexOf(id) + 1}](${CITE_HREF}${id})`);
}

/** 下書きの画像は CDN にないため、認証付き API から読む。 */
const draftImageUrl: HagakiImageUrlResolver = ({ articleId, imageId }) =>
	`/api/posts/image?uuid=${encodeURIComponent(articleId)}&id=${encodeURIComponent(imageId)}`;

export interface PostBodyProps {
	markdown: string;
	/** 記事 uuid — `<Image>` の URL 解決(articleId)に使う。 */
	articleId: string;
	cdnBaseUrl: string;
	draft?: boolean;
	className?: string;
}

export function PostBody({ markdown, articleId, cdnBaseUrl, draft, className }: PostBodyProps) {
	return (
		<div className={className}>
			<HagakiImageConfig
				articleId={articleId}
				cdnBaseUrl={cdnBaseUrl}
				urlFor={draft ? draftImageUrl : undefined}
			>
				<HagakiMarkdown
					source={linkCites(markdown)}
					admonition={HagakiAdmonition}
					components={COMPONENTS}
					directives={DIRECTIVES}
				/>
			</HagakiImageConfig>
		</div>
	);
}
