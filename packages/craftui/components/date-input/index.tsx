"use client";

import * as React from "react";
import { cn } from "cn";
import {
	inputVariants,
	type InputVariants,
} from "@craftdotui/baseui/components/input";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type DateSegmentType = "day" | "month" | "year";
export type DateOrderPreset = "dmy" | "mdy" | "ymd";

export interface DateFormatConfig {
	order?: DateSegmentType[] | DateOrderPreset;
	separator?: string;
}

export interface DateInputProps
	extends Omit<
			React.HTMLAttributes<HTMLDivElement>,
			"defaultValue" | "onChange"
		>,
		InputVariants {
	/** Standardized ISO date string (`YYYY-MM-DD`) */
	value?: string;
	/** Initial ISO date string (`YYYY-MM-DD`) for uncontrolled usage */
	defaultValue?: string;
	/** Called when all segments form a valid `YYYY-MM-DD` date, or `undefined` when cleared */
	onValueChange?: (value: string | undefined) => void;
	/** BCP 47 locale tag used to determine segment order and separator */
	locale?: string;
	/** Explicit formatting overrides for segment order and separator */
	dateFormat?: DateFormatConfig;
	/** Minimum allowed ISO date (`YYYY-MM-DD`) */
	min?: string;
	/** Maximum allowed ISO date (`YYYY-MM-DD`) */
	max?: string;
	/** Custom placeholders for each segment */
	placeholders?: Partial<Record<DateSegmentType, string>>;
	/** Disables all segments */
	disabled?: boolean;
	/** Makes all segments read-only */
	readOnly?: boolean;
	/** Marks the input as required */
	required?: boolean;
	/** Optional form field name (renders a hidden input with the `YYYY-MM-DD` value) */
	name?: string;
	/** Additional class name for individual segment inputs */
	segmentClassName?: string;
	/** Additional class name for separator elements */
	separatorClassName?: string;
}

interface SegmentValues {
	day: string;
	month: string;
	year: string;
}

/* -------------------------------------------------------------------------- */
/* Constants & Helpers                                                        */
/* -------------------------------------------------------------------------- */

const DEFAULT_ORDER: DateSegmentType[] = ["day", "month", "year"];
const DEFAULT_SEPARATOR = "/";
const DEFAULT_PLACEHOLDERS: Record<DateSegmentType, string> = {
	day: "dd",
	month: "mm",
	year: "yyyy",
};

const ORDER_PRESETS: Record<DateOrderPreset, DateSegmentType[]> = {
	dmy: ["day", "month", "year"],
	mdy: ["month", "day", "year"],
	ymd: ["year", "month", "day"],
};

const SEGMENT_LABELS: Record<DateSegmentType, string> = {
	day: "Day",
	month: "Month",
	year: "Year",
};

const EMPTY_SEGMENTS: SegmentValues = { day: "", month: "", year: "" };

function resolveOrder(
	order?: DateSegmentType[] | DateOrderPreset,
): DateSegmentType[] | undefined {
	if (!order) return undefined;
	if (typeof order === "string") {
		return ORDER_PRESETS[order];
	}
	const valid = order.filter(
		(s, i): s is DateSegmentType =>
			(s === "day" || s === "month" || s === "year") &&
			order.indexOf(s) === i,
	);
	return valid.length === 3 ? valid : undefined;
}

function getLocaleDateFormat(locale?: string): {
	order: DateSegmentType[];
	separator: string;
} {
	try {
		const formatter = new Intl.DateTimeFormat(locale, {
			day: "2-digit",
			month: "2-digit",
			year: "numeric",
		});
		const parts = formatter.formatToParts(new Date(2026, 11, 25));

		const order: DateSegmentType[] = [];
		let firstPartIndex = -1;
		let secondPartIndex = -1;

		parts.forEach((part, index) => {
			if (
				part.type === "day" ||
				part.type === "month" ||
				part.type === "year"
			) {
				if (firstPartIndex === -1) firstPartIndex = index;
				else if (secondPartIndex === -1) secondPartIndex = index;
				order.push(part.type);
			}
		});

		let separator = DEFAULT_SEPARATOR;
		if (firstPartIndex !== -1 && secondPartIndex !== -1) {
			const literalPart = parts
				.slice(firstPartIndex + 1, secondPartIndex)
				.find((p) => p.type === "literal");
			const trimmed = literalPart?.value.trim();
			if (trimmed) {
				separator = trimmed;
			}
		}

		return {
			order: order.length === 3 ? order : DEFAULT_ORDER,
			separator,
		};
	} catch {
		return {
			order: DEFAULT_ORDER,
			separator: DEFAULT_SEPARATOR,
		};
	}
}

