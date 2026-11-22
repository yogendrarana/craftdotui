import type * as React from "react";
import type {
	BuiltInAggregationFn,
	Column,
	RowData,
} from "@tanstack/react-table";
import type {
	DataTableColumnMeta,
	DataTableFeatures,
	DataTableInstance,
} from "./types";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type BuiltInColumnAggregation = "count" | "sum" | "avg" | "min" | "max";

export type ColumnAggregation<TData = unknown> = NonNullable<
	DataTableColumnMeta<TData>["aggregation"]
>;

/* -------------------------------------------------------------------------- */
/* Internal Helpers                                                           */
/* -------------------------------------------------------------------------- */

const COUNT_FORMATTER = new Intl.NumberFormat("en-US", {
	maximumFractionDigits: 0,
});

const NUMBER_FORMATTER = new Intl.NumberFormat("en-US", {
	maximumFractionDigits: 2,
});

function getByDotPath(obj: unknown, path: string): unknown {
	if (obj === null || obj === undefined || typeof obj !== "object") {
		return undefined;
	}
	if (path in (obj as Record<string, unknown>)) {
		return (obj as Record<string, unknown>)[path];
	}
	const parts = path.split(".");
	let current: unknown = obj;
	for (const part of parts) {
		if (
			current === null ||
			current === undefined ||
			typeof current !== "object"
		) {
			return undefined;
		}
		current = (current as Record<string, unknown>)[part];
	}
	return current;
}

function toFiniteNumber(value: unknown): number | null {
	if (typeof value === "number") {
		return Number.isFinite(value) ? value : null;
	}
	if (typeof value === "string" && value.trim() !== "") {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : null;
	}
	return null;
}

/* -------------------------------------------------------------------------- */
/* Aggregation Formatting & Computation                                       */
/* -------------------------------------------------------------------------- */

/**
 * Formats a computed numeric built-in aggregation value for footer/summary display.
 * Returns `"—"` when no valid numeric result exists (`null` or non-finite).
 */
export function formatAggregationResult(
	kind: BuiltInColumnAggregation,
	value: number | null,
): string {
	if (value === null || !Number.isFinite(value)) {
		return "—";
	}
	if (kind === "count") {
		return COUNT_FORMATTER.format(Math.trunc(value));
	}
	return NUMBER_FORMATTER.format(value);
}

/**
 * Maps `DataTableColumnMeta["aggregation"]` built-in names to the corresponding
 * TanStack Table v9.3.1 `aggregationFns` key (`"avg"` -> `"mean"`).
 */
export function mapMetaAggregationToTanStack(
	kind: BuiltInColumnAggregation,
): BuiltInAggregationFn {
	if (kind === "avg") return "mean";
	return kind;
}

/**
 * Computes a column aggregation over `rows` matching `DataTableColumnMeta["aggregation"]`.
 *
 * - Built-in aggregations (`"count" | "sum" | "avg" | "min" | "max"`) return a
 *   formatted string via `formatAggregationResult`.
 * - Custom function aggregations receive a shallow array of `TData[]` and may
 *   return any `React.ReactNode`.
 * - Optional `getValue` lets callers extract values via TanStack's `row.getValue(columnId)`
 *   so columns defined with `accessorFn` are handled accurately.
 */
export function computeColumnAggregation<TData>(
	rows: ReadonlyArray<TData>,
	columnId: string,
	aggregation: ColumnAggregation<TData>,
	getValue?: (row: TData, index: number) => unknown,
): React.ReactNode {
	if (typeof aggregation === "function") {
		return aggregation([...rows]);
	}

	if (aggregation === "count") {
		return formatAggregationResult("count", rows.length);
	}

	let sum = 0;
	let min = Number.POSITIVE_INFINITY;
	let max = Number.NEGATIVE_INFINITY;
	let numericCount = 0;

	for (let i = 0; i < rows.length; i++) {
		const row = rows[i] as TData;
		const raw = getValue ? getValue(row, i) : getByDotPath(row, columnId);
		const num = toFiniteNumber(raw);
		if (num === null) continue;

		numericCount += 1;
		sum += num;
		if (num < min) min = num;
		if (num > max) max = num;
	}

	if (numericCount === 0) {
		return formatAggregationResult(aggregation, null);
	}

	switch (aggregation) {
		case "sum":
			return formatAggregationResult("sum", sum);
		case "avg":
			return formatAggregationResult("avg", sum / numericCount);
		case "min":
			return formatAggregationResult("min", min);
		case "max":
			return formatAggregationResult("max", max);
	}
}

/* -------------------------------------------------------------------------- */
/* Grouping Helpers (TanStack Table v9.3.1)                                   */
/* -------------------------------------------------------------------------- */

/**
 * Toggles grouping for `columnId`, preserving existing group nesting order when
 * adding or removing columns. Works identically in client and server modes.
 */
export function toggleColumnGrouping<TData extends RowData>(
	table: DataTableInstance<TData>,
	columnId: string,
): void {
	const column = table.getColumn(columnId);
	if (column && !column.getCanGroup()) {
		return;
	}
	table.setGrouping((prev) =>
		prev.includes(columnId)
			? prev.filter((id) => id !== columnId)
			: [...prev, columnId],
	);
}

/**
 * Returns all leaf columns that can currently be grouped (`col.getCanGroup()`).
 */
export function getGroupableColumns<TData extends RowData>(
	table: DataTableInstance<TData>,
): Column<DataTableFeatures, TData, unknown>[] {
	return table.getAllLeafColumns().filter((col) => col.getCanGroup());
}

/**
 * Expands all grouped (and expandable) rows in the table.
 */
export function expandAllGroups<TData extends RowData>(
	table: DataTableInstance<TData>,
): void {
	table.toggleAllRowsExpanded(true);
}

/**
 * Collapses all grouped (and expandable) rows in the table.
 */
export function collapseAllGroups<TData extends RowData>(
	table: DataTableInstance<TData>,
): void {
	table.toggleAllRowsExpanded(false);
}
