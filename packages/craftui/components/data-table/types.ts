import type * as React from "react";
import type {
	ColumnDef,
	ColumnFiltersState,
	ColumnOrderState,
	ColumnPinningState,
	ColumnResizeMode,
	ColumnSizingState,
	ColumnVisibilityState,
	ExpandedState,
	GroupingState,
	OnChangeFn,
	PaginationState,
	ReactTable,
	Row,
	RowData,
	RowPinningState,
	RowSelectionState,
	SortingState,
	TableOptions,
	TableState,
	Updater,
} from "@tanstack/react-table";
import type { dataTableFeatures } from "./features";

/* -------------------------------------------------------------------------- */
/* Core Feature Bundle Type                                                   */
/* -------------------------------------------------------------------------- */

export type DataTableFeatures = typeof dataTableFeatures;

export type DataTableDensity = "compact" | "default" | "comfortable";

export type DataTableMode = "client" | "server";

/* -------------------------------------------------------------------------- */
/* Unified Filter AST Types (ADR-003, ADR-008)                                */
/* -------------------------------------------------------------------------- */

export type FilterVariant =
	| "text"
	| "number"
	| "range"
	| "date"
	| "dateRange"
	| "boolean"
	| "select"
	| "multiSelect";

export type FilterOperator =
	| "eq"
	| "neq"
	| "contains"
	| "notContains"
	| "startsWith"
	| "endsWith"
	| "gt"
	| "gte"
	| "lt"
	| "lte"
	| "between"
	| "in"
	| "notIn"
	| "isEmpty"
	| "isNotEmpty"
	| "fuzzy";

export type JoinOperator = "and" | "or";

export interface FilterRule {
	id: string;
	columnId: string;
	operator: FilterOperator;
	value: unknown;
	variant: FilterVariant;
}

export interface FilterGroup {
	id: string;
	joinOperator: JoinOperator;
	rules: Array<FilterRule | FilterGroup>;
}

export interface FilterPreset {
	id: string;
	label: string;
	filters: FilterGroup;
	icon?: React.ComponentType<{ className?: string }>;
}

export type FuzzyMatcherFn = (value: string, query: string) => boolean;

/* -------------------------------------------------------------------------- */
/* ColumnMeta & TableMeta (via TanStack v9 metaHelper, zero global merging)   */
/* -------------------------------------------------------------------------- */

export interface DataTableFacetOption {
	label: string;
	value: string;
	icon?: React.ComponentType<{ className?: string }>;
	count?: number;
}

export interface DataTableColumnMeta<TData = unknown> {
	label?: string;
	icon?: React.ComponentType<{ className?: string }>;
	align?: "left" | "center" | "right";
	filterVariant?: FilterVariant;
	placeholder?: string;
	unit?: string;
	options?: DataTableFacetOption[];
	range?: [number, number];
	operators?: FilterOperator[];
	aggregation?:
		| "count"
		| "sum"
		| "avg"
		| "min"
		| "max"
		| ((rows: TData[]) => React.ReactNode);
	editable?: boolean;
	/** Default true; set false for select/actions columns. */
	exportable?: boolean;
	className?: string;
	headerClassName?: string;
}

export interface DataTableMeta {
	updateCell?: (rowId: string, columnId: string, value: unknown) => void;
	facets?: Record<string, DataTableFacetOption[]>;
	density?: DataTableDensity;
}

export type DataTableColumnDef<
	TData extends RowData,
	TValue = unknown,
> = ColumnDef<DataTableFeatures, TData, TValue>;

/* -------------------------------------------------------------------------- */
/* Table State, Normalized Server Query & Persistence (ADR-005, ADR-015)      */
/* -------------------------------------------------------------------------- */

export interface DataTableState
	extends Omit<TableState<DataTableFeatures>, "globalFilter"> {
	globalFilter: string;
	filters: FilterGroup;
	density: DataTableDensity;
}