function getDaysInMonth(year: number, month: number): number {
	if (month === 2) {
		const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
		return isLeap ? 29 : 28;
	}
	if (month === 4 || month === 6 || month === 9 || month === 11) {
		return 30;
	}
	return 31;
}

function isValidCalendarDate(
	year: number,
	month: number,
	day: number,
): boolean {
	if (year < 1 || year > 9999) return false;
	if (month < 1 || month > 12) return false;
	const maxDays = getDaysInMonth(year, month);
	return day >= 1 && day <= maxDays;
}

function formatISODate(year: number, month: number, day: number): string {
	const y = String(year).padStart(4, "0");
	const m = String(month).padStart(2, "0");
	const d = String(day).padStart(2, "0");
	return `${y}-${m}-${d}`;
}

function parseISODate(iso?: string): SegmentValues | null {
	if (!iso) return null;
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
	if (!match) return null;
	const [, year, month, day] = match;
	if (!year || !month || !day) return null;
	if (!isValidCalendarDate(Number(year), Number(month), Number(day))) {
		return null;
	}
	return { day, month, year };
}

function isWithinBounds(iso: string, min?: string, max?: string): boolean {
	if (min && iso < min) return false;
	if (max && iso > max) return false;
	return true;
}

/* -------------------------------------------------------------------------- */
/* DateInput Component                                                        */
/* -------------------------------------------------------------------------- */

