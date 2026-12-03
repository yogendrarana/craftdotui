"use client";

import * as React from "react";
import type { Column, RowData } from "@tanstack/react-table";
import { CheckIcon, PlusCircleIcon, RotateCcwIcon, XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { Input } from "@craftdotui/baseui/components/input";
import {
	PopoverContent,
	PopoverRoot,
	PopoverTrigger,
} from "@craftdotui/baseui/components/popover";
import { Separator } from "@craftdotui/baseui/components/separator";
import {
	SliderControl,
	SliderIndicator,
	SliderRoot,
	SliderThumb,
	SliderTrack,
} from "@craftdotui/baseui/components/slider";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DatePicker,
	DateRangePicker,
	type DateRange,
} from "@craftdotui/craftui/components/date-picker";
import {
	useDataTableFilters,
	useDataTableSelector,
	useOptionalDataTableContext,
} from "./context";
import { hasActiveFilters } from "./filters";
import { isFilterGroup } from "./persistence";
import type {
	DataTableColumnMeta,
	DataTableFacetOption,
	DataTableFeatures,
	DataTableInstance,
	FilterPreset,
	FilterRule,
} from "./types";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getColumnLabel<TData extends RowData>(
	column: Column<DataTableFeatures, TData, unknown>,
): string {
	const meta = column.columnDef.meta as
		| DataTableColumnMeta<TData>
		| undefined;
	if (meta?.label) return meta.label;
	if (typeof column.columnDef.header === "string") {
		return column.columnDef.header;
	}
	return column.id;
}

function getSimpleRuleForColumn(
	rules: FilterRule[],
	columnId: string,
): FilterRule | undefined {
	return rules.find((r) => r.columnId === columnId);
}

function resolveFacetOptions<TData extends RowData>(
	table: DataTableInstance<TData>,
	column: Column<DataTableFeatures, TData, unknown>,
	selectedValues: string[],
): DataTableFacetOption[] {
	const meta = column.columnDef.meta as
		| DataTableColumnMeta<TData>
		| undefined;
	const serverFacets = table.options.meta?.facets?.[column.id];
	const clientCounts =
		table.config.mode === "client"
			? column.getFacetedUniqueValues()
			: undefined;

	// 1. Server-injected facets take priority
	if (serverFacets && serverFacets.length > 0) {
		return serverFacets;
	}

	// 2. Explicit column meta.options (hydrated with client counts if omitted)
	if (meta?.options && meta.options.length > 0) {
		return meta.options.map((opt) => ({
			...opt,
			count:
				opt.count ??
				(clientCounts ? (clientCounts.get(opt.value) ?? 0) : undefined),
		}));
	}

	// 3. Auto-derived from client faceted unique values (+ currently selected values)
	const map = new Map<string, DataTableFacetOption>();
	if (clientCounts) {
		for (const [rawValue, count] of clientCounts.entries()) {
			if (
				rawValue === null ||
				rawValue === undefined ||
				rawValue === ""
			) {
				continue;
			}
			const str = String(rawValue);
			map.set(str, { label: str, value: str, count });
		}
	}
	for (const selected of selectedValues) {
		if (!map.has(selected)) {
			map.set(selected, { label: selected, value: selected, count: 0 });
		}
	}

	return Array.from(map.values()).sort((a, b) =>
		a.label.localeCompare(b.label),
	);
}

/* -------------------------------------------------------------------------- */
/* Faceted Select / MultiSelect Pill                                          */
/* -------------------------------------------------------------------------- */