export interface DataTableQueryState {
	pagination: {
		pageIndex: number;
		pageSize: number;
	};
	sorting: SortingState;
	filters: FilterGroup;
	globalFilter: string;
}

export type QueryChangeTrigger =
	| "pagination"
	| "sorting"
	| "globalFilter"
	| "filters"
	| "reset";

export type OnQueryChangeFn = (
	query: DataTableQueryState,
	meta: { trigger: QueryChangeTrigger },
) => void;

export interface TableViewState {
	schemaVersion: 1;
	columnVisibility: ColumnVisibilityState;
	columnOrder: ColumnOrderState;
	columnPinning: ColumnPinningState;
	columnSizing: ColumnSizingState;
	sorting: SortingState;
	filters: FilterGroup;
	globalFilter: string;
	grouping: GroupingState;
	density: DataTableDensity;
	pageSize: number;
}

export interface SavedTableView {
	id: string;
	name: string;
	state: TableViewState;
	isDefault?: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface StatePersistenceAdapter {
	read: () => Partial<TableViewState> | null;
	write: (state: TableViewState) => void;
	subscribe?: (
		listener: (state: Partial<TableViewState> | null) => void,
	) => () => void;
}

/* -------------------------------------------------------------------------- */
/* Boolean-or-Config Feature Props (ADR-014)                                  */
/* -------------------------------------------------------------------------- */

export type FeatureProp<TConfig extends object = Record<string, never>> =
	| boolean
	| TConfig;

export interface SortingFeatureConfig {
	multiSort?: boolean;
	maxMultiSortColCount?: number;
	enableSortingRemoval?: boolean;
}

export interface PaginationFeatureConfig {
	pageSize?: number;
	pageSizeOptions?: number[];
	showPageNumbers?: boolean;
	showFirstLast?: boolean;
}

export interface GlobalSearchFeatureConfig {
	placeholder?: string;
	debounceMs?: number;
	fuzzyMatcher?: FuzzyMatcherFn;
}

export interface FilteringFeatureConfig {
	debounceMs?: number;
	presets?: FilterPreset[];
	showPlainFilters?: boolean;
}

export interface ColumnVisibilityFeatureConfig {
	defaultHidden?: string[];
	showControl?: boolean;
}

export interface ColumnResizingFeatureConfig {
	mode?: ColumnResizeMode;
}

export interface ColumnPinningFeatureConfig {
	defaultLeft?: string[];
	defaultRight?: string[];
	defaultStart?: string[];
	defaultEnd?: string[];
}

export type ColumnOrderingFeatureConfig = Record<string, never>;

export type RowSelectionFeatureConfig<TData extends RowData = RowData> =
	| {
			mode: "single";
			getRowId?: (
				originalRow: TData,
				index: number,
				parent?: Row<DataTableFeatures, TData>,
			) => string;
	  }
	| {
			mode: "multi";
			enableSelectAll?: boolean;
			getRowId?: (
				originalRow: TData,
				index: number,
				parent?: Row<DataTableFeatures, TData>,
			) => string;
	  };

export interface RowExpansionFeatureConfig<TData extends RowData = RowData> {
	getSubRows?: (row: TData) => TData[] | undefined;
	expandAllByDefault?: boolean;
}

export interface GroupingFeatureConfig {
	defaultGrouped?: string[];
}

export interface RowPinningFeatureConfig {
	keepPinnedRows?: boolean;
}

export interface ViewsFeatureConfig {
	/** `localStorage` key prefix used for saved views and auto-persisted state. */
	storageKey?: string;
	/** Auto-persist the current `TableViewState` to `localStorage` on change. Defaults to `true`. */
	persistCurrentState?: boolean;
	/** Initial preset views seeded when no saved views exist yet. */
	defaultViews?: SavedTableView[];
}

export interface DataTableResolvedConfig<TData extends RowData = RowData> {
	mode: DataTableMode;
	sorting: {
		enabled: boolean;
		multiSort: boolean;
		maxMultiSortColCount?: number;
		enableSortingRemoval: boolean;
	};
	pagination: {
		enabled: boolean;
		pageSize: number;
		pageSizeOptions: number[];
		showPageNumbers: boolean;
		showFirstLast: boolean;
	};
	globalSearch: {
		enabled: boolean;
		placeholder: string;
		debounceMs: number;
		fuzzyMatcher?: FuzzyMatcherFn;
	};
	filtering: {
		enabled: boolean;
		debounceMs: number;
		presets: FilterPreset[];
		showPlainFilters: boolean;
	};
	columnVisibility: {
		enabled: boolean;
		defaultHidden: string[];
		showControl: boolean;
	};
	columnResizing: {
		enabled: boolean;
		mode: ColumnResizeMode;
	};
	columnPinning: {
		enabled: boolean;
		defaultStart: string[];
		defaultEnd: string[];
	};
	columnOrdering: {
		enabled: boolean;
	};
	rowSelection: {
		enabled: boolean;
		mode: "single" | "multi";
		enableSelectAll: boolean;
	};
	rowExpansion: {
		enabled: boolean;
		getSubRows?: (row: TData) => TData[] | undefined;
		expandAllByDefault: boolean;
	};
	grouping: {
		enabled: boolean;
		defaultGrouped: string[];
	};
	rowPinning: {
		enabled: boolean;
		keepPinnedRows: boolean;
	};
	rowDensity: {
		enabled: boolean;
	};
	views: {
		enabled: boolean;
		storageKey: string;
		persistCurrentState: boolean;
		defaultViews: SavedTableView[];
	};
}

/* -------------------------------------------------------------------------- */
/* Standardized Slots & Component Overrides (ADR-013)                         */
/* -------------------------------------------------------------------------- */

export interface DataTableSlots<TData extends RowData> {
	toolbarStart?: React.ReactNode;
	toolbarEnd?: React.ReactNode;
	renderSubComponent?: (props: {
		row: Row<DataTableFeatures, TData>;
	}) => React.ReactNode;
	renderBulkActions?: (props: {
		selectedRows: Row<DataTableFeatures, TData>[];
		clearSelection: () => void;
	}) => React.ReactNode;
	renderRowActions?: (props: {
		row: Row<DataTableFeatures, TData>;
	}) => React.ReactNode;
	renderRowContextMenu?: (props: {
		row: Row<DataTableFeatures, TData>;
	}) => React.ReactNode;
}

export interface DataTableBodyProps<TData extends RowData> {
	table: DataTableInstance<TData>;
	onRowClick?: (
		row: Row<DataTableFeatures, TData>,
		event: React.MouseEvent<HTMLTableRowElement>,
	) => void;
	slots?: DataTableSlots<TData>;
	components?: DataTableComponentOverrides<TData>;
}

export interface DataTableHeaderProps<TData extends RowData> {
	table: DataTableInstance<TData>;
}

export interface DataTableRowProps<TData extends RowData> {
	row: Row<DataTableFeatures, TData>;
	table: DataTableInstance<TData>;
	onRowClick?: (
		row: Row<DataTableFeatures, TData>,
		event: React.MouseEvent<HTMLTableRowElement>,
	) => void;
	slots?: DataTableSlots<TData>;
}

export interface DataTableComponentOverrides<TData extends RowData> {
	body?: React.ComponentType<DataTableBodyProps<TData>>;
	header?: React.ComponentType<DataTableHeaderProps<TData>>;
	row?: React.ComponentType<DataTableRowProps<TData>>;
	loadingState?: React.ComponentType;
	emptyState?: React.ComponentType;
	errorState?: React.ComponentType<{ error: Error; onRetry?: () => void }>;
}

/* -------------------------------------------------------------------------- */
/* Store Subscription Contract & Hook Options / Instance                      */
/* -------------------------------------------------------------------------- */

export interface DataTableStateStore {
	get: () => DataTableState;
	subscribe: (listener: (state: DataTableState) => void) => {
		unsubscribe: () => void;
	};
}

export interface UseDataTableOptions<TData extends RowData> {
	data: ReadonlyArray<TData>;
	columns: TableOptions<DataTableFeatures, TData>["columns"];
	mode?: DataTableMode;
	rowCount?: number;
	pageCount?: number;
	facets?: Record<string, DataTableFacetOption[]>;
	getRowId?: TableOptions<DataTableFeatures, TData>["getRowId"];
	meta?: DataTableMeta;