function DateInput({
	value: controlledValue,
	defaultValue,
	onValueChange,
	locale,
	dateFormat,
	min,
	max,
	placeholders,
	size = "md",
	variant = "default",
	disabled = false,
	readOnly = false,
	required = false,
	name,
	className,
	segmentClassName,
	separatorClassName,
	"aria-invalid": ariaInvalid,
	...props
}: DateInputProps): React.ReactElement {
	const isControlled = controlledValue !== undefined;

	const [segments, setSegments] = React.useState<SegmentValues>(
		() =>
			parseISODate(isControlled ? controlledValue : defaultValue) ??
			EMPTY_SEGMENTS,
	);

	// Keep a deterministic SSR fallback when neither `locale` nor `dateFormat` is passed,
	// then sync to the browser's locale on the client to avoid hydration mismatches.
	const [browserFormat, setBrowserFormat] = React.useState<{
		order: DateSegmentType[];
		separator: string;
	} | null>(null);

	React.useEffect(() => {
		if (!locale && (!dateFormat?.order || !dateFormat?.separator)) {
			setBrowserFormat(getLocaleDateFormat(undefined));
		}
	}, [locale, dateFormat?.order, dateFormat?.separator]);

	const localeFormat = React.useMemo(() => {
		if (locale) {
			return getLocaleDateFormat(locale);
		}
		return (
			browserFormat ?? {
				order: DEFAULT_ORDER,
				separator: DEFAULT_SEPARATOR,
			}
		);
	}, [locale, browserFormat]);

	const order = resolveOrder(dateFormat?.order) ?? localeFormat.order;
	const separator = dateFormat?.separator ?? localeFormat.separator;

	const segmentRefs = React.useRef<
		Record<DateSegmentType, HTMLInputElement | null>
	>({
		day: null,
		month: null,
		year: null,
	});

	// Sync external controlled value changes without clobbering partial user edits
	const lastEmittedRef = React.useRef<string | undefined>(
		isControlled ? controlledValue : defaultValue,
	);

	React.useEffect(() => {
		if (!isControlled) return;
		if (controlledValue === lastEmittedRef.current) return;
		lastEmittedRef.current = controlledValue;
		setSegments(parseISODate(controlledValue) ?? EMPTY_SEGMENTS);
	}, [isControlled, controlledValue]);

	const isComplete =
		segments.day.length === 2 &&
		segments.month.length === 2 &&
		segments.year.length === 4;

	const parsedCompleteISO = React.useMemo(() => {
		if (!isComplete) return undefined;
		const y = Number(segments.year);
		const m = Number(segments.month);
		const d = Number(segments.day);
		if (!isValidCalendarDate(y, m, d)) return undefined;
		return formatISODate(y, m, d);
	}, [isComplete, segments]);

	const isInvalid =
		Boolean(ariaInvalid) ||
		(isComplete &&
			(!parsedCompleteISO ||
				!isWithinBounds(parsedCompleteISO, min, max)));

	const commitSegments = React.useCallback(
		(next: SegmentValues) => {
			setSegments(next);

			const complete =
				next.day.length === 2 &&
				next.month.length === 2 &&
				next.year.length === 4;

			if (complete) {
				const y = Number(next.year);
				const m = Number(next.month);
				const d = Number(next.day);
				if (isValidCalendarDate(y, m, d)) {
					const iso = formatISODate(y, m, d);
					if (isWithinBounds(iso, min, max)) {
						if (lastEmittedRef.current !== iso) {
							lastEmittedRef.current = iso;
							onValueChange?.(iso);
						}
						return;
					}
				}
			}

			if (lastEmittedRef.current !== undefined) {
				lastEmittedRef.current = undefined;
				onValueChange?.(undefined);
			}
		},
		[min, max, onValueChange],
	);

	const focusSegment = (type: DateSegmentType) => {
		const el = segmentRefs.current[type];
		if (el) {
			el.focus();
			el.select();
		}
	};

	const focusAdjacent = (current: DateSegmentType, delta: -1 | 1) => {
		const idx = order.indexOf(current);
		const nextType = order[idx + delta];
		if (nextType) {
			focusSegment(nextType);
		}
	};

	const handleSegmentChange = (type: DateSegmentType, raw: string) => {
		if (disabled || readOnly) return;

		const digits = raw.replace(/\D/g, "");
		const maxLen = type === "year" ? 4 : 2;
		let nextVal = digits.slice(0, maxLen);
		let shouldAdvance = false;

		if (type === "month" && nextVal.length > 0) {
			const num = Number(nextVal);
			if (nextVal.length === 1 && num > 1) {
				nextVal = `0${num}`;
				shouldAdvance = true;
			} else if (nextVal.length === 2) {
				if (num === 0) nextVal = "01";
				else if (num > 12) nextVal = "12";
				shouldAdvance = true;
			}
		} else if (type === "day" && nextVal.length > 0) {
			const num = Number(nextVal);
			const monthNum = segments.month ? Number(segments.month) : 1;
			const yearNum =
				segments.year.length === 4 ? Number(segments.year) : 2024;
			const maxDays =
				monthNum >= 1 && monthNum <= 12
					? getDaysInMonth(yearNum, monthNum)
					: 31;

			if (nextVal.length === 1 && num > 3) {
				nextVal = `0${num}`;
				shouldAdvance = true;
			} else if (nextVal.length === 2) {
				if (num === 0) nextVal = "01";
				else if (num > maxDays)
					nextVal = String(maxDays).padStart(2, "0");
				shouldAdvance = true;
			}
		} else if (type === "year" && nextVal.length === 4) {
			shouldAdvance = true;
		}

		commitSegments({ ...segments, [type]: nextVal });

		if (shouldAdvance) {
			focusAdjacent(type, 1);
		}
	};

	const handleSegmentBlur = (type: DateSegmentType) => {
		const val = segments[type];
		if (type !== "year" && val.length === 1) {
			const padded = val === "0" ? "01" : `0${val}`;
			commitSegments({ ...segments, [type]: padded });
		}
	};

	const handleSegmentKeyDown = (
		type: DateSegmentType,
		e: React.KeyboardEvent<HTMLInputElement>,
	) => {
		if (disabled) return;

		if (e.key === "ArrowLeft") {
			const input = e.currentTarget;
			if (input.selectionStart === 0 && input.selectionEnd === 0) {
				e.preventDefault();
				focusAdjacent(type, -1);
			}
			return;
		}

		if (e.key === "ArrowRight") {
			const input = e.currentTarget;
			if (
				input.selectionStart === input.value.length &&
				input.selectionEnd === input.value.length
			) {
				e.preventDefault();
				focusAdjacent(type, 1);
			}
			return;
		}

		if (e.key === "Backspace" && segments[type] === "" && !readOnly) {
			e.preventDefault();
			focusAdjacent(type, -1);
			return;
		}

		if ((e.key === "ArrowUp" || e.key === "ArrowDown") && !readOnly) {
			e.preventDefault();
			const delta = e.key === "ArrowUp" ? 1 : -1;
			const now = new Date();

			if (type === "month") {
				const current = segments.month
					? Number(segments.month)
					: now.getMonth() + 1;
				const next = segments.month
					? ((current - 1 + delta + 12) % 12) + 1
					: current;
				commitSegments({
					...segments,
					month: String(next).padStart(2, "0"),
				});
			} else if (type === "day") {
				const monthNum = segments.month ? Number(segments.month) : 1;
				const yearNum =
					segments.year.length === 4 ? Number(segments.year) : 2024;
				const maxDays =
					monthNum >= 1 && monthNum <= 12
						? getDaysInMonth(yearNum, monthNum)
						: 31;
				const current = segments.day
					? Number(segments.day)
					: now.getDate();
				const next = segments.day
					? ((current - 1 + delta + maxDays) % maxDays) + 1
					: Math.min(current, maxDays);
				commitSegments({
					...segments,
					day: String(next).padStart(2, "0"),
				});
			} else {
				const current =
					segments.year.length === 4
						? Number(segments.year)
						: now.getFullYear();
				const next = segments.year
					? Math.min(9999, Math.max(1, current + delta))
					: current;
				commitSegments({
					...segments,
					year: String(next).padStart(4, "0"),
				});
			}
		}
	};

	const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
		if (disabled || readOnly) return;
		const text = e.clipboardData.getData("text").trim();
		if (!text) return;

		// Try ISO YYYY-MM-DD first
		const isoParsed = parseISODate(text);
		if (isoParsed) {
			e.preventDefault();
			commitSegments(isoParsed);
			return;
		}

		// Try matching 3 numeric groups in the active display order
		const parts = text.split(/\D+/).filter(Boolean);
		if (parts.length === 3) {
			const mapped: Partial<SegmentValues> = {};
			order.forEach((seg, i) => {
				mapped[seg] = parts[i];
			});
			const y = Number(mapped.year);
			const m = Number(mapped.month);
			const d = Number(mapped.day);
			if (isValidCalendarDate(y, m, d)) {
				e.preventDefault();
				commitSegments({
					year: String(y).padStart(4, "0"),
					month: String(m).padStart(2, "0"),
					day: String(d).padStart(2, "0"),
				});
			}
		}
	};

	const getSegmentBounds = (type: DateSegmentType) => {
		if (type === "month") return { min: 1, max: 12 };
		if (type === "day") {
			const m = segments.month ? Number(segments.month) : 1;
			const y = segments.year.length === 4 ? Number(segments.year) : 2024;
			return {
				min: 1,
				max: m >= 1 && m <= 12 ? getDaysInMonth(y, m) : 31,
			};
		}
		return { min: 1, max: 9999 };
	};

	return (
		<div
			role="group"
			aria-label={props["aria-label"] ?? "Date"}
			data-slot="date-input"
			data-disabled={disabled || undefined}
			data-readonly={readOnly || undefined}
			data-invalid={isInvalid || undefined}
			className={cn(
				inputVariants({ size, variant }),
				"w-fit items-center gap-1 px-3 tabular-nums",
				"data-[disabled]:opacity-50 data-[disabled]:cursor-not-allowed",
				"data-[invalid]:border-destructive data-[invalid]:focus-within:ring-destructive/20",
				className,
			)}
			onMouseDown={(e) => {
				if (e.target === e.currentTarget && !disabled) {
					e.preventDefault();
					focusSegment(order[0]);
				}
			}}
			{...props}
		>
			{order.map((segment, index) => {
				const bounds = getSegmentBounds(segment);
				const val = segments[segment];
				const placeholder =
					placeholders?.[segment] ?? DEFAULT_PLACEHOLDERS[segment];

				return (
					<React.Fragment key={segment}>
						{index > 0 && (
							<span
								aria-hidden="true"
								data-slot="date-input-separator"
								className={cn(
									"select-none text-muted-foreground/70",
									separatorClassName,
								)}
							>
								{separator}
							</span>
						)}
						<input
							ref={(el) => {
								segmentRefs.current[segment] = el;
							}}
							type="text"
							inputMode="numeric"
							role="spinbutton"
							aria-label={SEGMENT_LABELS[segment]}
							aria-valuemin={bounds.min}
							aria-valuemax={bounds.max}
							aria-valuenow={val ? Number(val) : undefined}
							aria-required={required || undefined}
							aria-invalid={isInvalid || undefined}
							data-slot={`date-input-${segment}`}
							data-placeholder={!val || undefined}
							value={val}
							placeholder={placeholder}
							disabled={disabled}
							readOnly={readOnly}
							maxLength={segment === "year" ? 4 : 2}
							onFocus={(e) => {
								const target = e.currentTarget;
								target.select();
								requestAnimationFrame(() => {
									if (document.activeElement === target) {
										target.select();
									}
								});
							}}
							onChange={(e) =>
								handleSegmentChange(segment, e.target.value)
							}
							onKeyDown={(e) => handleSegmentKeyDown(segment, e)}
							onBlur={() => handleSegmentBlur(segment)}
							onPaste={handlePaste}
							className={cn(
								"bg-transparent text-center outline-none placeholder:text-muted-foreground/80 disabled:cursor-not-allowed",
								segment === "year" && "w-[4.4ch]",
								segment === "month" && "w-[2.8ch]",
								segment === "day" && "w-[2.4ch]",
								segmentClassName,
							)}
						/>
					</React.Fragment>
				);
			})}
			{name && (
				<input
					type="hidden"
					name={name}
					value={
						parsedCompleteISO &&
						isWithinBounds(parsedCompleteISO, min, max)
							? parsedCompleteISO
							: ""
					}
				/>
			)}
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/* Exports                                                                    */
/* -------------------------------------------------------------------------- */

export { DateInput };
