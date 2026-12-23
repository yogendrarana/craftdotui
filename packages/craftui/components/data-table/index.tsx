"use client";

/* -------------------------------------------------------------------------- */
/* Layer 1: Headless Core                                                     */
/* -------------------------------------------------------------------------- */

export {
	dataTableFeatures,
	createDataTableColumnHelper,
	createDataTableHook,
	type CreateDataTableHookOptions,
	type CreateDataTableHookResult,
} from "./features";

export {
	TABLE_VIEW_STATE_SCHEMA_VERSION,
	createEmptyFilterGroup,
	isFilterGroup,
	serializeTableViewState,
	deserializeTableViewState,
	extractViewState,
	buildViewStatePatch,
	createLocalStoragePersistenceAdapter,
} from "./persistence";

export {
	DEFAULT_OPERATORS_BY_VARIANT,
	DEFAULT_SIMPLE_OPERATOR_BY_VARIANT,
	FILTER_OPERATOR_LABELS,
	getOperatorsForColumn,
	defaultFuzzyMatcher,
	evaluateFilterRule,
	evaluateFilterGroup,
	countActiveFilterRules,
	hasActiveFilters,
	buildColumnAccessorMap,
	resolveRowValue,
	serializeQueryState,
	deserializeQueryState,
} from "./filters";

export {
	formatAggregationResult,
	mapMetaAggregationToTanStack,
	computeColumnAggregation,
	toggleColumnGrouping,
	getGroupableColumns,
	expandAllGroups,
	collapseAllGroups,
	type BuiltInColumnAggregation,
	type ColumnAggregation,
} from "./aggregations";

export {
	normalizeFeatureConfig,
	isInteractiveElement,
	getColumnSizingVars,
	getColumnPinningStyles,
	getColumnPinningClasses,
	shallowEqual,
} from "./utils";

export {
	SYSTEM_COLUMN_IDS,
	resolveSystemColumnConfig,
	injectSystemColumns,
	type SystemColumnsConfig,
} from "./system-columns";

export { useDataTable } from "./use-data-table";

export {
	DataTableProvider,
	useDataTableContext,
	useOptionalDataTableContext,
	useDataTableSelector,
	useDataTableFilters,
	type DataTableProviderProps,
	type UseDataTableFiltersResult,
} from "./context";

export type {
	DataTableFeatures,
	DataTableDensity,
	DataTableMode,
	FilterVariant,
	FilterOperator,
	JoinOperator,
	FilterRule,
	FilterGroup,
	FilterPreset,
	FuzzyMatcherFn,
	DataTableFacetOption,
	DataTableColumnMeta,
	DataTableMeta,
	DataTableColumnDef,
	DataTableState,
	DataTableQueryState,
	QueryChangeTrigger,
	OnQueryChangeFn,
	TableViewState,
	StatePersistenceAdapter,
	FeatureProp,
	SortingFeatureConfig,
	PaginationFeatureConfig,
	GlobalSearchFeatureConfig,
	FilteringFeatureConfig,
	ColumnVisibilityFeatureConfig,
	ColumnResizingFeatureConfig,
	ColumnPinningFeatureConfig,
	ColumnOrderingFeatureConfig,
	RowSelectionFeatureConfig,
	RowExpansionFeatureConfig,
	GroupingFeatureConfig,
	RowPinningFeatureConfig,
	ViewsFeatureConfig,
	SavedTableView,
	DataTableResolvedConfig,
	DataTableSlots,
	DataTableBodyProps,
	DataTableHeaderProps,
	DataTableRowProps,
	DataTableComponentOverrides,
	DataTableStateStore,
	UseDataTableOptions,
	DataTableInstance,
} from "./types";

/* -------------------------------------------------------------------------- */
/* Layer 2: Core UI Primitives                                                */
/* -------------------------------------------------------------------------- */

export {
	DataTableLoadingState,
	DataTableEmptyState,
	DataTableErrorState,
	type DataTableLoadingStateProps,
	type DataTableEmptyStateProps,
	type DataTableErrorStateProps,
} from "./data-table-states";

export {
	DataTableColumnHeader,
	type DataTableColumnHeaderProps,
} from "./data-table-column-header";

export {
	DataTableContent,
	type DataTableContentProps,
} from "./data-table-content";

export {
	DataTablePagination,
	type DataTablePaginationProps,
} from "./data-table-pagination";

export {
	DataTableGlobalSearch,
	type DataTableGlobalSearchProps,
} from "./data-table-global-search";

export {
	DataTablePlainFilters,
	type DataTablePlainFiltersProps,
} from "./data-table-plain-filters";

export {
	DataTableToolbar,
	type DataTableToolbarProps,
} from "./data-table-toolbar";

export {
	DataTableBulkActions,
	type DataTableBulkActionsProps,
} from "./data-table-bulk-actions";

export {
	DataTableRowActions,
	type DataTableRowActionsProps,
} from "./data-table-row-actions";

export {
	DataTableGroupingControl,
	type DataTableGroupingControlProps,
} from "./data-table-grouping";

export {
	DataTableColumnVisibilityControl,
	type DataTableColumnVisibilityControlProps,
} from "./data-table-column-visibility-control";

export {
	DataTableRowDensityControl,
	type DataTableRowDensityControlProps,
} from "./data-table-row-density-control";

export {
	DataTableViewsControl,
	type DataTableViewsControlProps,
} from "./data-table-views-control";

/* -------------------------------------------------------------------------- */
/* Layer 3: Dual-Mode <DataTable /> Facade                                    */
/* -------------------------------------------------------------------------- */

export {
	DataTable,
	DataTableRoot,
	type DataTableProps,
} from "./data-table";
