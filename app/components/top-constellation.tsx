import { Link } from "@void/react";
import { routeUrl } from "void/routes";
import { formatDate } from "../lib/format-date";
import {
	TOP_GRAPH_HEIGHT,
	TOP_GRAPH_WIDTH,
	type TopConstellation as TopConstellationData,
} from "../lib/top-constellation";

interface TopConstellationProps {
	constellation: TopConstellationData;
	activeUuid: string | null;
	onActiveChange: (uuid: string | null) => void;
}

/**
 * トップページ上部に置く記事のつながり図。
 * 画像は使わず、幾何学的な点と線だけで最近の記事の関係を表し、下の一覧とホバーで連動する。
 */
export function TopConstellation({
	constellation,
	activeUuid,
	onActiveChange,
}: TopConstellationProps) {
	const { nodes, edges } = constellation;
	if (nodes.length < 2) return null;

	const explicitIndex =
		activeUuid === null ? -1 : nodes.findIndex((node) => node.uuid === activeUuid);
	const hasExplicitFocus = explicitIndex >= 0;
	const focusedIndex = hasExplicitFocus ? explicitIndex : 0;
	const focusedNode = nodes[focusedIndex];
	if (!focusedNode) return null;

	const neighborIndices = new Set<number>();
	for (const edge of edges) {
		if (edge.from === focusedIndex) neighborIndices.add(edge.to);
		else if (edge.to === focusedIndex) neighborIndices.add(edge.from);
	}

	return (
		<section aria-label="記事のつながり" className="constellation-stage">
			<div className="relative" onMouseLeave={() => onActiveChange(null)}>
				<svg
					aria-hidden="true"
					viewBox={`0 0 ${TOP_GRAPH_WIDTH} ${TOP_GRAPH_HEIGHT}`}
					className="block h-auto w-full"
				>
					<defs>
						<pattern id="constellation-grid" width="24" height="24" patternUnits="userSpaceOnUse">
							<circle cx="12" cy="12" r="0.85" fill="#cbd2da" fillOpacity="0.55" />
						</pattern>
					</defs>
					<rect width="100%" height="100%" fill="url(#constellation-grid)" />
					{edges.map((edge, i) => {
						const fromNode = nodes[edge.from];
						const toNode = nodes[edge.to];
						if (!fromNode || !toNode) return null;
						const connected = edge.from === focusedIndex || edge.to === focusedIndex;
						const strokeOpacity = connected
							? hasExplicitFocus
								? 0.72
								: 0.48
							: hasExplicitFocus
								? 0.22
								: 0.42;
						return (
							<line
								key={`${edge.from}-${edge.to}`}
								x1={fromNode.x}
								y1={fromNode.y}
								x2={toNode.x}
								y2={toNode.y}
								stroke={connected ? "var(--color-accent)" : "var(--color-faint)"}
								strokeOpacity={strokeOpacity}
								strokeWidth={connected ? 1.4 : 1}
								pathLength={1}
								className="constellation-edge"
								style={{ animationDelay: `${80 + i * 45}ms` }}
							/>
						);
					})}
				</svg>
				{nodes.map((node, i) => {
					const label = node.title || node.slug;
					const ariaLabel = node.created ? `${label} (${formatDate(node.created)})` : label;
					return (
						<Link
							key={node.uuid}
							href={routeUrl("/posts/[slug]", { params: { slug: node.slug } })}
							prefetch={["visible", "hover"]}
							aria-label={ariaLabel}
							data-active={i === focusedIndex || undefined}
							data-neighbor={neighborIndices.has(i) || undefined}
							className="constellation-node"
							style={{
								left: `${(node.x / TOP_GRAPH_WIDTH) * 100}%`,
								top: `${(node.y / TOP_GRAPH_HEIGHT) * 100}%`,
								animationDelay: `${120 + i * 35}ms`,
							}}
							onMouseEnter={() => onActiveChange(node.uuid)}
							onFocus={() => onActiveChange(node.uuid)}
							onBlur={() => onActiveChange(null)}
						>
							<span aria-hidden="true" className="constellation-dot" />
						</Link>
					);
				})}
			</div>
			<div className="flex items-center justify-between gap-4 border-t border-rule bg-paper/75 px-4 py-2.5 text-xs">
				<div className="flex min-w-0 items-center gap-2">
					<span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-accent" />
					{!hasExplicitFocus && focusedNode.isLatest && (
						<span className="shrink-0 font-medium text-accent-deep">最新</span>
					)}
					<Link
						href={routeUrl("/posts/[slug]", { params: { slug: focusedNode.slug } })}
						className="truncate font-medium text-ink hover:underline hover:decoration-accent hover:underline-offset-[3px]"
					>
						{focusedNode.title || focusedNode.slug}
					</Link>
				</div>
				{focusedNode.created && (
					<time className="shrink-0 tabular-nums text-sub">{formatDate(focusedNode.created)}</time>
				)}
			</div>
		</section>
	);
}
