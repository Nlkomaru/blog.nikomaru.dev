import { describe, expect, test } from "vite-plus/test";
import { countCrossings } from "./graph-layout";
import {
	buildRelatedGraph,
	GRAPH_HEIGHT,
	GRAPH_WIDTH,
	type RelatedGraph,
	type RelatedIndex,
} from "./related-graph";

function indexOf(related: Record<string, [string, number][]>): RelatedIndex {
	return Object.fromEntries(
		Object.entries(related).map(([uuid, list]) => [
			uuid,
			{
				slug: uuid,
				title: uuid,
				imageId: null,
				related: list.map(([to, score]) => ({ uuid: to, score })),
			},
		]),
	);
}

const links = ({ nodes, edges }: RelatedGraph) =>
	edges.map(([a, b]) => `${nodes[a]?.uuid}-${nodes[b]?.uuid}`);

describe("buildRelatedGraph", () => {
	test("follows the closest posts, through the related posts of related posts", () => {
		const graph = buildRelatedGraph(
			indexOf({
				a: [
					["b", 0.9],
					["c", 0.3],
				],
				b: [
					["a", 0.9],
					["c", 0.8],
				],
				c: [
					["b", 0.8],
					["d", 0.7],
				],
				d: [["c", 0.7]],
			}),
			"a",
		);
		expect(links(graph)).toEqual(["a-b", "b-c", "c-d"]);
	});

	test("ignores related posts missing from the index and unknown posts", () => {
		expect(links(buildRelatedGraph(indexOf({ a: [["gone", 0.9]] }), "a"))).toEqual([]);
		expect(buildRelatedGraph({}, "a").nodes).toEqual([]);
	});

	test.each([
		["star", (i: number) => (i === 0 ? [1, 2, 3, 4, 5, 6] : [0])],
		["chain", (i: number) => [i + 1]],
		["fork", (i: number) => (i < 3 ? [i * 2 + 1, i * 2 + 2] : [])],
	])("keeps the nodes of a %s apart and inside the box", (_name, next) => {
		const index = indexOf(
			Object.fromEntries(
				Array.from({ length: 9 }, (_, i) => [`${i}`, next(i).map((to) => [`${to}`, 1 - to / 100])]),
			),
		);
		const { nodes, edges } = buildRelatedGraph(index, "0");
		expect(nodes).toHaveLength(6);
		expect(countCrossings(nodes, edges)).toBe(0);
		for (const [i, p] of nodes.entries()) {
			expect(p.x).toBeGreaterThanOrEqual(20);
			expect(p.x).toBeLessThanOrEqual(GRAPH_WIDTH - 20);
			expect(p.y).toBeGreaterThanOrEqual(20);
			expect(p.y).toBeLessThanOrEqual(GRAPH_HEIGHT - 20);
			for (const q of nodes.slice(i + 1)) {
				expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(34);
			}
		}
	});

	test("keeps a dense 6-node similarity tree crossing-free", () => {
		const index = indexOf({
			a: [
				["b", 0.41],
				["c", 0.4],
				["d", 0.39],
				["e", 0.36],
				["f", 0.33],
			],
			b: [
				["a", 0.41],
				["e", 0.37],
				["d", 0.36],
				["f", 0.35],
			],
			c: [
				["d", 0.44],
				["a", 0.4],
				["e", 0.34],
			],
			d: [
				["c", 0.44],
				["a", 0.39],
				["b", 0.36],
			],
			e: [
				["b", 0.37],
				["a", 0.36],
				["f", 0.32],
			],
			f: [
				["b", 0.35],
				["a", 0.33],
				["e", 0.32],
			],
		});
		const { nodes, edges } = buildRelatedGraph(index, "a");
		expect(nodes).toHaveLength(6);
		expect(countCrossings(nodes, edges)).toBe(0);
	});
});
