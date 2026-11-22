import {
	aggregationFns,
	columnFacetingFeature,
	columnFilteringFeature,
	columnGroupingFeature,
	columnOrderingFeature,
	columnPinningFeature,
	columnResizingFeature,
	columnSizingFeature,
	columnVisibilityFeature,
	createColumnHelper,
	createExpandedRowModel,
	createFacetedMinMaxValues,
	createFacetedRowModel,
	createFacetedUniqueValues,
	createFilteredRowModel,
	createGroupedRowModel,
	createPaginatedRowModel,
	createSortedRowModel,
	createTableHook,
	filterFns,
	globalFilteringFeature,
	metaHelper,
	rowAggregationFeature,
	rowExpandingFeature,
	rowPaginationFeature,
	rowPinningFeature,
	rowSelectionFeature,
	rowSortingFeature,
	sortFns,
	tableFeatures,
} from "@tanstack/react-table";
import type {
	ColumnHelper,
	CreateTableHookOptions,
	CreateTableHookResult,
	RowData,
} from "@tanstack/react-table";
import type { DataTableColumnMeta, DataTableMeta } from "./types";

/**
 * Canonical feature bundle for `useDataTable()` and all standard Layer 2
 * DataTable primitives (ADR-004).
 *
 * Registers the 15 verified TanStack Table v9.3.1 core features, client row-model
 * factories, built-in function registries, and per-table typed meta slots via
 * `metaHelper` (zero global declaration merging).
 */
export const dataTableFeatures = tableFeatures({
	/* 15 Canonical TanStack Table v9 Features */
	columnFacetingFeature,
	columnFilteringFeature,
	columnGroupingFeature,
	columnOrderingFeature,
	columnPinningFeature,
	columnResizingFeature,
	columnSizingFeature,
	columnVisibilityFeature,
	globalFilteringFeature,
	rowAggregationFeature,
	rowExpandingFeature,
	rowPaginationFeature,
	rowPinningFeature,
	rowSelectionFeature,
	rowSortingFeature,

	/* Row-Model Factories */
	filteredRowModel: createFilteredRowModel(),
	sortedRowModel: createSortedRowModel(),
	paginatedRowModel: createPaginatedRowModel(),
	expandedRowModel: createExpandedRowModel(),
	groupedRowModel: createGroupedRowModel(),
	facetedRowModel: createFacetedRowModel(),
	facetedUniqueValues: createFacetedUniqueValues(),
	facetedMinMaxValues: createFacetedMinMaxValues(),

	/* Built-In Function Registries */
	filterFns,
	sortFns,
	aggregationFns,

	/* Per-Table Type-Only Meta Slots */
	tableMeta: metaHelper<DataTableMeta>(),
	columnMeta: metaHelper<DataTableColumnMeta>(),
});

/**
 * Typed column helper bound to `dataTableFeatures`, preserving per-column value
 * inference and typed `meta: DataTableColumnMeta` without global augmentation.
 */
export function createDataTableColumnHelper<
	TData extends RowData,
>(): ColumnHelper<typeof dataTableFeatures, TData> {
	return createColumnHelper<typeof dataTableFeatures, TData>();
}

/**
 * Escape-hatch factory wrapping TanStack Table v9's `createTableHook` for
 * consumers who want strict per-feature tree-shaking with custom feature subsets
 * (ADR-004).
 */
export const createDataTableHook: typeof createTableHook = createTableHook;

export type { CreateTableHookOptions as CreateDataTableHookOptions };
export type { CreateTableHookResult as CreateDataTableHookResult };
