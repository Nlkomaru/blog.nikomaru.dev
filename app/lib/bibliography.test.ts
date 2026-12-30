import { describe, expect, test } from "vite-plus/test";
import {
	changeCitedId,
	citedIds,
	isReferenceId,
	parseBibtex,
	replaceCites,
	summarizeReference,
} from "./bibliography";
import { toBibtex } from "./bibtex";

const VASWANI = `@inproceedings{DBLP:conf/nips/VaswaniSPUJGKP17,
  author    = {Ashish Vaswani and Shazeer, Noam and Niki Parmar and Jakob Uszkoreit},
  title     = {Attention is {All} you Need},
  booktitle = "Advances in {"}Neural{"} Systems",
  year      = 2017,
  eprint    = {1706.03762},
  archivePrefix = {arXiv}
}`;

function summarize(bibtex: string) {
	const [entry] = parseBibtex(bibtex);
	if (!entry) throw new Error("not parsed");
	return summarizeReference(entry);
}

describe("parseBibtex", () => {
	test("keeps each original entry and turns its key into a file name", () => {
		const entries = parseBibtex(`noise\n${VASWANI}\n@string{x = "y"}\n@misc{b, title={B}}`);
		expect(entries.map(({ id }) => id)).toEqual(["DBLP-conf-nips-VaswaniSPUJGKP17", "b"]);
		expect(entries[0]?.bibtex).toBe(VASWANI);
	});

	test("ignores entries that are unfinished or have no usable key", () => {
		expect(parseBibtex("@misc{a, title = {unfinished")).toEqual([]);
		expect(parseBibtex("@misc{, title = {x}} hello@example.com")).toEqual([]);
		expect(parseBibtex("@misc{../../x, title = {x}}")[0]?.id).toBe("-..-x");
	});
});

describe("summarizeReference", () => {
	test("reads authors, title, venue and an arXiv link", () => {
		expect(summarize(VASWANI)).toEqual({
			id: "DBLP-conf-nips-VaswaniSPUJGKP17",
			authors: "Ashish Vaswani, Noam Shazeer, Niki Parmar et al.",
			title: "Attention is All you Need",
			venue: 'Advances in "Neural" Systems',
			year: "2017",
			time: "",
			url: "https://arxiv.org/abs/1706.03762",
		});
	});

	test("reads the quoted time from a note that holds nothing else", () => {
		expect(summarize("@misc{a, title = {x}, note = {10:47--15:33}}").time).toBe("10:47–15:33");
		expect(summarize("@misc{a, title = {x}, note = {1:02:03}}").time).toBe("1:02:03");
		expect(summarize("@misc{a, title = {x}, note = {Published 2026-11-20 10:47}}").time).toBe("");
	});

	test("decodes LaTeX accents and keeps grouped names together", () => {
		const { authors, title } = summarize(
			String.raw`@book{k, author={G{\"o}del, Kurt and {Research and Development} and \v{C}ech, E.}, title={50\% of \{x\} -- \'etude}}`,
		);
		expect(authors).toBe("Kurt Gödel, Research and Development, E. Čech");
		expect(title).toBe("50% of {x} – étude");
	});

	test("links only to web URLs", () => {
		expect(summarize("@misc{a, url={javascript:alert(1)}}").url).toBeNull();
		expect(summarize(String.raw`@misc{a, howpublished={\url{https://a.example/b_c}}}`).url).toBe(
			"https://a.example/b_c",
		);
		expect(summarize("@misc{a, doi={10.1000/182}}").url).toBe("https://doi.org/10.1000/182");
	});

	test("reads back the entry this blog generates", () => {
		const own = summarize(toBibtex({ slug: "abc", title: "100% {a} ~", created: "2026-02-22" }));
		expect(own).toMatchObject({
			authors: "Nikomaru",
			title: "100% {a} ~",
			year: "2026",
			url: "https://blog.nikomaru.dev/posts/abc",
		});
	});
});

describe("citations in the body", () => {
	const body =
		'x<Cite id="b" /> y <Cite id="a"/><Cite id="b" /> `<Cite id="c" />`\n```\n<Cite id="d" />\n```';

	test("numbers references by first appearance, ignoring code", () => {
		expect(citedIds(body)).toEqual(["b", "a"]);
	});

	test("replaces citations outside code only", () => {
		expect(replaceCites(body, (id) => `[${id}]`)).toBe(
			'x[b] y [a][b] `<Cite id="c" />`\n```\n<Cite id="d" />\n```',
		);
	});
});

test("isReferenceId rejects anything that could leave the directory", () => {
	expect(isReferenceId("vaswani2017.v2")).toBe(true);
	for (const id of ["", ".", "..", ".hidden", "a/b", "a\\b", "あ", null]) {
		expect(isReferenceId(id)).toBe(false);
	}
});

describe("image citations", () => {
	const body =
		'<Image imageId="x" alt="a > b" cite="b" size="small" />\n\n本文<Cite id="a" /><Cite id="b" />';

	test("are numbered together with the ones in the text", () => {
		expect(citedIds(body)).toEqual(["b", "a"]);
	});

	test("follow a renamed or removed reference", () => {
		expect(changeCitedId(body, "b", "c")).toBe(
			'<Image imageId="x" alt="a > b" cite="c" size="small" />\n\n本文<Cite id="a" /><Cite id="c" />',
		);
		expect(changeCitedId(body, "b", null)).toBe(
			'<Image imageId="x" alt="a > b" size="small" />\n\n本文<Cite id="a" />',
		);
	});
});
