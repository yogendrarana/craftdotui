"use client";

import * as React from "react";
import type { Column, RowData } from "@tanstack/react-table";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVerticalIcon, Trash2Icon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import {
	CheckboxIndicator,
	CheckboxRoot,
} from "@craftdotui/baseui/components/checkbox";
import { Input } from "@craftdotui/baseui/components/input";
import {
	PopoverContent,
	PopoverRoot,
	PopoverTrigger,
} from "@craftdotui/baseui/components/popover";
import {
	SelectContent,
	SelectItem,
	SelectRoot,
	SelectTrigger,
	SelectValue,
} from "@craftdotui/baseui/components/select";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DatePicker,
	DateRangePicker,
	type DateRange,
} from "@craftdotui/craftui/components/date-picker";
import {
	DEFAULT_SIMPLE_OPERATOR_BY_VARIANT,
	FILTER_OPERATOR_LABELS,
	getOperatorsForColumn,
	type DataTableColumnMeta,
	type DataTableFacetOption,
	type DataTableFeatures,
	type DataTableInstance,
	type FilterOperator,
	type FilterRule,
	type FilterVariant,
	type JoinOperator,
} from "@craftdotui/craftui/components/data-table";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

export function getFilterColumnLabel<TData extends RowData>(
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

	if (serverFacets && serverFacets.length > 0) {
		return serverFacets;
	}

	if (meta?.options && meta.options.length > 0) {
		return meta.options.map((opt) => ({
			...opt,
			count:
				opt.count ??
				(clientCounts ? (clientCounts.get(opt.value) ?? 0) : undefined),
		}));
	}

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
/* Dynamic Value Inputs                                                       */
/* -------------------------------------------------------------------------- */

function TextRuleValueInput({
	rule,
	placeholder,
	onChange,
}: {
	rule: FilterRule;
	placeholder?: string;
	onChange: (value: unknown) => void;
}) {
	const externalValue =
		rule.value !== undefined && rule.value !== null
			? String(rule.value)
			: "";
	const [draft, setDraft] = React.useState(externalValue);

	React.useEffect(() => {
		setDraft(externalValue);
	}, [externalValue]);

	return (
		<Input
			type="text"
			size="sm"
			value={draft}
			placeholder={placeholder ?? "Enter value..."}
			aria-label="Filter value"
			className="h-7 w-full text-xs"
			onChange={(event) => {
				const next = event.target.value;
				setDraft(next);
				onChange(next);
			}}
		/>
	);
}

function NumberRuleValueInput({
	rule,
	placeholder,
	onChange,
}: {
	rule: FilterRule;
	placeholder?: string;
	onChange: (value: unknown) => void;
}) {
	const isBetween = rule.operator === "between";

	if (isBetween) {
		const rawTuple = Array.isArray(rule.value) ? rule.value : [];
		const extMin =
			rawTuple[0] !== undefined && rawTuple[0] !== null
				? String(rawTuple[0])
				: "";
		const extMax =
			rawTuple[1] !== undefined && rawTuple[1] !== null
				? String(rawTuple[1])
				: "";

		const updateBound = (index: 0 | 1, raw: string) => {
			const nextMin =
				index === 0
					? raw === ""
						? undefined
						: Number(raw)
					: extMin === ""
						? undefined
						: Number(extMin);
			const nextMax =
				index === 1
					? raw === ""
						? undefined
						: Number(raw)
					: extMax === ""
						? undefined
						: Number(extMax);

			if (nextMin === undefined && nextMax === undefined) {
				onChange(undefined);
				return;
			}
			onChange([nextMin, nextMax]);
		};

		return (
			<div className="flex items-center gap-1">
				<Input
					type="number"
					size="sm"
					value={extMin}
					placeholder="Min"
					aria-label="Minimum value"
					className="h-7 w-full text-xs"
					onChange={(e) => updateBound(0, e.target.value)}
				/>
				<span className="text-xs text-muted-foreground">–</span>
				<Input
					type="number"
					size="sm"
					value={extMax}
					placeholder="Max"
					aria-label="Maximum value"
					className="h-7 w-full text-xs"
					onChange={(e) => updateBound(1, e.target.value)}
				/>
			</div>
		);
	}

	const externalValue =
		rule.value !== undefined && rule.value !== null
			? String(rule.value)
			: "";

	return (
		<Input
			type="number"
			size="sm"
			value={externalValue}
			placeholder={placeholder ?? "Enter number..."}
			aria-label="Filter value"
			className="h-7 w-full text-xs"
			onChange={(e) => {
				const raw = e.target.value;
				if (raw === "") {
					onChange(undefined);
				} else {
					const parsed = Number(raw);
					if (Number.isFinite(parsed)) {
						onChange(parsed);
					}
				}
			}}
		/>
	);
}

function DateRuleValueInput({
	rule,
	onChange,
}: {
	rule: FilterRule;
	onChange: (value: unknown) => void;
}) {
	if (rule.operator === "between") {
		const rawRange = Array.isArray(rule.value) ? rule.value : undefined;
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
			<DateRangePicker
				value={parsedRange}
				placeholder="Pick a date range"
				className="h-7 w-full px-2 text-xs"
				buttonProps={{ size: "sm" }}
				onValueChange={(range) => {
					if (!range?.from && !range?.to) {
						onChange(undefined);
					} else {
						onChange([
							range.from?.toISOString(),
							range.to?.toISOString(),
						]);
					}
				}}
			/>
		);
	}

	const parsedDate =
		rule.value && typeof rule.value === "string"
			? new Date(rule.value)
			: rule.value instanceof Date
				? rule.value
				: undefined;

	return (
		<DatePicker
			value={
				parsedDate && !Number.isNaN(parsedDate.getTime())
					? parsedDate
					: undefined
			}
			placeholder="Pick a date"
			formatStr="MMM d, yyyy"
			className="h-7 w-full px-2 text-xs"
			buttonProps={{ size: "sm" }}
			onValueChange={(date) => {
				onChange(date ? date.toISOString() : undefined);
			}}
		/>
	);
}

