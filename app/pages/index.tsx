import { Link } from "@void/react";
import { useMemo, useState } from "react";
import { routeUrl } from "void/routes";
import { TopConstellation } from "~/components/top-constellation";
import { extractPostYear, formatMonthDay } from "../lib/format-date";
import type { Props } from "./index.server";

export default function PostsPage({ drafts, posts, constellation }: Props) {
	const [activeUuid, setActiveUuid] = useState<string | null>(null);

	const relatedToActive = useMemo(() => {
		const result = new Set<string>();
		if (!activeUuid) return result;
		const activeIndex = constellation.nodes.findIndex((node) => node.uuid === activeUuid);
		if (activeIndex < 0) return result;
		for (const edge of constellation.edges) {
			const neighborIndex =
				edge.from === activeIndex ? edge.to : edge.to === activeIndex ? edge.from : -1;
			if (neighborIndex < 0) continue;
			const neighbor = constellation.nodes[neighborIndex];
			if (neighbor) result.add(neighbor.uuid);
		}
		return result;
	}, [activeUuid, constellation]);

	const yearGroups = useMemo(() => {
		const groups: { year: string; items: Props["posts"] }[] = [];
		for (const post of posts) {
			const year = extractPostYear(post.created) ?? "";
			const last = groups.at(-1);
			if (last && last.year === year) {
				last.items.push(post);
			} else {
				groups.push({ year, items: [post] });
			}
		}
		return groups;
	}, [posts]);

	return (
		<div>
			<div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm text-sub">
				<p>日々の出来事や考えたことの記録。</p>
				<a
					href="https://www.nikomaru.dev"
					target="_blank"
					rel="noopener noreferrer"
					className="portfolio-link"
				>
					nikomaru.dev
				</a>
			</div>

			{drafts.length === 0 && posts.length === 0 ? (
				<p className="text-sub">まだ記事がありません。</p>
			) : (
				<>
					<TopConstellation
						constellation={constellation}
						activeUuid={activeUuid}
						onActiveChange={setActiveUuid}
					/>

					{drafts.length > 0 && (
						<ul className="mb-10 flex flex-col gap-5">
							{drafts.map((draft) => (
								<li key={draft.uuid} className="post-row">
									<div className="flex items-center">
										<span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-1 text-xs leading-none font-medium text-accent-deep">
											下書き
										</span>
									</div>
									<div>
										<Link
											href={routeUrl("/posts/[slug]/edit", {
												params: { slug: draft.slug },
												query: { uuid: draft.uuid },
											})}
											className="title-link post-title text-[1.08rem] leading-snug sm:text-[1.125rem]"
										>
											{draft.title || draft.slug}
										</Link>
									</div>
								</li>
							))}
						</ul>
					)}

					<div className="space-y-10">
						{yearGroups.map((group) => (
							<section key={group.year || "undated"}>
								{group.year && (
									<div className="year-heading">
										<h2 className="font-display text-sm font-bold tabular-nums text-sub">
											{group.year}
										</h2>
										<span aria-hidden="true" className="h-px flex-1 bg-rule" />
										<span className="text-xs tabular-nums text-faint">{group.items.length}</span>
									</div>
								)}
								<ul className="flex flex-col gap-5">
									{group.items.map((post) => {
										const isHighlighted = activeUuid === post.uuid;
										const isRelated = relatedToActive.has(post.uuid);
										return (
											<li
												key={post.slug}
												className="post-row"
												data-highlighted={isHighlighted || undefined}
												data-related={isRelated || undefined}
												onMouseEnter={() => setActiveUuid(post.uuid)}
												onMouseLeave={() => setActiveUuid(null)}
												onFocus={() => setActiveUuid(post.uuid)}
												onBlur={() => setActiveUuid(null)}
											>
												<div className="flex items-center gap-2.5">
													<span aria-hidden="true" className="post-row-dot" />
													<time className="text-sm leading-none text-sub tabular-nums">
														{post.created && formatMonthDay(post.created)}
													</time>
												</div>
												<div>
													<Link
														href={routeUrl("/posts/[slug]", { params: { slug: post.slug } })}
														prefetch={["visible", "hover"]}
														className="title-link post-title text-[1.08rem] leading-snug sm:text-[1.125rem]"
													>
														<span
															className="moving-title block"
															style={{ viewTransitionName: `title-${post.uuid}` }}
														>
															{post.title || post.slug}
														</span>
													</Link>
												</div>
											</li>
										);
									})}
								</ul>
							</section>
						))}
					</div>
				</>
			)}
		</div>
	);
}
