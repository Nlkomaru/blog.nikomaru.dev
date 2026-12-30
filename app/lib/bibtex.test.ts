import { describe, expect, test } from "vite-plus/test";
import { toBibtex } from "./bibtex";

describe("toBibtex", () => {
	test("builds a @misc entry with the date in Japan time", () => {
		expect(
			toBibtex({ slug: "ar6ozewf0n", title: "カメラを買ったよ", created: "2026-01-31T15:00:00Z" }),
		).toBe(`@misc{nikomaru2026ar6ozewf0n,
  author = {Nikomaru},
  title = {カメラを買ったよ},
  year = {2026},
  month = feb,
  url = {https://blog.nikomaru.dev/posts/ar6ozewf0n},
}`);
	});

	test("escapes LaTeX characters and leaves out an unknown date", () => {
		const entry = toBibtex({ slug: "%E3%81%82", title: "100% {a}_b \\ ~", created: null });
		expect(entry).toContain("title = {100\\% \\{a\\}\\_b \\textbackslash{} \\textasciitilde{}}");
		expect(entry).toContain("@misc{nikomaruE38182,");
		expect(entry).not.toContain("year");
	});
});