function FacetedSelectFilter<TData extends RowData>({
	table,
	column,
	rule,
	onUpsert,
}: {
	table: DataTableInstance<TData>;
	column: Column<DataTableFeatures, TData, unknown>;
	rule: FilterRule | undefined;
	onUpsert: (rule: Omit<FilterRule, "id"> | null) => void;
}) {
	const meta = column.columnDef.meta as
		| DataTableColumnMeta<TData>
		| undefined;
	const label = getColumnLabel(column);
	const variant = meta?.filterVariant === "select" ? "select" : "multiSelect";

	const selectedValues = React.useMemo<string[]>(() => {
		if (!rule || rule.value === undefined || rule.value === null) return [];
		return Array.isArray(rule.value)
			? rule.value.map(String)
			: [String(rule.value)];
	}, [rule]);

	const selectedSet = React.useMemo(
		() => new Set(selectedValues),
		[selectedValues],
	);

	const options = resolveFacetOptions(table, column, selectedValues);

	const toggleValue = (value: string) => {
		const next = new Set(selectedSet);
		if (next.has(value)) {
			next.delete(value);
		} else {
			if (variant === "select") {
				next.clear();
			}
			next.add(value);
		}

		const nextArray = Array.from(next);
		if (nextArray.length === 0) {
			onUpsert(null);
		} else {
			onUpsert({
				columnId: column.id,
				operator: "in",
				value: nextArray,
				variant,
			});
		}
	};

	return (
		<PopoverRoot>
			<PopoverTrigger
				render={
					<Button
						type="button"
						variant="outline"
						size="sm"
						className={cn(
							"gap-1.5",
							selectedValues.length === 0 && "border-dashed",
						)}
					/>
				}
			>
				<PlusCircleIcon className="size-3.5 text-muted-foreground" />
				<span>{label}</span>
				{selectedValues.length > 0 && (
					<>
						<Separator
							orientation="vertical"
							className="h-3.5 data-[orientation=vertical]:mx-0.5"
						/>
						<div className="flex items-center gap-1">
							{selectedValues.length > 2 ? (
								<Badge
									variant="secondary"
									size="sm"
									className="border-border"
								>
									{selectedValues.length} selected
								</Badge>
							) : (
								selectedValues.map((val) => {
									const opt = options.find(
										(o) => o.value === val,
									);
									return (
										<Badge
											key={val}
											variant="secondary"
											size="sm"
											className="border-border"
										>
											{opt?.label ?? val}
										</Badge>
									);
								})
							)}
						</div>
					</>
				)}
			</PopoverTrigger>

			<PopoverContent
				hasArrow={false}
				positionerProps={{ align: "start", sideOffset: 6 }}
				className="w-48 p-0"
			>
				<div className="max-h-56 space-y-0.5 overflow-y-auto p-1.5">
					{options.length === 0 ? (
						<p className="py-4 text-center text-xs text-muted-foreground">
							No options found.
						</p>
					) : (
						options.map((option) => {
							const isSelected = selectedSet.has(option.value);
							const Icon = option.icon;
							return (
								<button
									key={option.value}
									type="button"
									aria-pressed={isSelected}
									onClick={() => toggleValue(option.value)}
									className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted"
								>
									{Icon && (
										<Icon className="size-3.5 shrink-0 text-muted-foreground" />
									)}
									<span className="flex-1 truncate text-left">
										{option.label}
									</span>
									{isSelected ? (
										<CheckIcon className="size-3.5 shrink-0 text-foreground" />
									) : option.count !== undefined ? (
										<span className="font-mono text-[11px] tabular-nums text-muted-foreground">
											{option.count}
										</span>
									) : null}
								</button>
							);
						})
					)}
				</div>

				<div className="border-t border-border p-1.5">
					<Button
						type="button"
						variant="ghost"
						size="xs"
						disabled={selectedValues.length === 0}
						onClick={() => onUpsert(null)}
						className="w-full justify-start px-2 text-xs"
					>
						Clear filters
					</Button>
				</div>
			</PopoverContent>
		</PopoverRoot>
	);
}

/* -------------------------------------------------------------------------- */
/* Text / Number Column Filter Pill                                           */
/* -------------------------------------------------------------------------- */

