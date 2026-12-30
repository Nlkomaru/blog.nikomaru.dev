/** `related.json`（blog-content の scripts/related.mjs が生成）の 1 記事分。 */
export interface RelatedIndexEntry {
	slug: string;
	title: string;
	/** 本文の最初の画像。 */
	imageId: string | null;
	/** 類似度の高い順に最大 5 件。 */
	related: { uuid: string; score: number }[];
}

/** 記事 uuid → 関連記事。 */
export type RelatedIndex = Record<string, RelatedIndexEntry>;

export interface RelatedGraphNode {
	uuid: string;
	slug: string;
	title: string;
	imageId: string | null;
	x: number;
	y: number;
}

export interface RelatedGraph {
	/** 先頭は表示中の記事。残りはつながった順。 */
	nodes: RelatedGraphNode[];
	/** `nodes` の添字の組。 */
	edges: [number, number][];
}

/** 表示中の記事を含むノード数の上限。 */
const MAX_NODES = 6;
export const GRAPH_WIDTH = 240;
export const GRAPH_HEIGHT = 150;
/** ノードの円と、その外側の輪が収まる余白。 */
const PADDING = 22;

/**
 * 表示中の記事から始めて、つながっている記事の関連記事のうち最も類似度の高い 1 件を順に足す
 * （Prim 法）。関連記事の関連記事にも伸びるので、近い記事どうしの鎖になる。
 */
export function buildRelatedGraph(index: RelatedIndex, uuid: string): RelatedGraph {
	if (!index[uuid]) return { nodes: [], edges: [] };
	const uuids = [uuid];
	const edges: [number, number][] = [];
	while (uuids.length < MAX_NODES) {
		const next = uuids
			.flatMap((from, i) => (index[from]?.related ?? []).map((to) => ({ ...to, from: i })))
			.filter((to) => index[to.uuid] && !uuids.includes(to.uuid))
			.sort((a, b) => b.score - a.score)[0];
		if (!next) break;
		edges.push([next.from, uuids.length]);
		uuids.push(next.uuid);
	}
	const points = layout(uuids.length, edges);
	const nodes = uuids.flatMap((id, i) => {
		const entry = index[id];
		const point = points[i];
		if (!entry || !point) return [];
		const { slug, title, imageId } = entry;
		return [{ uuid: id, slug, title, imageId, ...point }];
	});
	return { nodes, edges };
}

interface Point {
	x: number;
	y: number;
}

/**
 * 力学モデルで木を配置する。乱数を使わないので、同じ記事は常に同じ形になる。
 * 全ノードが反発し、辺が引き合い、縦だけ中央へ弱く引いて横長にする。
 */
function layout(count: number, edges: [number, number][]): Point[] {
	const points = Array.from({ length: count }, (_, i) => ({
		x: Math.cos(i * 2.4) * (20 + i * 10),
		y: Math.sin(i * 2.4) * (20 + i * 10),
	}));
	for (let step = 0; step < 300; step++) {
		const pull = points.map((p) => ({ x: 0, y: -p.y * 0.04 }));
		const push = (a: number, b: number, force: (distance: number) => number) => {
			const [p, q, fp, fq] = [points[a], points[b], pull[a], pull[b]];
			if (!p || !q || !fp || !fq) return;
			const [dx, dy] = [p.x - q.x, p.y - q.y];
			const distance = Math.max(Math.hypot(dx, dy), 1);
			const f = force(distance) / distance;
			fp.x += dx * f;
			fp.y += dy * f;
			fq.x -= dx * f;
			fq.y -= dy * f;
		};
		for (let a = 0; a < count; a++) {
			for (let b = a + 1; b < count; b++) push(a, b, (d) => Math.min(6000 / d ** 2, 10));
		}
		for (const [a, b] of edges) push(a, b, (d) => (52 - d) * 0.15);
		const cooling = 1 - step / 300;
		points.forEach((p, i) => {
			p.x += (pull[i]?.x ?? 0) * cooling;
			p.y += (pull[i]?.y ?? 0) * cooling;
		});
	}
	return fit(points);
}

/** 描画領域の中央に置き、はみ出す場合だけ縮める。 */
function fit(points: Point[]): Point[] {
	const xs = points.map((p) => p.x);
	const ys = points.map((p) => p.y);
	const [left, right, top, bottom] = [
		Math.min(...xs),
		Math.max(...xs),
		Math.min(...ys),
		Math.max(...ys),
	];
	const scaleX = Math.min(1, (GRAPH_WIDTH - PADDING * 2) / Math.max(right - left, 1));
	const scaleY = Math.min(1, (GRAPH_HEIGHT - PADDING * 2) / Math.max(bottom - top, 1));
	return points.map((p) => ({
		x: Math.round(GRAPH_WIDTH / 2 + (p.x - (left + right) / 2) * scaleX),
		y: Math.round(GRAPH_HEIGHT / 2 + (p.y - (top + bottom) / 2) * scaleY),
	}));
}
