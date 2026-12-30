export interface Point {
	x: number;
	y: number;
}

const EPS = 1e-6;

function cross(o: Point, a: Point, b: Point): number {
	return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function onSegment(p: Point, a: Point, b: Point): boolean {
	return (
		p.x >= Math.min(a.x, b.x) - EPS &&
		p.x <= Math.max(a.x, b.x) + EPS &&
		p.y >= Math.min(a.y, b.y) - EPS &&
		p.y <= Math.max(a.y, b.y) + EPS
	);
}

/** 2 本の線分 `ab` と `cd` が交差または重なるかどうか。端点を共有しない辺どうしで使う。 */
export function segmentsIntersect(a: Point, b: Point, c: Point, d: Point): boolean {
	const d1 = cross(a, b, c);
	const d2 = cross(a, b, d);
	const d3 = cross(c, d, a);
	const d4 = cross(c, d, b);

	if (
		((d1 > EPS && d2 < -EPS) || (d1 < -EPS && d2 > EPS)) &&
		((d3 > EPS && d4 < -EPS) || (d3 < -EPS && d4 > EPS))
	) {
		return true;
	}
	if (Math.abs(d1) <= EPS && onSegment(c, a, b)) return true;
	if (Math.abs(d2) <= EPS && onSegment(d, a, b)) return true;
	if (Math.abs(d3) <= EPS && onSegment(a, c, d)) return true;
	if (Math.abs(d4) <= EPS && onSegment(b, c, d)) return true;
	return false;
}

/** 端点を共有しない辺の組のうち、交差しているものの数。 */
export function countCrossings(
	points: readonly Point[],
	edges: readonly [number, number][],
): number {
	let crossings = 0;
	for (let i = 0; i < edges.length; i++) {
		const e1 = edges[i];
		if (!e1) continue;
		const [a, b] = e1;
		const pa = points[a];
		const pb = points[b];
		if (!pa || !pb) continue;
		for (let j = i + 1; j < edges.length; j++) {
			const e2 = edges[j];
			if (!e2) continue;
			const [c, d] = e2;
			if (a === c || a === d || b === c || b === d) continue;
			const pc = points[c];
			const pd = points[d];
			if (!pc || !pd) continue;
			if (segmentsIntersect(pa, pb, pc, pd)) crossings++;
		}
	}
	return crossings;
}

/** 点 `p` から線分 `ab` までの距離。 */
export function pointToSegmentDistance(p: Point, a: Point, b: Point): number {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const lenSq = dx * dx + dy * dy;
	if (lenSq <= EPS) return Math.hypot(p.x - a.x, p.y - a.y);
	const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
	return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/**
 * 木（サイクルなし）の初期配置を放射状のくさび領域で作る。
 * 各部分木に重ならない角度範囲を割り当てるため、最初から交差は 0 になる。
 */
export function planarTreeInitialPoints(
	count: number,
	edges: readonly [number, number][],
	spreadX: number,
	spreadY: number,
): Point[] {
	const adj: number[][] = Array.from({ length: count }, () => []);
	for (const [a, b] of edges) {
		adj[a]?.push(b);
		adj[b]?.push(a);
	}

	const parent = Array.from({ length: count }, () => -1);
	const children: number[][] = Array.from({ length: count }, () => []);
	const order: number[] = [];
	const visited = Array.from({ length: count }, () => false);

	for (let root = 0; root < count; root++) {
		if (visited[root]) continue;
		visited[root] = true;
		const queue = [root];
		while (queue.length > 0) {
			const u = queue.shift();
			if (u === undefined) break;
			order.push(u);
			for (const v of adj[u] ?? []) {
				if (visited[v]) continue;
				visited[v] = true;
				parent[v] = u;
				children[u]?.push(v);
				queue.push(v);
			}
		}
	}

	const weight = Array.from({ length: count }, () => 1);
	for (let i = order.length - 1; i >= 0; i--) {
		const u = order[i];
		if (u === undefined) continue;
		const p = parent[u];
		if (p !== undefined && p >= 0) {
			weight[p] = (weight[p] ?? 1) + (weight[u] ?? 1);
		}
	}

	const points: Point[] = Array.from({ length: count }, () => ({ x: 0, y: 0 }));
	const place = (u: number, angleStart: number, angleEnd: number, radius: number) => {
		const kids = children[u] ?? [];
		const origin = points[u];
		if (!origin || kids.length === 0) return;
		const total = kids.reduce((sum, v) => sum + (weight[v] ?? 1), 0);
		let cursor = angleStart;
		for (const v of kids) {
			const share = ((angleEnd - angleStart) * (weight[v] ?? 1)) / Math.max(total, 1);
			const mid = cursor + share / 2;
			const target = points[v];
			if (target) {
				target.x = origin.x + Math.cos(mid) * radius * spreadX;
				target.y = origin.y + Math.sin(mid) * radius * spreadY;
			}
			place(v, cursor, cursor + share, radius * 0.92);
			cursor += share;
		}
	};

	const roots = order.filter((u) => (parent[u] ?? -1) < 0);
	roots.forEach((root, idx) => {
		const p = points[root];
		if (p && roots.length > 1) {
			p.x = (idx - (roots.length - 1) / 2) * spreadX * 2.2;
		}
		place(root, 0, Math.PI * 2, 1);
	});

	return points;
}

export interface RelaxPlanarOptions {
	steps?: number;
	repulsion?: number;
	maxRepulsion?: number;
	gravityX?: number;
	gravityY?: number;
	springLength: (edgeIndex: number) => number;
	springStrength: number;
}

function createsCrossing(
	node: number,
	candidate: Point,
	points: readonly Point[],
	edges: readonly [number, number][],
): boolean {
	for (let i = 0; i < edges.length; i++) {
		const e1 = edges[i];
		if (!e1) continue;
		const [a, b] = e1;
		if (a !== node && b !== node) continue;
		const pa = a === node ? candidate : points[a];
		const pb = b === node ? candidate : points[b];
		if (!pa || !pb) continue;
		for (let j = 0; j < edges.length; j++) {
			if (i === j) continue;
			const e2 = edges[j];
			if (!e2) continue;
			const [c, d] = e2;
			if (a === c || a === d || b === c || b === d) continue;
			const pc = points[c];
			const pd = points[d];
			if (!pc || !pd) continue;
			if (segmentsIntersect(pa, pb, pc, pd)) return true;
		}
	}
	return false;
}

/**
 * 交差を増やさないように 1 ノードずつ力を適用する力学モデル。
 * 移動で交差が生まれる場合は半歩だけ進めるか、元の位置に留める。
 */
export function relaxPlanar(
	initialPoints: readonly Point[],
	edges: readonly [number, number][],
	options: RelaxPlanarOptions,
): Point[] {
	const count = initialPoints.length;
	const points = initialPoints.map((p) => ({ x: p.x, y: p.y }));
	const steps = options.steps ?? 240;
	const repulsion = options.repulsion ?? 6000;
	const maxRepulsion = options.maxRepulsion ?? 10;
	const gravityX = options.gravityX ?? 0;
	const gravityY = options.gravityY ?? 0.04;

	for (let step = 0; step < steps; step++) {
		const cooling = 1 - step / steps;
		for (let i = 0; i < count; i++) {
			const p = points[i];
			if (!p) continue;
			let fx = -p.x * gravityX;
			let fy = -p.y * gravityY;

			for (let j = 0; j < count; j++) {
				if (i === j) continue;
				const q = points[j];
				if (!q) continue;
				const dx = p.x - q.x;
				const dy = p.y - q.y;
				const distance = Math.max(Math.hypot(dx, dy), 1);
				const f = Math.min(repulsion / distance ** 2, maxRepulsion) / distance;
				fx += dx * f;
				fy += dy * f;
			}

			for (let eIdx = 0; eIdx < edges.length; eIdx++) {
				const edge = edges[eIdx];
				if (!edge) continue;
				const [a, b] = edge;
				if (a !== i && b !== i) continue;
				const other = a === i ? b : a;
				const q = points[other];
				if (!q) continue;
				const dx = p.x - q.x;
				const dy = p.y - q.y;
				const distance = Math.max(Math.hypot(dx, dy), 1);
				const ideal = options.springLength(eIdx);
				const f = ((ideal - distance) * options.springStrength) / distance;
				fx += dx * f;
				fy += dy * f;
			}

			const full: Point = { x: p.x + fx * cooling, y: p.y + fy * cooling };
			if (!createsCrossing(i, full, points, edges)) {
				p.x = full.x;
				p.y = full.y;
				continue;
			}
			const half: Point = { x: p.x + fx * cooling * 0.5, y: p.y + fy * cooling * 0.5 };
			if (!createsCrossing(i, half, points, edges)) {
				p.x = half.x;
				p.y = half.y;
			}
		}
	}

	return points;
}
