import { defaultImageUrl } from "@morinoparty/hagaki/react";
import { Link } from "@void/react";
import { useEffect, useState } from "react";
import { routeUrl } from "void/routes";
import { GRAPH_HEIGHT, GRAPH_WIDTH, type RelatedGraph } from "../lib/related-graph";

const postUrl = (slug: string) => routeUrl("/posts/[slug]", { params: { slug } });

/** 直前のページの図にあった記事。ページごとに再マウントされるため、モジュールに持つ。 */
let previousUuids: ReadonlySet<string> = new Set();

interface RelatedPostsProps {
	graph: RelatedGraph;
	cdnBaseUrl: string;
}

/**
 * 関連記事。本文の横に余白がある画面では右下に近い記事どうしをつないだ図を固定し、
 * 図は表示中の記事から順に伸びる。別の記事へ移っても残る丸は、新しい位置へ動く。
 * それ以外（ホバーで題名を出せないタッチ端末を含む）では本文の後に題名の一覧を置く。
 */
export function RelatedPosts({ graph, cdnBaseUrl }: RelatedPostsProps) {
	const [active, setActive] = useState<string | null>(null);
	const { nodes, edges } = graph;
	const [kept] = useState(previousUuids);
	useEffect(() => {
		previousUuids = new Set(nodes.map(({ uuid }) => uuid));
		return () => {
			previousUuids = new Set();
		};
	}, [nodes]);
	if (nodes.length < 2) return null;
	return (
		<aside aria-label="関連記事" className="related-posts">
			<div className="related-graph" style={{ width: GRAPH_WIDTH }}>
				<div className="relative" style={{ height: GRAPH_HEIGHT }}>
					<svg aria-hidden="true" width={GRAPH_WIDTH} height={GRAPH_HEIGHT} className="absolute">
						{edges.map(([a, b]) => (
							<line
								key={`${a}-${b}`}
								x1={nodes[a]?.x}
								y1={nodes[a]?.y}
								x2={nodes[b]?.x}
								y2={nodes[b]?.y}
								stroke="currentColor"
								pathLength={1}
								className="related-edge"
								style={{ animationDelay: `${140 + b * 90}ms` }}
							/>
						))}
					</svg>
					{nodes.map(({ uuid, slug, title, imageId, x, y }, i) => (
						<Link
							key={uuid}
							href={postUrl(slug)}
							aria-label={title || slug}
							aria-current={i === 0 ? "page" : undefined}
							prefetch={["visible", "hover"]}
							className={kept.has(uuid) ? "related-node" : "related-node related-node-new"}
							style={{
								left: x,
								top: y,
								viewTransitionName: `node-${uuid}`,
								animationDelay: `${200 + i * 90}ms`,
							}}
							onMouseEnter={() => setActive(title || slug)}
							onMouseLeave={() => setActive(null)}
							onFocus={() => setActive(title || slug)}
							onBlur={() => setActive(null)}
						>
							{imageId ? (
								<img
									src={defaultImageUrl({ cdnBaseUrl, articleId: uuid, imageId })}
									alt=""
									loading="lazy"
								/>
							) : (
								(title || slug).slice(0, 1)
							)}
						</Link>
					))}
				</div>
				<p aria-hidden="true" className="related-caption">
					{active ?? "関連記事"}
				</p>
			</div>
			<div className="related-list">
				<h2 className="text-sm font-bold text-sub">関連記事</h2>
				<ul className="mt-3 space-y-3 text-sm leading-relaxed">
					{nodes.slice(1).map(({ uuid, slug, title }) => (
						<li key={uuid}>
							<Link href={postUrl(slug)} className="title-link">
								{title || slug}
							</Link>
						</li>
					))}
				</ul>
			</div>
		</aside>
	);
}
