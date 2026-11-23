import {
	aggregationFn_count,
	aggregationFn_extent,
	aggregationFn_first,
	aggregationFn_last,
	aggregationFn_max,
	aggregationFn_mean,
	aggregationFn_median,
	aggregationFn_min,
	aggregationFn_sum,
	aggregationFn_unique,
	aggregationFn_uniqueCount,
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
	filterFn_arrHas,
	filterFn_arrIncludes,
	filterFn_arrIncludesAll,
	filterFn_arrIncludesSome,
	filterFn_between,
	filterFn_betweenInclusive,
	filterFn_empty,
	filterFn_endsWith,
	filterFn_equals,
	filterFn_equalsString,
	filterFn_equalsStringSensitive,
	filterFn_inDateRange,
	filterFn_inNumberRange,
	filterFn_includesString,
	filterFn_includesStringSensitive,
	filterFn_notEmpty,
	filterFn_startsWith,
	filterFn_weakEquals,
	globalFilteringFeature,
	metaHelper,
	rowAggregationFeature,
	rowExpandingFeature,
	rowPaginationFeature,
	rowPinningFeature,
	rowSelectionFeature,
	rowSortingFeature,
	sortFn_alphanumeric,
	sortFn_alphanumericCaseSensitive,
	sortFn_basic,
	sortFn_datetime,
	sortFn_text,
	sortFn_textCaseSensitive,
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

	/* Built-In Function Registries (explicit individual imports, non-deprecated v9 API) */
	filterFns: {
		arrHas: filterFn_arrHas,
		arrIncludes: filterFn_arrIncludes,
		arrIncludesAll: filterFn_arrIncludesAll,
		arrIncludesSome: filterFn_arrIncludesSome,
		between: filterFn_between,
		betweenInclusive: filterFn_betweenInclusive,
		empty: filterFn_empty,
		endsWith: filterFn_endsWith,
		equals: filterFn_equals,
		equalsString: filterFn_equalsString,
		equalsStringSensitive: filterFn_equalsStringSensitive,
		inDateRange: filterFn_inDateRange,
		inNumberRange: filterFn_inNumberRange,
		includesString: filterFn_includesString,
		includesStringSensitive: filterFn_includesStringSensitive,
		notEmpty: filterFn_notEmpty,
		startsWith: filterFn_startsWith,
		weakEquals: filterFn_weakEquals,
	},
	sortFns: {
		alphanumeric: sortFn_alphanumeric,
		alphanumericCaseSensitive: sortFn_alphanumericCaseSensitive,
		basic: sortFn_basic,
		datetime: sortFn_datetime,
		text: sortFn_text,
		textCaseSensitive: sortFn_textCaseSensitive,
	},
	aggregationFns: {
		count: aggregationFn_count,
		extent: aggregationFn_extent,
		first: aggregationFn_first,
		last: aggregationFn_last,
		max: aggregationFn_max,
		mean: aggregationFn_mean,
		median: aggregationFn_median,
		min: aggregationFn_min,
		sum: aggregationFn_sum,
		unique: aggregationFn_unique,
		uniqueCount: aggregationFn_uniqueCount,
	},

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
