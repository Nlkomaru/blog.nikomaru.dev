import {
	type Point,
	planarTreeInitialPoints,
	pointToSegmentDistance,
	relaxPlanar,
	segmentsIntersect,
} from "./graph-layout";
import type { RelatedIndex } from "./related-graph";

export interface TopConstellationPost {
	uuid: string;
	slug: string;
	title: string;
	created: string | null;
}

export interface TopConstellationNode extends TopConstellationPost {
	x: number;
	y: number;
	isLatest: boolean;
}

export interface TopConstellationEdge {
	from: number;
	to: number;
	weight: number;
}

export interface TopConstellation {
	nodes: TopConstellationNode[];
	edges: TopConstellationEdge[];
}

export const TOP_GRAPH_WIDTH = 616;
export const TOP_GRAPH_HEIGHT = 196;
export const MAX_TOP_NODES = 18;
export const PADDING_X = 48;
export const PADDING_Y = 34;

const MIN_EXTRA_EDGE_SCORE = 0.35;
const MAX_NODE_DEGREE = 4;
const MAX_EXTRA_EDGES_CAP = 4;
const MIN_EDGE_NODE_CLEARANCE = 20;

class UnionFind {
	private readonly parent: number[];

	constructor(size: number) {
		this.parent = Array.from({ length: size }, (_, i) => i);
	}

	find(x: number): number {
		let root = x;
		while (true) {
			const parent = this.parent[root];
			if (parent === undefined || parent === root) break;
			root = parent;
		}
		let current = x;
		while (current !== root) {
			const next = this.parent[current];
			if (next === undefined) break;
			this.parent[current] = root;
			current = next;
		}
		return root;
	}

	union(a: number, b: number): boolean {
		const rootA = this.find(a);
		const rootB = this.find(b);
		if (rootA === rootB) return false;
		this.parent[rootB] = rootA;
		return true;
	}
}

/**
 * 公開記事と `related.json` から、トップページに表示する記事のつながり図を作る。
 * 最大全域木を交差なしで配置したあと、他の辺やノードと干渉しない強い補助エッジだけを足す。
 */
export function buildTopConstellation(
	posts: TopConstellationPost[],
	index: RelatedIndex,
): TopConstellation {
	const selected = posts.slice(0, MAX_TOP_NODES);
	if (selected.length === 0) return { nodes: [], edges: [] };
	if (selected.length === 1) {
		const only = selected[0];
		if (!only) return { nodes: [], edges: [] };
		return {
			nodes: [
				{
					...only,
					x: Math.round(TOP_GRAPH_WIDTH / 2),
					y: Math.round(TOP_GRAPH_HEIGHT / 2),
					isLatest: true,
				},
			],
			edges: [],
		};
	}

	const { backboneEdges, candidates } = selectBackboneEdges(selected, index);
	const pairs: [number, number][] = backboneEdges.map((e) => [e.from, e.to]);
	const initial = planarTreeInitialPoints(selected.length, pairs, 96, 52);
	const relaxed = relaxPlanar(initial, pairs, {
		steps: 260,
		repulsion: 12000,
		maxRepulsion: 14,
		gravityX: 0.008,
		gravityY: 0.05,
		springLength: (idx) => 115 - (backboneEdges[idx]?.weight ?? 0.3) * 45,
		springStrength: 0.08,
	});
	const points = fitConstellation(relaxed);
	const edges = addPlanarCrossEdges(points, backboneEdges, candidates, selected.length);

	const nodes: TopConstellationNode[] = [];
	for (let i = 0; i < selected.length; i++) {
		const post = selected[i];
		const point = points[i];
		if (!post || !point) continue;
		nodes.push({
			...post,
			x: point.x,
			y: point.y,
			isLatest: i === 0,
		});
	}
	return { nodes, edges };
}

