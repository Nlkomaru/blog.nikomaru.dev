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

interface Point {
	x: number;
	y: number;
}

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
 * 最大全域木（Kruskal 法）に強い補助エッジを少し足し、乱数を使わない力学モデルで配置する。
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

	const edges = selectEdges(selected, index);
	const points = layoutConstellation(selected.length, edges);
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

function selectEdges(
	selected: TopConstellationPost[],
	index: RelatedIndex,
): TopConstellationEdge[] {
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
		return fallback;
	}

	const candidates = [...candidateMap.values()].sort(
		(a, b) => b.weight - a.weight || a.from - b.from || a.to - b.to,
	);
	const uf = new UnionFind(count);
	const edges: TopConstellationEdge[] = [];
	const degree = Array.from({ length: count }, () => 0);
	const chosenKeys = new Set<string>();

	const addEdge = (edge: TopConstellationEdge) => {
		const key = `${edge.from}-${edge.to}`;
		if (chosenKeys.has(key)) return;
		chosenKeys.add(key);
		edges.push(edge);
		degree[edge.from] = (degree[edge.from] ?? 0) + 1;
		degree[edge.to] = (degree[edge.to] ?? 0) + 1;
	};

	for (const edge of candidates) {
		if (uf.union(edge.from, edge.to)) {
			addEdge(edge);
		}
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
		addEdge(edge);
		extraAdded++;
	}

	// `related.json` にまだ無い新着記事などを、時系列で隣の記事へ弱くつなぐ。
	for (let i = 0; i < count; i++) {
		if ((degree[i] ?? 0) > 0) continue;
		const neighbor = i > 0 ? i - 1 : i + 1;
		const from = Math.min(i, neighbor);
		const to = Math.max(i, neighbor);
		addEdge({ from, to, weight: 0.15 });
	}

	return edges;
}

function layoutConstellation(count: number, edges: TopConstellationEdge[]): Point[] {
	const points: Point[] = Array.from({ length: count }, (_, i) => ({
		x: (i / Math.max(count - 1, 1) - 0.5) * 420,
		y: Math.sin(i * 1.9) * 42,
	}));

	for (let step = 0; step < 300; step++) {
		const pull: Point[] = points.map((p) => ({
			x: -p.x * 0.008,
			y: -p.y * 0.05,
		}));

		const applyPair = (a: number, b: number, forceFn: (distance: number) => number) => {
			const p = points[a];
			const q = points[b];
			const fp = pull[a];
			const fq = pull[b];
			if (!p || !q || !fp || !fq) return;
			const dx = p.x - q.x;
			const dy = p.y - q.y;
			const distance = Math.max(Math.hypot(dx, dy), 1);
			const f = forceFn(distance) / distance;
			fp.x += dx * f;
			fp.y += dy * f;
			fq.x -= dx * f;
			fq.y -= dy * f;
		};

		for (let a = 0; a < count; a++) {
			for (let b = a + 1; b < count; b++) {
				applyPair(a, b, (d) => Math.min(12000 / d ** 2, 14));
			}
		}

		for (const edge of edges) {
			const ideal = 115 - edge.weight * 45;
			applyPair(edge.from, edge.to, (d) => (ideal - d) * 0.08);
		}

		const cooling = 1 - step / 300;
		for (let i = 0; i < count; i++) {
			const p = points[i];
			const fp = pull[i];
			if (!p || !fp) continue;
			p.x += fp.x * cooling;
			p.y += fp.y * cooling;
		}
	}

	return fitConstellation(points);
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