const BOOLEAN_ITEMS: Record<string, string> = {
	true: "Yes",
	false: "No",
};

function BooleanRuleValueInput({
	rule,
	onChange,
}: {
	rule: FilterRule;
	onChange: (value: unknown) => void;
}) {
	const valueStr =
		typeof rule.value === "boolean" ? String(rule.value) : null;

	return (
		<SelectRoot
			value={valueStr}
			items={BOOLEAN_ITEMS}
			onValueChange={(val) => {
				if (val === "true") onChange(true);
				else if (val === "false") onChange(false);
			}}
		>
			<SelectTrigger
				size="sm"
				aria-label="Boolean filter value"
				className="w-full text-xs"
			>
				<SelectValue placeholder="Select value..." />
			</SelectTrigger>
			<SelectContent>
				<SelectItem value="true">Yes</SelectItem>
				<SelectItem value="false">No</SelectItem>
			</SelectContent>
		</SelectRoot>
	);
}

function FacetSelectRuleValueInput<TData extends RowData>({
	table,
	column,
	rule,
	onChange,
}: {
	table: DataTableInstance<TData>;
	column: Column<DataTableFeatures, TData, unknown>;
	rule: FilterRule;
	onChange: (value: unknown) => void;
}) {
	const [search, setSearch] = React.useState("");

	const selectedValues = React.useMemo<string[]>(() => {
		if (rule.value === undefined || rule.value === null) return [];
		return Array.isArray(rule.value)
			? rule.value.map(String)
			: [String(rule.value)];
	}, [rule.value]);

	const selectedSet = React.useMemo(
		() => new Set(selectedValues),
		[selectedValues],
	);

	const options = resolveFacetOptions(table, column, selectedValues);
	const filteredOptions = React.useMemo(() => {
		const q = search.trim().toLowerCase();
		if (!q) return options;
		return options.filter((opt) => opt.label.toLowerCase().includes(q));
	}, [options, search]);

	const toggleValue = (val: string) => {
		const next = new Set(selectedSet);
		if (next.has(val)) {
			next.delete(val);
		} else {
			next.add(val);
		}
		const nextArr = Array.from(next);
		onChange(nextArr.length > 0 ? nextArr : undefined);
	};

	const label = getFilterColumnLabel(column);

	return (
		<PopoverRoot>
			<PopoverTrigger
				render={
					<Button
						type="button"
						variant="outline"
						size="sm"
						className="h-7 w-full justify-start gap-1 px-2 text-xs font-normal"
					/>
				}
			>
				{selectedValues.length === 0 ? (
					<span className="truncate text-muted-foreground">
						Select options...
					</span>
				) : selectedValues.length > 2 ? (
					<Badge variant="secondary" size="sm">
						{selectedValues.length} selected
					</Badge>
				) : (
					<div className="flex items-center gap-1 truncate">
						{selectedValues.map((val) => {
							const opt = options.find((o) => o.value === val);
							return (
								<Badge key={val} variant="secondary" size="sm">
									{opt?.label ?? val}
								</Badge>
							);
						})}
					</div>
				)}
			</PopoverTrigger>
			<PopoverContent
				hasArrow={false}
				positionerProps={{ align: "start", sideOffset: 4 }}
				className="w-56 space-y-2 p-2"
			>
				{options.length > 5 && (
					<Input
						size="xs"
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder={`Search ${label.toLowerCase()}...`}
					/>
				)}
				<div className="max-h-48 space-y-0.5 overflow-y-auto">
					{filteredOptions.length === 0 ? (
						<p className="py-3 text-center text-xs text-muted-foreground">
							No options found.
						</p>
					) : (
						filteredOptions.map((option) => {
							const isSelected = selectedSet.has(option.value);
							const Icon = option.icon;
							const checkboxId = `builder-facet-${rule.id}-${option.value}`;
							return (
								<div
									key={option.value}
									className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground"
								>
									<CheckboxRoot
										id={checkboxId}
										checked={isSelected}
										onCheckedChange={() =>
											toggleValue(option.value)
										}
									>
										<CheckboxIndicator />
									</CheckboxRoot>
									<label
										htmlFor={checkboxId}
										className="flex flex-1 cursor-pointer items-center gap-2 truncate"
									>
										{Icon && (
											<Icon className="size-3.5 shrink-0 text-muted-foreground" />
										)}
										<span className="flex-1 truncate">
											{option.label}
										</span>
										{option.count !== undefined && (
											<span className="font-mono text-[11px] text-muted-foreground">
												{option.count}
											</span>
										)}
									</label>
								</div>
							);
						})
					)}
				</div>
			</PopoverContent>
		</PopoverRoot>
	);
}