function selectBackboneEdges(
	selected: TopConstellationPost[],
	index: RelatedIndex,
): { backboneEdges: TopConstellationEdge[]; candidates: TopConstellationEdge[] } {
	const count = selected.length;
	const indexByUuid = new Map<string, number>();
	for (let i = 0; i < count; i++) {
		const post = selected[i];
		if (post) indexByUuid.set(post.uuid, i);
	}

	const candidateMap = new Map<string, TopConstellationEdge>();
	for (let i = 0; i < count; i++) {
		const post = selected[i];
		if (!post) continue;
		const related = index[post.uuid]?.related ?? [];
		for (const entry of related) {
			const j = indexByUuid.get(entry.uuid);
			if (j === undefined || j === i) continue;
			const from = Math.min(i, j);
			const to = Math.max(i, j);
			const key = `${from}-${to}`;
			const existing = candidateMap.get(key);
			if (!existing || entry.score > existing.weight) {
				candidateMap.set(key, { from, to, weight: entry.score });
			}
		}
	}

	if (candidateMap.size === 0) {
		const fallback: TopConstellationEdge[] = [];
		for (let i = 0; i < count - 1; i++) {
			fallback.push({ from: i, to: i + 1, weight: 0.3 });
		}
		return { backboneEdges: fallback, candidates: [] };
	}

	const candidates = [...candidateMap.values()].sort(
		(a, b) => b.weight - a.weight || a.from - b.from || a.to - b.to,
	);
	const uf = new UnionFind(count);
	const backboneEdges: TopConstellationEdge[] = [];

	for (const edge of candidates) {
		if (uf.union(edge.from, edge.to)) {
			backboneEdges.push(edge);
		}
	}

	// `related.json` にまだ無い新着記事などを、時系列で隣の記事へ弱くつなぐ。
	for (let i = 0; i < count; i++) {
		const neighbor = i > 0 ? i - 1 : i + 1;
		if (uf.union(i, neighbor)) {
			backboneEdges.push({
				from: Math.min(i, neighbor),
				to: Math.max(i, neighbor),
				weight: 0.15,
			});
		}
	}

	return { backboneEdges, candidates };
}

function addPlanarCrossEdges(
	points: readonly Point[],
	backboneEdges: readonly TopConstellationEdge[],
	candidates: readonly TopConstellationEdge[],
	count: number,
): TopConstellationEdge[] {
	const edges = [...backboneEdges];
	const degree = Array.from({ length: count }, () => 0);
	const chosenKeys = new Set<string>();
	for (const edge of edges) {
		chosenKeys.add(`${edge.from}-${edge.to}`);
		degree[edge.from] = (degree[edge.from] ?? 0) + 1;
		degree[edge.to] = (degree[edge.to] ?? 0) + 1;
	}

	const maxExtra = Math.min(Math.floor(count / 2), MAX_EXTRA_EDGES_CAP);
	let extraAdded = 0;
	for (const edge of candidates) {
		if (extraAdded >= maxExtra) break;
		if (edge.weight < MIN_EXTRA_EDGE_SCORE) break;
		const key = `${edge.from}-${edge.to}`;
		if (chosenKeys.has(key)) continue;
		if ((degree[edge.from] ?? 0) >= MAX_NODE_DEGREE || (degree[edge.to] ?? 0) >= MAX_NODE_DEGREE) {
			continue;
		}
		const pFrom = points[edge.from];
		const pTo = points[edge.to];
		if (!pFrom || !pTo) continue;

		const intersectsExisting = edges.some((other) => {
			if (
				other.from === edge.from ||
				other.from === edge.to ||
				other.to === edge.from ||
				other.to === edge.to
			) {
				return false;
			}
			const oa = points[other.from];
			const ob = points[other.to];
			return oa && ob ? segmentsIntersect(pFrom, pTo, oa, ob) : false;
		});
		if (intersectsExisting) continue;

		const tooCloseToNode = points.some((pt, idx) => {
			if (idx === edge.from || idx === edge.to) return false;
			return pointToSegmentDistance(pt, pFrom, pTo) < MIN_EDGE_NODE_CLEARANCE;
		});
		if (tooCloseToNode) continue;

		chosenKeys.add(key);
		edges.push(edge);
		degree[edge.from] = (degree[edge.from] ?? 0) + 1;
		degree[edge.to] = (degree[edge.to] ?? 0) + 1;
		extraAdded++;
	}

	return edges;
}

function fitConstellation(points: Point[]): Point[] {
	const xs = points.map((p) => p.x);
	const ys = points.map((p) => p.y);
	const minX = Math.min(...xs);
	const maxX = Math.max(...xs);
	const minY = Math.min(...ys);
	const maxY = Math.max(...ys);

	const availX = TOP_GRAPH_WIDTH - PADDING_X * 2;
	const availY = TOP_GRAPH_HEIGHT - PADDING_Y * 2;
	const spanX = Math.max(maxX - minX, 1);
	const spanY = Math.max(maxY - minY, 1);
	const scaleX = Math.min(1.1, availX / spanX);
	const scaleY = Math.min(1.1, availY / spanY);
	const centerX = (minX + maxX) / 2;
	const centerY = (minY + maxY) / 2;

	return points.map((p) => ({
		x: Math.round(
			Math.min(
				TOP_GRAPH_WIDTH - PADDING_X,
				Math.max(PADDING_X, TOP_GRAPH_WIDTH / 2 + (p.x - centerX) * scaleX),
			),
		),
		y: Math.round(
			Math.min(
				TOP_GRAPH_HEIGHT - PADDING_Y,
				Math.max(PADDING_Y, TOP_GRAPH_HEIGHT / 2 + (p.y - centerY) * scaleY),
			),
		),
	}));
}
