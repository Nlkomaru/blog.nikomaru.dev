import { useEffect, useMemo, useRef, useState } from "react";

const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"] as const;

export interface CalendarDay {
	date: string;
	day: number;
	inMonth: boolean;
}

function formatDateOnly(year: number, month: number, day: number): string {
	return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseYearMonth(date: string): { year: number; month: number } {
	const [y, m] = date.split("-").map(Number);
	return { year: y || 2026, month: m || 1 };
}

/**
 * 指定年月の日曜始まり 6 週（42 セル）のカレンダー配列を生成する。
 * 月を切り替えても行数が変わらずポップオーバーがガタつかないよう固定長にする。
 */
export function buildCalendarDays(year: number, month: number): CalendarDay[] {
	const firstDayOfWeek = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
	const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
	const prevMonthYear = month === 1 ? year - 1 : year;
	const prevMonth = month === 1 ? 12 : month - 1;
	const prevMonthDays = new Date(Date.UTC(prevMonthYear, prevMonth, 0)).getUTCDate();

	const cells: CalendarDay[] = [];
	for (let i = firstDayOfWeek - 1; i >= 0; i -= 1) {
		const day = prevMonthDays - i;
		cells.push({ date: formatDateOnly(prevMonthYear, prevMonth, day), day, inMonth: false });
	}
	for (let day = 1; day <= daysInMonth; day += 1) {
		cells.push({ date: formatDateOnly(year, month, day), day, inMonth: true });
	}
	const nextMonthYear = month === 12 ? year + 1 : year;
	const nextMonth = month === 12 ? 1 : month + 1;
	for (let day = 1; cells.length < 42; day += 1) {
		cells.push({ date: formatDateOnly(nextMonthYear, nextMonth, day), day, inMonth: false });
	}
	return cells;
}

export interface DatePickerProps {
	/** 現在表示・選択されている日付（`YYYY-MM-DD`） */
	value: string;
	/** 今日の日付（`YYYY-MM-DD`） */
	today: string;
	onChange: (date: string) => void;
}

/**
 * shadcn/ui 風のポップオーバー型日付ピッカー。
 * 常に `YYYY/MM/DD` を表示し、クリックで月カレンダーを開いてそのまま日付を切り替えられる。
 */
export function DatePicker({ value, today, onChange }: DatePickerProps) {
	const [open, setOpen] = useState(false);
	const initialYm = parseYearMonth(value);
	const [view, setView] = useState(initialYm);
	const containerRef = useRef<HTMLDivElement | null>(null);
	const triggerRef = useRef<HTMLButtonElement | null>(null);

	useEffect(() => {
		if (!open) return;
		function handlePointerDown(e: PointerEvent) {
			if (!containerRef.current?.contains(e.target as Node)) {
				setOpen(false);
			}
		}
		function handleKeyDown(e: KeyboardEvent) {
			if (e.key === "Escape") {
				setOpen(false);
				triggerRef.current?.focus();
			}
		}
		document.addEventListener("pointerdown", handlePointerDown);
		document.addEventListener("keydown", handleKeyDown);
		return () => {
			document.removeEventListener("pointerdown", handlePointerDown);
			document.removeEventListener("keydown", handleKeyDown);
		};
	}, [open]);

	const cells = useMemo(() => buildCalendarDays(view.year, view.month), [view.year, view.month]);

	function toggleOpen() {
		if (!open) setView(parseYearMonth(value));
		setOpen((current) => !current);
	}

	function stepMonth(delta: number) {
		setView(({ year, month }) => {
			const next = month + delta;
			if (next < 1) return { year: year - 1, month: 12 };
			if (next > 12) return { year: year + 1, month: 1 };
			return { year, month: next };
		});
	}

	return (
		<div ref={containerRef} className="relative inline-block">
			<button
				ref={triggerRef}
				type="button"
				aria-haspopup="dialog"
				aria-expanded={open}
				aria-label="書いた日付を変更"
				onClick={toggleOpen}
				className="-mx-2 -my-1 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-sub tabular-nums hover:bg-wash hover:text-ink"
			>
				<svg
					aria-hidden="true"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.75"
					strokeLinecap="round"
					strokeLinejoin="round"
					className="size-3.5 shrink-0"
				>
					<path d="M8 2v4" />
					<path d="M16 2v4" />
					<rect width="18" height="18" x="3" y="4" rx="2" />
					<path d="M3 10h18" />
				</svg>
				<span>{value.replaceAll("-", "/")}</span>
			</button>

			{open && (
				<div
					role="dialog"
					aria-label="日付を選択"
					className="absolute top-full left-0 z-20 mt-2 w-[17.5rem] rounded-xl border border-ink/10 bg-paper p-3 shadow-[0_10px_30px_-10px_rgb(29_37_44_/_0.18)]"
				>
					<div className="mb-2 flex items-center justify-between">
						<button
							type="button"
							aria-label="前の月"
							onClick={() => stepMonth(-1)}
							className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-sub hover:bg-wash hover:text-ink"
						>
							<svg
								aria-hidden="true"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
								strokeLinejoin="round"
								className="size-4"
							>
								<path d="m15 18-6-6 6-6" />
							</svg>
						</button>
						<span className="text-sm font-medium text-ink tabular-nums">
							{view.year}年 {view.month}月
						</span>
						<button
							type="button"
							aria-label="次の月"
							onClick={() => stepMonth(1)}
							className="inline-flex size-7 cursor-pointer items-center justify-center rounded-md text-sub hover:bg-wash hover:text-ink"
						>
							<svg
								aria-hidden="true"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								strokeWidth="2"
								strokeLinecap="round"
								strokeLinejoin="round"
								className="size-4"
							>
								<path d="m9 18 6-6-6-6" />
							</svg>
						</button>
					</div>

					<div className="mb-1 grid grid-cols-7 text-center text-xs text-sub">
						{WEEKDAYS.map((weekday) => (
							<span key={weekday} className="py-1">
								{weekday}
							</span>
						))}
					</div>

					<div className="grid grid-cols-7 gap-y-0.5">
						{cells.map((cell) => {
							const selected = cell.date === value;
							const isToday = cell.date === today;
							return (
								<button
									key={cell.date}
									type="button"
									aria-pressed={selected}
									onClick={() => {
										onChange(cell.date);
										setOpen(false);
										triggerRef.current?.focus();
									}}
									className={`inline-flex h-8 w-full cursor-pointer items-center justify-center rounded-md text-xs tabular-nums ${
										selected
											? "bg-ink font-bold text-paper hover:bg-ink"
											: isToday
												? "bg-wash font-bold text-ink"
												: cell.inMonth
													? "text-ink hover:bg-wash"
													: "text-faint hover:bg-wash hover:text-sub"
									}`}
								>
									{cell.day}
								</button>
							);
						})}
					</div>
				</div>
			)}
		</div>
	);
}