function TextOrNumberFilter<TData extends RowData>({
	column,
	rule,
	variant,
	onUpsert,
}: {
	column: Column<DataTableFeatures, TData, unknown>;
	rule: FilterRule | undefined;
	variant: "text" | "number";
	onUpsert: (rule: Omit<FilterRule, "id"> | null) => void;
}) {
	const meta = column.columnDef.meta as
		| DataTableColumnMeta<TData>
		| undefined;
	const label = getColumnLabel(column);
	const externalValue =
		rule?.value !== undefined && rule?.value !== null
			? String(rule.value)
			: "";

	const [draft, setDraft] = React.useState(externalValue);

	React.useEffect(() => {
		setDraft(externalValue);
	}, [externalValue]);

	const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const next = event.target.value;
		setDraft(next);
		if (next.trim() === "") {
			onUpsert(null);
			return;
		}
		onUpsert({
			columnId: column.id,
			operator: variant === "number" ? "eq" : "contains",
			value: variant === "number" ? Number(next) : next,
			variant,
		});
	};

	return (
		<PopoverRoot>
			<PopoverTrigger
				render={
					<Button
						type="button"
						variant="outline"
						size="sm"
						className={cn(
							"gap-1.5",
							externalValue === "" && "border-dashed",
						)}
					/>
				}
			>
				<PlusCircleIcon className="size-3.5 text-muted-foreground" />
				<span>{label}</span>
				{externalValue !== "" && (
					<>
						<Separator
							orientation="vertical"
							className="h-3.5 data-[orientation=vertical]:mx-0.5"
						/>
						<Badge
							variant="secondary"
							size="sm"
							className="border-border"
						>
							{externalValue}
							{meta?.unit ? ` ${meta.unit}` : ""}
						</Badge>
					</>
				)}
			</PopoverTrigger>

			<PopoverContent
				hasArrow={false}
				positionerProps={{ align: "start", sideOffset: 6 }}
				className="w-56 p-2.5"
			>
				<div className="space-y-2">
					<div className="flex items-center justify-between text-xs font-medium">
						<span>{label}</span>
						{draft !== "" && (
							<button
								type="button"
								onClick={() => {
									setDraft("");
									onUpsert(null);
								}}
								className="cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
							>
								Clear
							</button>
						)}
					</div>
					<Input
						type={variant === "number" ? "number" : "text"}
						size="sm"
						value={draft}
						onChange={handleChange}
						className="placeholder:text-xs"
						placeholder={
							meta?.placeholder ??
							`Filter ${label.toLowerCase()}...`
						}
					/>
				</div>
			</PopoverContent>
		</PopoverRoot>
	);
}

/* -------------------------------------------------------------------------- */
/* Range Slider Filter Pill                                                   */
/* -------------------------------------------------------------------------- */