	/* Feature props (boolean | config) */
	enableSorting?: FeatureProp<SortingFeatureConfig>;
	enablePagination?: FeatureProp<PaginationFeatureConfig>;
	enableGlobalSearch?: FeatureProp<GlobalSearchFeatureConfig>;
	enableFiltering?: FeatureProp<FilteringFeatureConfig>;
	enableColumnVisibility?: FeatureProp<ColumnVisibilityFeatureConfig>;
	enableColumnResizing?: FeatureProp<ColumnResizingFeatureConfig>;
	enableColumnPinning?: FeatureProp<ColumnPinningFeatureConfig>;
	enableColumnOrdering?: FeatureProp<ColumnOrderingFeatureConfig>;
	enableRowSelection?: FeatureProp<RowSelectionFeatureConfig<TData>>;
	enableRowExpansion?: FeatureProp<RowExpansionFeatureConfig<TData>>;
	enableGrouping?: FeatureProp<GroupingFeatureConfig>;
	enableRowPinning?: FeatureProp<RowPinningFeatureConfig>;
	enableRowDensity?: boolean;
	enableViews?: FeatureProp<ViewsFeatureConfig>;

	/* Partial controlled / uncontrolled state */
	state?: Partial<DataTableState>;
	initialState?: Partial<DataTableState>;

