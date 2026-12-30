import { defaultImageUrl } from "@morinoparty/hagaki/react";
import { Link } from "@void/react";
import { useEffect, useRef, useState } from "react";
import { routeUrl } from "void/routes";
import {
	GRAPH_HEIGHT,
	GRAPH_WIDTH,
	type RelatedGraph,
	type RelatedGraphNode,
} from "../lib/related-graph";
import { phrases } from "./phrases";

const postUrl = (slug: string) => routeUrl("/posts/[slug]", { params: { slug } });

/** 直前のページの図にあった記事。ページごとに再マウントされるため、モジュールに持つ。 */
let previousUuids: ReadonlySet<string> = new Set();

interface RelatedPostsProps {
	graph: RelatedGraph;
	cdnBaseUrl: string;
}

/** 丸の中身。最初の画像、なければ題名の頭文字。 */
function NodeFace({ node, cdnBaseUrl }: { node: RelatedGraphNode; cdnBaseUrl: string }) {
	const { uuid, slug, title, imageId } = node;
	if (!imageId) return (title || slug).slice(0, 1);
	return (
		<img
			src={defaultImageUrl({ cdnBaseUrl, articleId: uuid, imageId })}
			alt=""
			loading="lazy"
			className="size-full rounded-full object-cover"
		/>
	);
}

/**
 * 近い記事どうしをつないだ図。表示中の記事から順に伸びる。
 * 本文の横に余白がある画面では右下に固定し、題名はホバーで出す。別の記事へ移っても残る丸は、
 * 新しい位置へ動く。それ以外の画面では本文の後に置き、ホバーの代わりに題名の一覧を添える。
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
	const graphRef = useRef<HTMLDivElement>(null);
	const [seen, setSeen] = useState(false);
	useEffect(() => {
		if (!graphRef.current) return;
		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry?.isIntersecting) setSeen(true);
			},
			{ threshold: 0.5 },
		);
		observer.observe(graphRef.current);
		return () => observer.disconnect();
	}, []);
	if (nodes.length < 2) return null;
	return (
		<aside aria-label="関連記事" className="related-posts">
			<h2 className="related-heading">関連記事</h2>
			<div
				ref={graphRef}
				className="related-graph"
				data-seen={seen || undefined}
				style={{ width: GRAPH_WIDTH }}
			>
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
								style={{ animationDelay: `${340 + b * 120}ms` }}
							/>
						))}
					</svg>
					{nodes.map((node, i) => {
						const { uuid, slug, title, x, y } = node;
						return (
							<Link
								key={uuid}
								href={postUrl(slug)}
								aria-label={title || slug}
								aria-current={i === 0 ? "page" : undefined}
								prefetch={["visible", "hover"]}
								className={kept.has(uuid) ? "related-node related-node-kept" : "related-node"}
								style={{
									left: x,
									top: y,
									viewTransitionName: `node-${uuid}`,
									animationDelay: `${400 + i * 120}ms`,
								}}
								onMouseEnter={() => setActive(title || slug)}
								onMouseLeave={() => setActive(null)}
								onFocus={() => setActive(title || slug)}
								onBlur={() => setActive(null)}
							>
								<NodeFace node={node} cdnBaseUrl={cdnBaseUrl} />
							</Link>
						);
					})}
				</div>
				<p aria-hidden="true" className="related-caption">
					{active ?? "関連記事"}
				</p>
			</div>
			<ul className="related-list">
				{nodes.slice(1).map((node) => (
					<li key={node.uuid}>
						<Link href={postUrl(node.slug)} className="title-link">
							<span aria-hidden="true" className="related-face">
								<NodeFace node={node} cdnBaseUrl={cdnBaseUrl} />
							</span>
							<span className="phrased">{phrases(node.title || node.slug)}</span>
						</Link>
					</li>
				))}
			</ul>
		</aside>
	);
}