function RangeSliderFilter<TData extends RowData>({
	table,
	column,
	rule,
	onUpsert,
}: {
	table: DataTableInstance<TData>;
	column: Column<DataTableFeatures, TData, unknown>;
	rule: FilterRule | undefined;
	onUpsert: (rule: Omit<FilterRule, "id"> | null) => void;
}) {
	const meta = column.columnDef.meta as
		| DataTableColumnMeta<TData>
		| undefined;
	const label = getColumnLabel(column);

	const [minBound, maxBound] = React.useMemo<[number, number]>(() => {
		if (meta?.range) return meta.range;
		if (table.config.mode === "client") {
			const faceted = column.getFacetedMinMaxValues();
			if (faceted && faceted.length === 2) {
				const min = Number(faceted[0]);
				const max = Number(faceted[1]);
				if (Number.isFinite(min) && Number.isFinite(max) && min < max) {
					return [min, max];
				}
			}
		}
		return [0, 100];
	}, [meta?.range, table.config.mode, column]);

	const activeRange = React.useMemo<[number, number] | null>(() => {
		if (!rule || !Array.isArray(rule.value) || rule.value.length < 2) {
			return null;
		}
		const a = Number(rule.value[0]);
		const b = Number(rule.value[1]);
		return Number.isFinite(a) && Number.isFinite(b) ? [a, b] : null;
	}, [rule]);

	const sliderValue = activeRange ?? [minBound, maxBound];

	const commitRange = (next: [number, number]) => {
		if (next[0] <= minBound && next[1] >= maxBound) {
			onUpsert(null);
		} else {
			onUpsert({
				columnId: column.id,
				operator: "between",
				value: next,
				variant: "range",
			});
		}
	};

	return (
		<PopoverRoot>
			<PopoverTrigger
				render={
					<Button
						type="button"
						variant="outline"
						size="sm"
						className={cn(
							"gap-1.5",
							!activeRange && "border-dashed",
						)}
					/>
				}
			>
				<PlusCircleIcon className="size-3.5 text-muted-foreground" />
				<span>{label}</span>
				{activeRange && (
					<>
						<Separator
							orientation="vertical"
							className="h-3.5 data-[orientation=vertical]:mx-0.5"
						/>
						<Badge
							variant="secondary"
							size="sm"
							className="border-border"
						>
							{activeRange[0]}–{activeRange[1]}
							{meta?.unit ? ` ${meta.unit}` : ""}
						</Badge>
					</>
				)}
			</PopoverTrigger>

			<PopoverContent
				hasArrow={false}
				positionerProps={{ align: "start", sideOffset: 6 }}
				className="w-64 p-3"
			>
				<div className="space-y-3">
					<div className="flex items-center justify-between text-xs font-medium">
						<span>{label}</span>
						{activeRange && (
							<button
								type="button"
								onClick={() => onUpsert(null)}
								className="cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
							>
								Clear
							</button>
						)}
					</div>

					<div className="flex items-center gap-2">
						<Input
							type="number"
							size="xs"
							value={sliderValue[0]}
							min={minBound}
							max={sliderValue[1]}
							aria-label={`${label} minimum`}
							className="tabular-nums"
							onChange={(e) => {
								const val = Number(e.target.value);
								if (Number.isFinite(val)) {
									commitRange([
										Math.max(
											minBound,
											Math.min(val, sliderValue[1]),
										),
										sliderValue[1],
									]);
								}
							}}
						/>
						<span className="text-xs text-muted-foreground">–</span>
						<Input
							type="number"
							size="xs"
							value={sliderValue[1]}
							min={sliderValue[0]}
							max={maxBound}
							aria-label={`${label} maximum`}
							className="tabular-nums"
							onChange={(e) => {
								const val = Number(e.target.value);
								if (Number.isFinite(val)) {
									commitRange([
										sliderValue[0],
										Math.min(
											maxBound,
											Math.max(val, sliderValue[0]),
										),
									]);
								}
							}}
						/>
					</div>

					<SliderRoot
						min={minBound}
						max={maxBound}
						value={sliderValue}
						className="px-2 pt-2 pb-1"
						onValueChange={(val) => {
							if (Array.isArray(val) && val.length >= 2) {
								commitRange([
									val[0] ?? minBound,
									val[1] ?? maxBound,
								]);
							}
						}}
					>
						<SliderControl>
							<SliderTrack>
								<SliderIndicator />
								<SliderThumb index={0} />
								<SliderThumb index={1} />
							</SliderTrack>
						</SliderControl>
					</SliderRoot>
				</div>
			</PopoverContent>
		</PopoverRoot>
	);
}

/* -------------------------------------------------------------------------- */
/* Boolean Filter Pill                                                        */
/* -------------------------------------------------------------------------- */

function BooleanFilter<TData extends RowData>({
	column,
	rule,
	onUpsert,
}: {
	column: Column<DataTableFeatures, TData, unknown>;
	rule: FilterRule | undefined;
	onUpsert: (rule: Omit<FilterRule, "id"> | null) => void;
}) {
	const label = getColumnLabel(column);
	const currentValue =
		typeof rule?.value === "boolean" ? rule.value : undefined;

	return (
		<PopoverRoot>
			<PopoverTrigger
				render={
					<Button
						type="button"
						variant="outline"
						size="sm"
						className={cn(
							"gap-1.5",
							currentValue === undefined && "border-dashed",
						)}
					/>
				}
			>
				<PlusCircleIcon className="size-3.5 text-muted-foreground" />
				<span>{label}</span>
				{currentValue !== undefined && (
					<>
						<Separator
							orientation="vertical"
							className="h-3.5 data-[orientation=vertical]:mx-0.5"
						/>
						<Badge
							variant="secondary"
							size="sm"
							className="border-border"
						>
							{currentValue ? "Yes" : "No"}
						</Badge>
					</>
				)}
			</PopoverTrigger>

			<PopoverContent
				hasArrow={false}
				positionerProps={{ align: "start", sideOffset: 6 }}
				className="w-40 p-1.5"
			>
				<div className="space-y-1">
					{(
						[
							{ label: "All", value: undefined },
							{ label: "Yes", value: true },
							{ label: "No", value: false },
						] as const
					).map((option) => {
						const isSelected = currentValue === option.value;
						return (
							<Button
								key={option.label}
								type="button"
								variant={isSelected ? "secondary" : "ghost"}
								size="xs"
								className={cn(
									"w-full justify-start",
									isSelected && "border-border",
								)}
								onClick={() => {
									if (option.value === undefined) {
										onUpsert(null);
									} else {
										onUpsert({
											columnId: column.id,
											operator: "eq",
											value: option.value,
											variant: "boolean",
										});
									}
								}}
							>
								{option.label}
							</Button>
						);
					})}
				</div>
			</PopoverContent>
		</PopoverRoot>
	);
}

