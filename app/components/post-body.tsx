import { HagakiImageConfig } from "@morinoparty/hagaki/react";
import {
	type AdmonitionKind,
	type HagakiAdmonitionProps,
	HagakiMarkdown,
} from "@morinoparty/hagaki/react/mdx";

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

export interface PostBodyProps {
	markdown: string;
	/** 記事 uuid — `<Image>` の URL 解決(articleId)に使う。 */
	articleId: string;
	cdnBaseUrl: string;
	className?: string;
}

export function PostBody({ markdown, articleId, cdnBaseUrl, className }: PostBodyProps) {
	return (
		<div className={className}>
			<HagakiImageConfig articleId={articleId} cdnBaseUrl={cdnBaseUrl}>
				<HagakiMarkdown source={markdown} admonition={HagakiAdmonition} />
			</HagakiImageConfig>
		</div>
	);
}
