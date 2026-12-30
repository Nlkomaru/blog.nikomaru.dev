import { describe, expect, test } from "vite-plus/test";
import { countCrossings } from "./graph-layout";
import type { RelatedIndex } from "./related-graph";
import {
	buildTopConstellation,
	MAX_TOP_NODES,
	PADDING_X,
	PADDING_Y,
	TOP_GRAPH_HEIGHT,
	TOP_GRAPH_WIDTH,
	type TopConstellationPost,
} from "./top-constellation";

function makePosts(count: number): TopConstellationPost[] {
	return Array.from({ length: count }, (_, i) => ({
		uuid: `post-${i}`,
		slug: `slug-${i}`,
		title: `Post ${i}`,
		created: `2026-12-${String(Math.max(1, 28 - i)).padStart(2, "0")}`,
	}));
}

function makeIndex(edges: Record<string, [string, number][]>): RelatedIndex {
	return Object.fromEntries(
		Object.entries(edges).map(([uuid, related]) => [
			uuid,
			{
				slug: uuid,
				title: uuid,
				imageId: null,
				related: related.map(([to, score]) => ({ uuid: to, score })),
			},
		]),
	);
}

describe("buildTopConstellation", () => {
	test("handles empty and single-post inputs", () => {
		expect(buildTopConstellation([], {})).toEqual({ nodes: [], edges: [] });

		const single = buildTopConstellation(makePosts(1), {});
		expect(single.nodes).toHaveLength(1);
		expect(single.edges).toEqual([]);
		expect(single.nodes[0]).toMatchObject({
			uuid: "post-0",
			x: Math.round(TOP_GRAPH_WIDTH / 2),
			y: Math.round(TOP_GRAPH_HEIGHT / 2),
			isLatest: true,
		});
	});

	test("marks only the first post as latest and produces deterministic output", () => {
		const posts = makePosts(5);
		const index = makeIndex({
			"post-0": [
				["post-1", 0.7],
				["post-2", 0.5],
			],
			"post-1": [["post-3", 0.6]],
			"post-2": [["post-4", 0.45]],
		});
		const first = buildTopConstellation(posts, index);
		const second = buildTopConstellation(posts, index);
		expect(first).toEqual(second);
		expect(first.nodes.map((n) => n.isLatest)).toEqual([true, false, false, false, false]);
	});

	test("builds a maximum spanning tree plus limited strong extra edges", () => {
		const posts = makePosts(5);
		const index = makeIndex({
			"post-0": [
				["post-1", 0.8],
				["post-2", 0.6],
				["post-3", 0.55],
				["post-4", 0.2],
			],
			"post-1": [
				["post-2", 0.75],
				["post-3", 0.5],
			],
			"post-2": [
				["post-3", 0.42],
				["post-4", 0.4],
			],
		});

		const { edges } = buildTopConstellation(posts, index);
		const edgeKeys = new Set(edges.map((e) => `${e.from}-${e.to}`));
		// MST picks the strongest links: (0,1)=0.8, (1,2)=0.75, (0,3)=0.55, (2,4)=0.4
		expect(edgeKeys.has("0-1")).toBe(true);
		expect(edgeKeys.has("1-2")).toBe(true);
		expect(edgeKeys.has("0-3")).toBe(true);
		expect(edgeKeys.has("2-4")).toBe(true);
		// Extra edges capped at min(floor(5/2), 4) = 2 strongest >= 0.35
		expect(edges.length).toBeLessThanOrEqual(4 + 2);
		expect(edgeKeys.has("0-4")).toBe(false);
	});

	test("connects disconnected posts chronologically and falls back when index is empty", () => {
		const posts = makePosts(4);
		const emptyResult = buildTopConstellation(posts, {});
		expect(emptyResult.edges).toEqual([
			{ from: 0, to: 1, weight: 0.3 },
			{ from: 1, to: 2, weight: 0.3 },
			{ from: 2, to: 3, weight: 0.3 },
		]);

		const partialIndex = makeIndex({
			"post-0": [["post-2", 0.7]],
		});
		const partialResult = buildTopConstellation(posts, partialIndex);
		const connected = new Set(partialResult.edges.flatMap((e) => [e.from, e.to]));
		expect(connected).toEqual(new Set([0, 1, 2, 3]));
	});

	test("caps nodes at MAX_TOP_NODES", () => {
		const posts = makePosts(25);
		const result = buildTopConstellation(posts, {});
		expect(result.nodes).toHaveLength(MAX_TOP_NODES);
	});

	test.each([2, 5, 6, 10, 18])(
		"keeps %i nodes inside bounds, separated, and crossing-free",
		(count) => {
			const posts = makePosts(count);
			const index = makeIndex(
				Object.fromEntries(
					posts.map((p, i) => [
						p.uuid,
						[
							...(i + 1 < count ? [[`post-${i + 1}`, 0.55] as [string, number]] : []),
							...(i + 3 < count ? [[`post-${i + 3}`, 0.42] as [string, number]] : []),
						],
					]),
				),
			);

			const { nodes, edges } = buildTopConstellation(posts, index);
			expect(nodes).toHaveLength(count);
			expect(
				countCrossings(
					nodes,
					edges.map((e) => [e.from, e.to]),
				),
			).toBe(0);
			for (let i = 0; i < nodes.length; i++) {
				const p = nodes[i];
				if (!p) continue;
				expect(p.x).toBeGreaterThanOrEqual(PADDING_X);
				expect(p.x).toBeLessThanOrEqual(TOP_GRAPH_WIDTH - PADDING_X);
				expect(p.y).toBeGreaterThanOrEqual(PADDING_Y);
				expect(p.y).toBeLessThanOrEqual(TOP_GRAPH_HEIGHT - PADDING_Y);
				for (let j = i + 1; j < nodes.length; j++) {
					const q = nodes[j];
					if (!q) continue;
					expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThanOrEqual(36);
				}
			}
		},
	);
});