/* -------------------------------------------------------------------------- */
/* Sortable Filter Rule Row                                                   */
/* -------------------------------------------------------------------------- */

const JOIN_ITEMS: Record<JoinOperator, string> = {
	and: "and",
	or: "or",
};

export interface FilterRuleRowProps<TData extends RowData> {
	table: DataTableInstance<TData>;
	rule: FilterRule;
	index: number;
	joinOperator: JoinOperator;
	filterableColumns: Column<DataTableFeatures, TData, unknown>[];
	onJoinOperatorChange: (next: JoinOperator) => void;
	onUpdateRule: (nextRule: FilterRule) => void;
	onRemoveRule: (ruleId: string) => void;
}

export function FilterRuleRow<TData extends RowData>({
	table,
	rule,
	index,
	joinOperator,
	filterableColumns,
	onJoinOperatorChange,
	onUpdateRule,
	onRemoveRule,
}: FilterRuleRowProps<TData>) {
	const {
		attributes,
		listeners,
		setNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({ id: rule.id });

	const style: React.CSSProperties = {
		transform: CSS.Transform.toString(transform),
		transition,
	};

	const column =
		filterableColumns.find((col) => col.id === rule.columnId) ??
		filterableColumns[0];
	const columnMeta = column?.columnDef.meta as
		| DataTableColumnMeta<TData>
		| undefined;
	const operators = getOperatorsForColumn(
		columnMeta as DataTableColumnMeta | undefined,
	);

	const columnItems = React.useMemo(() => {
		const record: Record<string, string> = {};
		for (const col of filterableColumns) {
			record[col.id] = getFilterColumnLabel(col);
		}
		return record;
	}, [filterableColumns]);

	const operatorItems = React.useMemo(() => {
		const record: Record<string, string> = {};
		for (const op of operators) {
			record[op] = FILTER_OPERATOR_LABELS[op];
		}
		return record;
	}, [operators]);

	const handleColumnChange = (nextColumnId: string | null) => {
		if (!nextColumnId || nextColumnId === rule.columnId) return;
		const nextCol = filterableColumns.find((c) => c.id === nextColumnId);
		if (!nextCol) return;
		const nextMeta = nextCol.columnDef.meta as
			| DataTableColumnMeta<TData>
			| undefined;
		const nextVariant: FilterVariant = nextMeta?.filterVariant ?? "text";
		const nextOperators = getOperatorsForColumn(
			nextMeta as DataTableColumnMeta | undefined,
		);
		const preferredOp = DEFAULT_SIMPLE_OPERATOR_BY_VARIANT[nextVariant];
		const nextOperator: FilterOperator = nextOperators.includes(preferredOp)
			? preferredOp
			: (nextOperators[0] ?? preferredOp);

		onUpdateRule({
			...rule,
			columnId: nextColumnId,
			variant: nextVariant,
			operator: nextOperator,
			value: nextVariant === "text" ? "" : undefined,
		});
	};

	const handleOperatorChange = (nextOperatorRaw: string | null) => {
		if (!nextOperatorRaw || nextOperatorRaw === rule.operator) return;
		const nextOperator = nextOperatorRaw as FilterOperator;
		const isNextEmptyOp =
			nextOperator === "isEmpty" || nextOperator === "isNotEmpty";
		const switchedBetweenMode =
			(rule.operator === "between") !== (nextOperator === "between");

		onUpdateRule({
			...rule,
			operator: nextOperator,
			value:
				isNextEmptyOp || switchedBetweenMode ? undefined : rule.value,
		});
	};

	const isEmptyOperator =
		rule.operator === "isEmpty" || rule.operator === "isNotEmpty";

	return (
		<div
			ref={setNodeRef}
			style={style}
			data-slot="data-table-filter-rule"
			data-dragging={isDragging ? "" : undefined}
			className={cn(
				"flex flex-wrap items-center gap-1.5 rounded-md sm:flex-nowrap",
				isDragging && "z-10 bg-popover opacity-70 shadow-sm",
			)}
		>
			{/* 1. Join operator column */}
			<div className="w-16 shrink-0">
				{index === 0 ? (
					<span className="block px-1.5 text-xs font-medium text-muted-foreground">
						Where
					</span>
				) : index === 1 ? (
					<SelectRoot
						value={joinOperator}
						items={JOIN_ITEMS}
						onValueChange={(val) => {
							if (val === "and" || val === "or") {
								onJoinOperatorChange(val);
							}
						}}
					>
						<SelectTrigger
							size="sm"
							aria-label="Filter join operator"
							className="w-16 text-xs"
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="and">and</SelectItem>
							<SelectItem value="or">or</SelectItem>
						</SelectContent>
					</SelectRoot>
				) : (
					<span className="block px-1.5 text-xs text-muted-foreground">
						{joinOperator}
					</span>
				)}
			</div>

			{/* 2. Column Select */}
			<div className="w-32 shrink-0 sm:w-36">
				<SelectRoot
					value={rule.columnId}
					items={columnItems}
					onValueChange={handleColumnChange}
				>
					<SelectTrigger
						size="sm"
						aria-label="Filter column"
						className="w-full text-xs"
					>
						<SelectValue placeholder="Column" />
					</SelectTrigger>
					<SelectContent>
						{filterableColumns.map((col) => (
							<SelectItem key={col.id} value={col.id}>
								{getFilterColumnLabel(col)}
							</SelectItem>
						))}
					</SelectContent>
				</SelectRoot>
			</div>

			{/* 3. Operator Select */}
			<div className="w-36 shrink-0 sm:w-40">
				<SelectRoot
					value={rule.operator}
					items={operatorItems}
					onValueChange={handleOperatorChange}
				>
					<SelectTrigger
						size="sm"
						aria-label="Filter operator"
						className="w-full text-xs"
					>
						<SelectValue placeholder="Operator" />
					</SelectTrigger>
					<SelectContent>
						{operators.map((op) => (
							<SelectItem key={op} value={op}>
								{FILTER_OPERATOR_LABELS[op]}
							</SelectItem>
						))}
					</SelectContent>
				</SelectRoot>
			</div>

			{/* 4. Dynamic Value Input */}
			<div className="min-w-[140px] flex-1">
				{isEmptyOperator ? (
					<Input
						disabled
						size="sm"
						value=""
						placeholder="No value"
						aria-label="No value required"
						className="h-7 w-full text-xs"
					/>
				) : rule.variant === "number" || rule.variant === "range" ? (
					<NumberRuleValueInput
						rule={rule}
						placeholder={columnMeta?.placeholder}
						onChange={(value) => onUpdateRule({ ...rule, value })}
					/>
				) : rule.variant === "date" || rule.variant === "dateRange" ? (
					<DateRuleValueInput
						rule={rule}
						onChange={(value) => onUpdateRule({ ...rule, value })}
					/>
				) : rule.variant === "boolean" ? (
					<BooleanRuleValueInput
						rule={rule}
						onChange={(value) => onUpdateRule({ ...rule, value })}
					/>
				) : (rule.variant === "select" ||
						rule.variant === "multiSelect") &&
					column ? (
					<FacetSelectRuleValueInput
						table={table}
						column={column}
						rule={rule}
						onChange={(value) => onUpdateRule({ ...rule, value })}
					/>
				) : (
					<TextRuleValueInput
						rule={rule}
						placeholder={columnMeta?.placeholder}
						onChange={(value) => onUpdateRule({ ...rule, value })}
					/>
				)}
			</div>

			{/* 5. Remove button */}
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				aria-label="Remove filter"
				onClick={() => onRemoveRule(rule.id)}
				className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
			>
				<Trash2Icon className="size-3.5" />
			</Button>

			{/* 6. Drag handle */}
			<Button
				type="button"
				variant="ghost"
				size="icon-sm"
				aria-label="Reorder filter"
				className="size-7 shrink-0 cursor-grab text-muted-foreground hover:text-foreground active:cursor-grabbing"
				{...attributes}
				{...listeners}
			>
				<GripVerticalIcon className="size-3.5" />
			</Button>
		</div>
	);
}