	/* State & query callbacks */
	onStateChange?: (state: DataTableState) => void;
	onQueryChange?: OnQueryChangeFn;
	onSortingChange?: OnChangeFn<SortingState>;
	onPaginationChange?: OnChangeFn<PaginationState>;
	onFiltersChange?: OnChangeFn<FilterGroup>;
	onColumnFiltersChange?: OnChangeFn<ColumnFiltersState>;
	onGlobalFilterChange?: OnChangeFn<string>;
	onColumnVisibilityChange?: OnChangeFn<ColumnVisibilityState>;
	onColumnOrderChange?: OnChangeFn<ColumnOrderState>;
	onColumnPinningChange?: OnChangeFn<ColumnPinningState>;
	onColumnSizingChange?: OnChangeFn<ColumnSizingState>;
	onRowSelectionChange?: OnChangeFn<RowSelectionState>;
	onExpandedChange?: OnChangeFn<ExpandedState>;
	onGroupingChange?: OnChangeFn<GroupingState>;
	onRowPinningChange?: OnChangeFn<RowPinningState>;
	onDensityChange?: OnChangeFn<DataTableDensity>;

	/* Persistence */
	persistence?: StatePersistenceAdapter;

	/* Escape hatch for any underlying TanStack Table v9 option */
	tableOptions?: Partial<
		Omit<
			TableOptions<DataTableFeatures, TData>,
			"features" | "data" | "columns"
		>
	>;
}

export type DataTableInstance<TData extends RowData = RowData> = Omit<
	ReactTable<DataTableFeatures, TData, TableState<DataTableFeatures>>,
	"state"
> & {
	readonly state: Readonly<DataTableState>;
	readonly dataTableStore: DataTableStateStore;
	readonly config: DataTableResolvedConfig<TData>;
	getFilters: () => FilterGroup;
	setFilters: (updater: Updater<FilterGroup>) => void;
	resetFilters: () => void;
	getDensity: () => DataTableDensity;
	setDensity: (updater: Updater<DataTableDensity>) => void;
	getQueryState: () => DataTableQueryState;
	getViewState: () => TableViewState;
	applyViewState: (snapshot: Partial<TableViewState>) => void;
	resetAll: () => void;
};