/* -------------------------------------------------------------------------- */
/* Date & DateRange Filter Pills (reusing craftui-date-picker)                */
/* -------------------------------------------------------------------------- */

function DateFilter<TData extends RowData>({
	column,
	rule,
	isRange,
	onUpsert,
}: {
	column: Column<DataTableFeatures, TData, unknown>;
	rule: FilterRule | undefined;
	isRange: boolean;
	onUpsert: (rule: Omit<FilterRule, "id"> | null) => void;
}) {
	const label = getColumnLabel(column);

	if (isRange) {
		const rawRange = Array.isArray(rule?.value) ? rule.value : undefined;
		const parsedRange: DateRange | undefined =
			rawRange && (rawRange[0] || rawRange[1])
				? {
						from: rawRange[0]
							? new Date(String(rawRange[0]))
							: undefined,
						to: rawRange[1]
							? new Date(String(rawRange[1]))
							: undefined,
					}
				: undefined;

		return (
			<div className="inline-flex items-center gap-1">
				<DateRangePicker
					value={parsedRange}
					placeholder={label}
					className={cn(
						"w-auto gap-1.5 px-3 text-foreground",
						!parsedRange && "border-dashed",
					)}
					buttonProps={{ size: "sm" }}
					onValueChange={(range) => {
						if (!range?.from && !range?.to) {
							onUpsert(null);
						} else {
							onUpsert({
								columnId: column.id,
								operator: "between",
								value: [
									range.from?.toISOString(),
									range.to?.toISOString(),
								],
								variant: "dateRange",
							});
						}
					}}
				/>
				{parsedRange && (
					<Button
						type="button"
						variant="ghost"
						size="icon-xs"
						aria-label={`Clear ${label} filter`}
						onClick={() => onUpsert(null)}
					>
						<XIcon className="size-3.5" />
					</Button>
				)}
			</div>
		);
	}

	const parsedDate =
		rule?.value && typeof rule.value === "string"
			? new Date(rule.value)
			: rule?.value instanceof Date
				? rule.value
				: undefined;

	return (
		<div className="inline-flex items-center gap-1">
			<DatePicker
				value={
					parsedDate && !Number.isNaN(parsedDate.getTime())
						? parsedDate
						: undefined
				}
				placeholder={label}
				formatStr="MMM d, yyyy"
				className={cn(
					"w-auto gap-1.5 px-3 text-foreground",
					!parsedDate && "border-dashed",
				)}
				buttonProps={{ size: "sm" }}
				onValueChange={(date) => {
					if (!date) {
						onUpsert(null);
					} else {
						onUpsert({
							columnId: column.id,
							operator: "eq",
							value: date.toISOString(),
							variant: "date",
						});
					}
				}}
			/>
			{parsedDate && (
				<Button
					type="button"
					variant="ghost"
					size="icon-xs"
					aria-label={`Clear ${label} filter`}
					onClick={() => onUpsert(null)}
				>
					<XIcon className="size-3.5" />
				</Button>
			)}
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/* DataTablePlainFilters                                                      */
/* -------------------------------------------------------------------------- */

export interface DataTablePlainFiltersProps<TData extends RowData = RowData> {
	table?: DataTableInstance<TData>;
	presets?: FilterPreset[];
	showReset?: boolean;
	onAdvancedIndicatorClick?: () => void;
	className?: string;
}

/**
 * Auto-provisioned simple filtering controls operating on the unified
 * `FilterGroup` AST (ADR-008). Renders quick `FilterPreset` chips, column
 * filter pills for columns declaring `meta.filterVariant`, a non-destructive
 * `+N advanced` badge when complex rules exist, and a Reset action.
 */
export function DataTablePlainFilters<TData extends RowData = RowData>({
	table: explicitTable,
	presets: explicitPresets,
	showReset = true,
	onAdvancedIndicatorClick,
	className,
}: DataTablePlainFiltersProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"DataTablePlainFilters must be used within a <DataTableProvider> or given an explicit `table` prop.",
		);
	}

	const { filterGroup, setFilterGroup, upsertSimpleRule, complexRuleCount } =
		useDataTableFilters(table);

	const globalFilter = useDataTableSelector(
		(state) => state.globalFilter,
		table,
	);

	const presets = explicitPresets ?? table.config.filtering.presets;

	const filterableColumns = table.getAllLeafColumns().filter((col) => {
		const meta = col.columnDef.meta as
			| DataTableColumnMeta<TData>
			| undefined;
		return Boolean(meta?.filterVariant) && col.getCanFilter();
	});

	const topLevelRules = React.useMemo(
		() =>
			filterGroup.rules.filter(
				(node): node is FilterRule => !isFilterGroup(node),
			),
		[filterGroup.rules],
	);

	const hasAnyActiveFilter =
		hasActiveFilters(filterGroup) || globalFilter.trim().length > 0;

	if (
		filterableColumns.length === 0 &&
		presets.length === 0 &&
		complexRuleCount === 0
	) {
		return null;
	}

	return (
		<div
			data-slot="data-table-plain-filters"
			className={cn("flex flex-wrap items-center gap-2", className)}
		>
			{presets.map((preset) => {
				const isActive = filterGroup.id === preset.filters.id;
				const Icon = preset.icon;
				return (
					<Button
						key={preset.id}
						type="button"
						variant={isActive ? "secondary" : "outline"}
						size="sm"
						className={cn(isActive && "border-border")}
						onClick={() => {
							if (isActive) {
								table.resetFilters();
							} else {
								setFilterGroup(preset.filters);
							}
						}}
					>
						{Icon && <Icon className="size-3.5" />}
						<span>{preset.label}</span>
					</Button>
				);
			})}

			{filterableColumns.map((column) => {
				const meta = column.columnDef
					.meta as DataTableColumnMeta<TData>;
				const variant = meta.filterVariant;
				const rule = getSimpleRuleForColumn(topLevelRules, column.id);
				const handleUpsert = (next: Omit<FilterRule, "id"> | null) => {
					upsertSimpleRule(column.id, next);
				};

				switch (variant) {
					case "select":
					case "multiSelect":
						return (
							<FacetedSelectFilter
								key={column.id}
								table={table}
								column={column}
								rule={rule}
								onUpsert={handleUpsert}
							/>
						);
					case "text":
					case "number":
						return (
							<TextOrNumberFilter
								key={column.id}
								column={column}
								rule={rule}
								variant={variant}
								onUpsert={handleUpsert}
							/>
						);
					case "range":
						return (
							<RangeSliderFilter
								key={column.id}
								table={table}
								column={column}
								rule={rule}
								onUpsert={handleUpsert}
							/>
						);
					case "boolean":
						return (
							<BooleanFilter
								key={column.id}
								column={column}
								rule={rule}
								onUpsert={handleUpsert}
							/>
						);
					case "date":
					case "dateRange":
						return (
							<DateFilter
								key={column.id}
								column={column}
								rule={rule}
								isRange={variant === "dateRange"}
								onUpsert={handleUpsert}
							/>
						);
					default:
						return null;
				}
			})}

			{complexRuleCount > 0 && (
				<Badge
					variant="info"
					size="md"
					className={cn(onAdvancedIndicatorClick && "cursor-pointer")}
					onClick={onAdvancedIndicatorClick}
					data-slot="data-table-advanced-filter-indicator"
				>
					+{complexRuleCount} advanced
				</Badge>
			)}

			{showReset && hasAnyActiveFilter && (
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className="gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground"
					onClick={() => table.resetAll()}
				>
					<RotateCcwIcon className="size-3.5" />
					<span>Reset</span>
				</Button>
			)}
		</div>
	);
}
