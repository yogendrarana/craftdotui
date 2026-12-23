"use client";

import * as React from "react";
import { functionalUpdate, useTable } from "@tanstack/react-table";
import type {
	ColumnFiltersState,
	ColumnOrderState,
	ColumnPinningState,
	ColumnSizingState,
	ColumnVisibilityState,
	ExpandedState,
	GroupingState,
	PaginationState,
	RowData,
	RowPinningState,
	RowSelectionState,
	SortingState,
	TableOptions,
	TableState,
	Updater,
} from "@tanstack/react-table";
import { dataTableFeatures } from "./features";
import {
	buildColumnAccessorMap,
	defaultFuzzyMatcher,
	evaluateFilterGroup,
	hasActiveFilters,
	resolveRowValue,
} from "./filters";
import {
	buildViewStatePatch,
	createEmptyFilterGroup,
	createLocalStoragePersistenceAdapter,
	DEFAULT_VIEWS_STORAGE_KEY,
	extractViewState,
	isFilterGroup,
	loadSavedViews,
	persistActiveViewId,
} from "./persistence";
import type {
	DataTableDensity,
	DataTableFeatures,
	DataTableInstance,
	DataTableMeta,
	DataTableQueryState,
	DataTableResolvedConfig,
	DataTableState,
	DataTableStateStore,
	FilterGroup,
	FilterRule,
	QueryChangeTrigger,
	SavedTableView,
	TableViewState,
	UseDataTableOptions,
} from "./types";
import { normalizeFeatureConfig } from "./utils";

const DEFAULT_PAGE_SIZE = 10;
const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const DEFAULT_DEBOUNCE_MS = 300;
const DEFAULT_DENSITY: DataTableDensity = "default";

/**
 * Checks whether a `FilterGroup` transition represents a pure text-rule value
 * edit (e.g. typing in a text filter input) so `onQueryChange` can debounce it
 * while discrete filter actions (select/boolean/date/add/remove/join) fire
 * immediately.
 */
function isTextFilterValueEdit(prev: FilterGroup, next: FilterGroup): boolean {
	if (prev.id !== next.id || prev.joinOperator !== next.joinOperator) {
		return false;
	}
	if (prev.rules.length !== next.rules.length || prev.rules.length === 0) {
		return false;
	}

	let changedTextValue = false;

	for (let i = 0; i < prev.rules.length; i++) {
		const prevNode = prev.rules[i];
		const nextNode = next.rules[i];
		if (!prevNode || !nextNode) return false;

		if (isFilterGroup(prevNode) || isFilterGroup(nextNode)) {
			if (!isFilterGroup(prevNode) || !isFilterGroup(nextNode)) {
				return false;
			}
			if (prevNode === nextNode) continue;
			if (!isTextFilterValueEdit(prevNode, nextNode)) return false;
			changedTextValue = true;
			continue;
		}

		const prevRule = prevNode as FilterRule;
		const nextRule = nextNode as FilterRule;
		if (
			prevRule.id !== nextRule.id ||
			prevRule.columnId !== nextRule.columnId ||
			prevRule.operator !== nextRule.operator ||
			prevRule.variant !== nextRule.variant
		) {
			return false;
		}
		if (!Object.is(prevRule.value, nextRule.value)) {
			if (nextRule.variant !== "text") {
				return false;
			}
			changedTextValue = true;
		}
	}

	return changedTextValue;
}

function buildFullState(
	baseState: TableState<DataTableFeatures>,
	filters: FilterGroup,
	density: DataTableDensity,
): DataTableState {
	return {
		...baseState,
		globalFilter:
			typeof baseState.globalFilter === "string"
				? baseState.globalFilter
				: String(baseState.globalFilter ?? ""),
		filters,
		density,
	};
}

function buildQueryState(state: DataTableState): DataTableQueryState {
	return {
		pagination: {
			pageIndex: state.pagination.pageIndex,
			pageSize: state.pagination.pageSize,
		},
		sorting: state.sorting,
		filters: state.filters,
		globalFilter: state.globalFilter,
	};
}

/**
 * Headless core hook for `craftdotui` DataTable backed by TanStack Table v9.3.1.
 *
 * Supports:
 * - Partial controlled & uncontrolled state (`state`, `initialState`)
 * - Individual slice callbacks + unified `onStateChange`
 * - Normalized, debounced, coalesced `onQueryChange(query, { trigger })`
 * - Automatic `pagination.pageIndex = 0` reset on filter/sort/search/pageSize changes
 * - `getViewState()` / `applyViewState()` + optional `StatePersistenceAdapter`
 * - Client and server modes
 */
export function useDataTable<TData extends RowData>(
	options: UseDataTableOptions<TData>,
): DataTableInstance<TData> {
	const mode = options.mode ?? "client";
	const isServerMode = mode === "server";

	/* ---------------------------------------------------------------------- */
	/* 1. Normalize Feature Configs (ADR-014)                                 */
	/* ---------------------------------------------------------------------- */

	const resolvedConfig = React.useMemo<DataTableResolvedConfig<TData>>(() => {
		const sorting = normalizeFeatureConfig(options.enableSorting, true, {
			multiSort: true,
			maxMultiSortColCount: undefined as number | undefined,
			enableSortingRemoval: true,
		});

		const pagination = normalizeFeatureConfig(
			options.enablePagination,
			true,
			{
				pageSize: DEFAULT_PAGE_SIZE,
				pageSizeOptions: DEFAULT_PAGE_SIZE_OPTIONS,
				showPageNumbers: true,
				showFirstLast: true,
			},
		);

		const globalSearch = normalizeFeatureConfig(
			options.enableGlobalSearch,
			true,
			{
				placeholder: "Search...",
				debounceMs: DEFAULT_DEBOUNCE_MS,
				fuzzyMatcher: undefined,
			},
		);

		const filtering = normalizeFeatureConfig(
			options.enableFiltering,
			true,
			{
				debounceMs: DEFAULT_DEBOUNCE_MS,
				presets: [],
				showPlainFilters: true,
			},
		);

		const columnVisibility = normalizeFeatureConfig(
			options.enableColumnVisibility,
			true,
			{
				defaultHidden: [] as string[],
				showControl: true,
			},
		);

		const columnResizing = normalizeFeatureConfig(
			options.enableColumnResizing,
			true,
			{
				mode: "onChange" as const,
			},
		);

		const rawPinning = normalizeFeatureConfig(
			options.enableColumnPinning,
			true,
			{
				defaultLeft: undefined as string[] | undefined,
				defaultRight: undefined as string[] | undefined,
				defaultStart: undefined as string[] | undefined,
				defaultEnd: undefined as string[] | undefined,
			},
		);

		const columnPinning = {
			enabled: rawPinning.enabled,
			defaultStart:
				rawPinning.defaultStart ?? rawPinning.defaultLeft ?? [],
			defaultEnd: rawPinning.defaultEnd ?? rawPinning.defaultRight ?? [],
		};

		const columnOrdering = normalizeFeatureConfig(
			options.enableColumnOrdering,
			true,
			{},
		);

		const rawRowSelection = options.enableRowSelection;
		let rowSelection: DataTableResolvedConfig<TData>["rowSelection"];
		if (rawRowSelection === undefined || rawRowSelection === false) {
			rowSelection = {
				enabled: false,
				mode: "multi",
				enableSelectAll: true,
			};
		} else if (rawRowSelection === true) {
			rowSelection = {
				enabled: true,
				mode: "multi",
				enableSelectAll: true,
			};
		} else if (rawRowSelection.mode === "single") {
			rowSelection = {
				enabled: true,
				mode: "single",
				enableSelectAll: false,
			};
		} else {
			rowSelection = {
				enabled: true,
				mode: "multi",
				enableSelectAll: rawRowSelection.enableSelectAll ?? true,
			};
		}

		const rowExpansion = normalizeFeatureConfig(
			options.enableRowExpansion,
			false,
			{
				getSubRows: undefined as
					| ((row: TData) => TData[] | undefined)
					| undefined,
				expandAllByDefault: false,
			},
		);

		const grouping = normalizeFeatureConfig(options.enableGrouping, false, {
			defaultGrouped: [] as string[],
		});

		const rowPinning = normalizeFeatureConfig(
			options.enableRowPinning,
			false,
			{
				keepPinnedRows: true,
			},
		);

		const rowDensity = {
			enabled: options.enableRowDensity ?? false,
		};

		const views = normalizeFeatureConfig(options.enableViews, false, {
			storageKey: DEFAULT_VIEWS_STORAGE_KEY,
			persistCurrentState: true,
			defaultViews: [] as SavedTableView[],
		});

		return {
			mode,
			sorting,
			pagination,
			globalSearch,
			filtering,
			columnVisibility,
			columnResizing,
			columnPinning,
			columnOrdering,
			rowSelection,
			rowExpansion,
			grouping,
			rowPinning,
			rowDensity,
			views,
		};
	}, [
		mode,
		options.enableSorting,
		options.enablePagination,
		options.enableGlobalSearch,
		options.enableFiltering,
		options.enableColumnVisibility,
		options.enableColumnResizing,
		options.enableColumnPinning,
		options.enableColumnOrdering,
		options.enableRowSelection,
		options.enableRowExpansion,
		options.enableGrouping,
		options.enableRowPinning,
		options.enableRowDensity,
		options.enableViews,
	]);

	const {
		sorting: sortingConfig,
		pagination: paginationConfig,
		globalSearch: globalSearchConfig,
		filtering: filteringConfig,
		columnVisibility: columnVisibilityConfig,
		columnResizing: columnResizingConfig,
		columnPinning: columnPinningConfig,
		rowSelection: rowSelectionConfig,
		rowExpansion: rowExpansionConfig,
		grouping: groupingConfig,
		rowPinning: rowPinningConfig,
	} = resolvedConfig;

	/* ---------------------------------------------------------------------- */
	/* 2. Seed Initial State (Persistence -> Feature Defaults -> initialState)*/
	/* ---------------------------------------------------------------------- */

	const [initialPersistedState] =
		React.useState<Partial<TableViewState> | null>(
			() => options.persistence?.read() ?? null,
		);

	/* ---------------------------------------------------------------------- */
	/* 3. DataTable-Owned Slices: filters & density                           */
	/* ---------------------------------------------------------------------- */

	const [uncontrolledFilters, setUncontrolledFilters] =
		React.useState<FilterGroup>(
			() =>
				options.initialState?.filters ??
				initialPersistedState?.filters ??
				createEmptyFilterGroup(),
		);
	const [uncontrolledDensity, setUncontrolledDensity] =
		React.useState<DataTableDensity>(
			() =>
				options.initialState?.density ??
				initialPersistedState?.density ??
				DEFAULT_DENSITY,
		);

	const filters = options.state?.filters ?? uncontrolledFilters;
	const density = options.state?.density ?? uncontrolledDensity;

	const filtersRef = React.useRef<FilterGroup>(filters);
	const densityRef = React.useRef<DataTableDensity>(density);
	filtersRef.current = filters;
	densityRef.current = density;

	const optionsRef = React.useRef(options);
	optionsRef.current = options;

	const configRef = React.useRef(resolvedConfig);
	configRef.current = resolvedConfig;

	const extraStoreListenersRef = React.useRef(new Set<() => void>());

	const notifyExtraStoreListeners = React.useCallback(() => {
		for (const listener of extraStoreListenersRef.current) {
			listener();
		}
	}, []);

	/* ---------------------------------------------------------------------- */
	/* 4. Debounced & Coalesced onQueryChange Scheduler (ADR-015)             */
	/* ---------------------------------------------------------------------- */

	const debounceTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
		null,
	);

	const clearPendingQueryTimer = React.useCallback(() => {
		if (debounceTimerRef.current !== null) {
			clearTimeout(debounceTimerRef.current);
			debounceTimerRef.current = null;
		}
	}, []);

	React.useEffect(() => {
		return () => {
			clearPendingQueryTimer();
		};
	}, [clearPendingQueryTimer]);

	const scheduleQueryChange = React.useCallback(
		(
			query: DataTableQueryState,
			trigger: QueryChangeTrigger,
			debounceMs: number,
		) => {
			const onQueryChange = optionsRef.current.onQueryChange;
			if (!onQueryChange) return;

			clearPendingQueryTimer();

			if (debounceMs > 0) {
				debounceTimerRef.current = setTimeout(() => {
					debounceTimerRef.current = null;
					optionsRef.current.onQueryChange?.(query, { trigger });
				}, debounceMs);
			} else {
				onQueryChange(query, { trigger });
			}
		},
		[clearPendingQueryTimer],
	);

	/* ---------------------------------------------------------------------- */
	/* 5. Build TanStack Table v9 Options & Partial Controlled State          */
	/* ---------------------------------------------------------------------- */

	const controlledTanStackState = React.useMemo<
		Partial<TableState<DataTableFeatures>> | undefined
	>(() => {
		const s = options.state;
		if (!s) return undefined;

		const next: Partial<TableState<DataTableFeatures>> = {};
		let hasAny = false;

		if (s.columnFilters !== undefined) {
			next.columnFilters = s.columnFilters;
			hasAny = true;
		}
		if (s.globalFilter !== undefined) {
			next.globalFilter = s.globalFilter;
			hasAny = true;
		}
		if (s.sorting !== undefined) {
			next.sorting = s.sorting;
			hasAny = true;
		}
		if (s.pagination !== undefined) {
			next.pagination = s.pagination;
			hasAny = true;
		}
		if (s.columnVisibility !== undefined) {
			next.columnVisibility = s.columnVisibility;
			hasAny = true;
		}
		if (s.columnOrder !== undefined) {
			next.columnOrder = s.columnOrder;
			hasAny = true;
		}
		if (s.columnPinning !== undefined) {
			next.columnPinning = s.columnPinning;
			hasAny = true;
		}
		if (s.columnSizing !== undefined) {
			next.columnSizing = s.columnSizing;
			hasAny = true;
		}
		if (s.columnResizing !== undefined) {
			next.columnResizing = s.columnResizing;
			hasAny = true;
		}
		if (s.rowSelection !== undefined) {
			next.rowSelection = s.rowSelection;
			hasAny = true;
		}
		if (s.expanded !== undefined) {
			next.expanded = s.expanded;
			hasAny = true;
		}
		if (s.grouping !== undefined) {
			next.grouping = s.grouping;
			hasAny = true;
		}
		if (s.rowPinning !== undefined) {
			next.rowPinning = s.rowPinning;
			hasAny = true;
		}

		return hasAny ? next : undefined;
	}, [options.state]);

	const [initialTanStackState] = React.useState<
		Partial<TableState<DataTableFeatures>>
	>(() => {
		const init = options.initialState;
		const persisted = initialPersistedState;
		const defaultPageSize = paginationConfig.enabled
			? paginationConfig.pageSize
			: Number.POSITIVE_INFINITY;

		const resolvedPageSize =
			init?.pagination?.pageSize ??
			persisted?.pageSize ??
			defaultPageSize;

		const defaultHiddenMap: ColumnVisibilityState = {};
		for (const id of columnVisibilityConfig.defaultHidden) {
			defaultHiddenMap[id] = false;
		}

		return {
			columnVisibility:
				init?.columnVisibility ??
				persisted?.columnVisibility ??
				defaultHiddenMap,
			columnOrder: init?.columnOrder ?? persisted?.columnOrder ?? [],
			columnPinning: init?.columnPinning ??
				persisted?.columnPinning ?? {
					start: columnPinningConfig.defaultStart,
					end: columnPinningConfig.defaultEnd,
				},
			columnSizing: init?.columnSizing ?? persisted?.columnSizing ?? {},
			sorting: init?.sorting ?? persisted?.sorting ?? [],
			globalFilter: init?.globalFilter ?? persisted?.globalFilter ?? "",
			grouping:
				init?.grouping ??
				persisted?.grouping ??
				groupingConfig.defaultGrouped,
			pagination: {
				pageIndex: init?.pagination?.pageIndex ?? 0,
				pageSize: resolvedPageSize,
			},
			expanded:
				init?.expanded ??
				(rowExpansionConfig.expandAllByDefault ? true : {}),
			...(init?.columnFilters !== undefined
				? { columnFilters: init.columnFilters }
				: {}),
			...(init?.rowSelection !== undefined
				? { rowSelection: init.rowSelection }
				: {}),
			...(init?.rowPinning !== undefined
				? { rowPinning: init.rowPinning }
				: {}),
		};
	});

	// Ref to access the underlying TanStack table inside state callbacks
	const tanstackTableRef = React.useRef<ReturnType<
		typeof useTable<DataTableFeatures, TData>
	> | null>(null);

	const getCurrentFullState = React.useCallback((): DataTableState => {
		const base = tanstackTableRef.current?.store.get();
		if (!base) {
			throw new Error("DataTable accessed before initialization.");
		}
		return buildFullState(base, filtersRef.current, densityRef.current);
	}, []);

	const persistViewStateIfNeeded = React.useCallback(
		(nextState: DataTableState) => {
			const snapshot = extractViewState(nextState);
			optionsRef.current.persistence?.write(snapshot);
			const viewsCfg = configRef.current.views;
			if (
				viewsCfg.enabled &&
				viewsCfg.persistCurrentState &&
				!optionsRef.current.persistence
			) {
				createLocalStoragePersistenceAdapter(viewsCfg.storageKey).write(
					snapshot,
				);
			}
		},
		[],
	);

	const resetPageIndexInSameUpdate = React.useCallback(
		(currentPagination: PaginationState): PaginationState => {
			const nextPagination: PaginationState =
				currentPagination.pageIndex === 0
					? currentPagination
					: { ...currentPagination, pageIndex: 0 };

			if (currentPagination.pageIndex !== 0) {
				const isPaginationControlled =
					optionsRef.current.state?.pagination !== undefined;
				if (!isPaginationControlled) {
					tanstackTableRef.current?.baseAtoms.pagination.set(
						nextPagination,
					);
				}
				optionsRef.current.onPaginationChange?.(nextPagination);
			}

			return nextPagination;
		},
		[],
	);

	/* ---------------------------------------------------------------------- */
	/* 6. Slice Change Interceptors                                           */
	/* ---------------------------------------------------------------------- */

	const handleSortingChange = React.useCallback(
		(updater: Updater<SortingState>) => {
			const prevState = getCurrentFullState();
			const nextSorting = functionalUpdate(updater, prevState.sorting);
			const isControlled =
				optionsRef.current.state?.sorting !== undefined;

			if (!isControlled) {
				tanstackTableRef.current?.baseAtoms.sorting.set(nextSorting);
			}
			optionsRef.current.onSortingChange?.(updater);

			const nextPagination = resetPageIndexInSameUpdate(
				prevState.pagination,
			);
			const nextState: DataTableState = {
				...prevState,
				sorting: nextSorting,
				pagination: nextPagination,
			};

			optionsRef.current.onStateChange?.(nextState);
			persistViewStateIfNeeded(nextState);
			scheduleQueryChange(buildQueryState(nextState), "sorting", 0);
		},
		[
			getCurrentFullState,
			persistViewStateIfNeeded,
			resetPageIndexInSameUpdate,
			scheduleQueryChange,
		],
	);

	const handlePaginationChange = React.useCallback(
		(updater: Updater<PaginationState>) => {
			const prevState = getCurrentFullState();
			const rawNext = functionalUpdate(updater, prevState.pagination);
			// Reset pageIndex to 0 in the same update when pageSize changes
			const nextPagination: PaginationState =
				rawNext.pageSize !== prevState.pagination.pageSize
					? { ...rawNext, pageIndex: 0 }
					: rawNext;

			const isControlled =
				optionsRef.current.state?.pagination !== undefined;
			if (!isControlled) {
				tanstackTableRef.current?.baseAtoms.pagination.set(
					nextPagination,
				);
			}
			optionsRef.current.onPaginationChange?.(nextPagination);

			const nextState: DataTableState = {
				...prevState,
				pagination: nextPagination,
			};

			optionsRef.current.onStateChange?.(nextState);
			if (nextPagination.pageSize !== prevState.pagination.pageSize) {
				persistViewStateIfNeeded(nextState);
			}
			scheduleQueryChange(buildQueryState(nextState), "pagination", 0);
		},
		[getCurrentFullState, persistViewStateIfNeeded, scheduleQueryChange],
	);

	const handleGlobalFilterChange = React.useCallback(
		(updater: Updater<unknown>) => {
			const prevState = getCurrentFullState();
			const rawNext = functionalUpdate(updater, prevState.globalFilter);
			const nextGlobalFilter =
				typeof rawNext === "string" ? rawNext : String(rawNext ?? "");

			const isControlled =
				optionsRef.current.state?.globalFilter !== undefined;
			if (!isControlled) {
				tanstackTableRef.current?.baseAtoms.globalFilter.set(
					nextGlobalFilter,
				);
			}
			optionsRef.current.onGlobalFilterChange?.(nextGlobalFilter);

			const nextPagination = resetPageIndexInSameUpdate(
				prevState.pagination,
			);
			const nextState: DataTableState = {
				...prevState,
				globalFilter: nextGlobalFilter,
				pagination: nextPagination,
			};

			optionsRef.current.onStateChange?.(nextState);
			persistViewStateIfNeeded(nextState);
			scheduleQueryChange(
				buildQueryState(nextState),
				"globalFilter",
				configRef.current.globalSearch.debounceMs,
			);
		},
		[
			getCurrentFullState,
			persistViewStateIfNeeded,
			resetPageIndexInSameUpdate,
			scheduleQueryChange,
		],
	);

	const handleColumnFiltersChange = React.useCallback(
		(updater: Updater<ColumnFiltersState>) => {
			const prevState = getCurrentFullState();
			const nextColumnFilters = functionalUpdate(
				updater,
				prevState.columnFilters,
			);
			const isControlled =
				optionsRef.current.state?.columnFilters !== undefined;

			if (!isControlled) {
				tanstackTableRef.current?.baseAtoms.columnFilters.set(
					nextColumnFilters,
				);
			}
			optionsRef.current.onColumnFiltersChange?.(updater);

			const nextPagination = resetPageIndexInSameUpdate(
				prevState.pagination,
			);
			const nextState: DataTableState = {
				...prevState,
				columnFilters: nextColumnFilters,
				pagination: nextPagination,
			};

			optionsRef.current.onStateChange?.(nextState);
		},
		[getCurrentFullState, resetPageIndexInSameUpdate],
	);

	const handleColumnVisibilityChange = React.useCallback(
		(updater: Updater<ColumnVisibilityState>) => {
			const prevState = getCurrentFullState();
			const nextValue = functionalUpdate(
				updater,
				prevState.columnVisibility,
			);
			const isControlled =
				optionsRef.current.state?.columnVisibility !== undefined;

			if (!isControlled) {
				tanstackTableRef.current?.baseAtoms.columnVisibility.set(
					nextValue,
				);
			}
			optionsRef.current.onColumnVisibilityChange?.(updater);

			const nextState: DataTableState = {
				...prevState,
				columnVisibility: nextValue,
			};
			optionsRef.current.onStateChange?.(nextState);
			persistViewStateIfNeeded(nextState);
		},
		[getCurrentFullState, persistViewStateIfNeeded],
	);

	const handleColumnOrderChange = React.useCallback(
		(updater: Updater<ColumnOrderState>) => {
			const prevState = getCurrentFullState();
			const nextValue = functionalUpdate(updater, prevState.columnOrder);
			const isControlled =
				optionsRef.current.state?.columnOrder !== undefined;

			if (!isControlled) {
				tanstackTableRef.current?.baseAtoms.columnOrder.set(nextValue);
			}
			optionsRef.current.onColumnOrderChange?.(updater);

			const nextState: DataTableState = {
				...prevState,
				columnOrder: nextValue,
			};
			optionsRef.current.onStateChange?.(nextState);
			persistViewStateIfNeeded(nextState);
		},
		[getCurrentFullState, persistViewStateIfNeeded],
	);

	const handleColumnPinningChange = React.useCallback(
		(updater: Updater<ColumnPinningState>) => {
			const prevState = getCurrentFullState();
			const nextValue = functionalUpdate(
				updater,
				prevState.columnPinning,
			);
			const isControlled =
				optionsRef.current.state?.columnPinning !== undefined;

			if (!isControlled) {
				tanstackTableRef.current?.baseAtoms.columnPinning.set(
					nextValue,
				);
			}
			optionsRef.current.onColumnPinningChange?.(updater);

			const nextState: DataTableState = {
				...prevState,
				columnPinning: nextValue,
			};
			optionsRef.current.onStateChange?.(nextState);
			persistViewStateIfNeeded(nextState);
		},
		[getCurrentFullState, persistViewStateIfNeeded],
	);

	const handleColumnSizingChange = React.useCallback(
		(updater: Updater<ColumnSizingState>) => {
			const prevState = getCurrentFullState();
			const nextValue = functionalUpdate(updater, prevState.columnSizing);
			const isControlled =
				optionsRef.current.state?.columnSizing !== undefined;

			if (!isControlled) {
				tanstackTableRef.current?.baseAtoms.columnSizing.set(nextValue);
			}
			optionsRef.current.onColumnSizingChange?.(updater);

			const nextState: DataTableState = {
				...prevState,
				columnSizing: nextValue,
			};
			optionsRef.current.onStateChange?.(nextState);
			persistViewStateIfNeeded(nextState);
		},
		[getCurrentFullState, persistViewStateIfNeeded],
	);

	const handleRowSelectionChange = React.useCallback(
		(updater: Updater<RowSelectionState>) => {
			const prevState = getCurrentFullState();
			const nextValue = functionalUpdate(updater, prevState.rowSelection);
			const isControlled =
				optionsRef.current.state?.rowSelection !== undefined;

			if (!isControlled) {
				tanstackTableRef.current?.baseAtoms.rowSelection.set(nextValue);
			}
			optionsRef.current.onRowSelectionChange?.(updater);

			const nextState: DataTableState = {
				...prevState,
				rowSelection: nextValue,
			};
			optionsRef.current.onStateChange?.(nextState);
		},
		[getCurrentFullState],
	);

	const handleExpandedChange = React.useCallback(
		(updater: Updater<ExpandedState>) => {
			const prevState = getCurrentFullState();
			const nextValue = functionalUpdate(updater, prevState.expanded);
			const isControlled =
				optionsRef.current.state?.expanded !== undefined;

			if (!isControlled) {
				tanstackTableRef.current?.baseAtoms.expanded.set(nextValue);
			}
			optionsRef.current.onExpandedChange?.(updater);

			const nextState: DataTableState = {
				...prevState,
				expanded: nextValue,
			};
			optionsRef.current.onStateChange?.(nextState);
		},
		[getCurrentFullState],
	);

	const handleGroupingChange = React.useCallback(
		(updater: Updater<GroupingState>) => {
			const prevState = getCurrentFullState();
			const nextValue = functionalUpdate(updater, prevState.grouping);
			const isControlled =
				optionsRef.current.state?.grouping !== undefined;

			if (!isControlled) {
				tanstackTableRef.current?.baseAtoms.grouping.set(nextValue);
			}
			optionsRef.current.onGroupingChange?.(updater);

			const nextState: DataTableState = {
				...prevState,
				grouping: nextValue,
			};
			optionsRef.current.onStateChange?.(nextState);
			persistViewStateIfNeeded(nextState);
		},
		[getCurrentFullState, persistViewStateIfNeeded],
	);

	const handleRowPinningChange = React.useCallback(
		(updater: Updater<RowPinningState>) => {
			const prevState = getCurrentFullState();
			const nextValue = functionalUpdate(updater, prevState.rowPinning);
			const isControlled =
				optionsRef.current.state?.rowPinning !== undefined;

			if (!isControlled) {
				tanstackTableRef.current?.baseAtoms.rowPinning.set(nextValue);
			}
			optionsRef.current.onRowPinningChange?.(updater);

			const nextState: DataTableState = {
				...prevState,
				rowPinning: nextValue,
			};
			optionsRef.current.onStateChange?.(nextState);
		},
		[getCurrentFullState],
	);

	/* ---------------------------------------------------------------------- */
	/* 7. Initialize TanStack Table v9 `useTable`                             */
	/* ---------------------------------------------------------------------- */

	const resolvedGetRowId =
		options.getRowId ??
		(typeof options.enableRowSelection === "object"
			? options.enableRowSelection.getRowId
			: undefined);

	const mergedMeta = React.useMemo<DataTableMeta>(
		() => ({
			...options.meta,
			facets: options.facets ?? options.meta?.facets,
			density,
		}),
		[options.meta, options.facets, density],
	);

	const columnAccessorMap = React.useMemo(
		() => buildColumnAccessorMap(options.columns),
		[options.columns],
	);

	// Client-side FilterGroup AST evaluation (ADR-003, ADR-008)
	const processedData = React.useMemo(() => {
		if (
			isServerMode ||
			!filteringConfig.enabled ||
			!hasActiveFilters(filters)
		) {
			return options.data;
		}
		const matcher = globalSearchConfig.fuzzyMatcher ?? defaultFuzzyMatcher;
		return options.data.filter((row, index) =>
			evaluateFilterGroup(
				(columnId) =>
					resolveRowValue(row, index, columnId, columnAccessorMap),
				filters,
				matcher,
			),
		);
	}, [
		isServerMode,
		filteringConfig.enabled,
		filters,
		options.data,
		columnAccessorMap,
		globalSearchConfig.fuzzyMatcher,
	]);

	const tanstackOptions: TableOptions<DataTableFeatures, TData> = {
		...options.tableOptions,
		features: dataTableFeatures,
		data: processedData,
		columns: options.columns,
		meta: mergedMeta,
		getRowId: resolvedGetRowId,
		getSubRows: rowExpansionConfig.getSubRows,
		globalFilterFn:
			options.tableOptions?.globalFilterFn ??
			((row, columnId, filterValue) => {
				const query =
					typeof filterValue === "string"
						? filterValue
						: String(filterValue ?? "");
				if (!query.trim()) return true;
				const cellVal = row.getValue(columnId);
				if (cellVal === null || cellVal === undefined) return false;
				const matcher =
					configRef.current.globalSearch.fuzzyMatcher ??
					defaultFuzzyMatcher;
				return matcher(String(cellVal), query);
			}),

		/* Client vs Server Mode */
		manualSorting: options.tableOptions?.manualSorting ?? isServerMode,
		manualFiltering: options.tableOptions?.manualFiltering ?? isServerMode,
		manualPagination:
			options.tableOptions?.manualPagination ?? isServerMode,
		autoResetPageIndex:
			options.tableOptions?.autoResetPageIndex ?? !isServerMode,
		rowCount: options.rowCount ?? options.tableOptions?.rowCount,
		pageCount: options.pageCount ?? options.tableOptions?.pageCount,

		/* Feature enablement */
		enableSorting: sortingConfig.enabled,
		enableMultiSort: sortingConfig.enabled && sortingConfig.multiSort,
		maxMultiSortColCount: sortingConfig.maxMultiSortColCount,
		enableSortingRemoval: sortingConfig.enableSortingRemoval,
		enableGlobalFilter: globalSearchConfig.enabled,
		enableFilters: filteringConfig.enabled || globalSearchConfig.enabled,
		enableColumnFilters: filteringConfig.enabled,
		enableHiding: columnVisibilityConfig.enabled,
		enableColumnResizing: columnResizingConfig.enabled,
		columnResizeMode: columnResizingConfig.mode,
		enableColumnPinning: columnPinningConfig.enabled,
		enableRowSelection: rowSelectionConfig.enabled,
		enableMultiRowSelection:
			rowSelectionConfig.enabled && rowSelectionConfig.mode === "multi",
		enableExpanding: rowExpansionConfig.enabled || groupingConfig.enabled,
		enableGrouping: groupingConfig.enabled,
		enableRowPinning: rowPinningConfig.enabled,
		keepPinnedRows: rowPinningConfig.keepPinnedRows,

		/* State */
		initialState: initialTanStackState,
		state: controlledTanStackState,

		/* Callbacks */
		onSortingChange: handleSortingChange,
		onPaginationChange: handlePaginationChange,
		onGlobalFilterChange: handleGlobalFilterChange,
		onColumnFiltersChange: handleColumnFiltersChange,
		onColumnVisibilityChange: handleColumnVisibilityChange,
		onColumnOrderChange: handleColumnOrderChange,
		onColumnPinningChange: handleColumnPinningChange,
		onColumnSizingChange: handleColumnSizingChange,
		onRowSelectionChange: handleRowSelectionChange,
		onExpandedChange: handleExpandedChange,
		onGroupingChange: handleGroupingChange,
		onRowPinningChange: handleRowPinningChange,
	};

	const tanstackTable = useTable(tanstackOptions);
	tanstackTableRef.current = tanstackTable;

	/* ---------------------------------------------------------------------- */
	/* 8. Filters & Density Mutators + View State & Reset APIs                */
	/* ---------------------------------------------------------------------- */

	const setFilters = React.useCallback(
		(updater: Updater<FilterGroup>) => {
			const prevState = getCurrentFullState();
			const prevFilters = filtersRef.current;
			const nextFilters = functionalUpdate(updater, prevFilters);
			const isControlled =
				optionsRef.current.state?.filters !== undefined;

			if (!isControlled) {
				filtersRef.current = nextFilters;
				setUncontrolledFilters(nextFilters);
				notifyExtraStoreListeners();
			}
			optionsRef.current.onFiltersChange?.(updater);

			const nextPagination = resetPageIndexInSameUpdate(
				prevState.pagination,
			);
			const nextState: DataTableState = {
				...prevState,
				filters: nextFilters,
				pagination: nextPagination,
			};

			optionsRef.current.onStateChange?.(nextState);
			persistViewStateIfNeeded(nextState);

			const shouldDebounce = isTextFilterValueEdit(
				prevFilters,
				nextFilters,
			);
			scheduleQueryChange(
				buildQueryState(nextState),
				"filters",
				shouldDebounce ? configRef.current.filtering.debounceMs : 0,
			);
		},
		[
			getCurrentFullState,
			notifyExtraStoreListeners,
			persistViewStateIfNeeded,
			resetPageIndexInSameUpdate,
			scheduleQueryChange,
		],
	);

	const resetFilters = React.useCallback(() => {
		const empty = createEmptyFilterGroup();
		setFilters(empty);
	}, [setFilters]);

	const getFilters = React.useCallback((): FilterGroup => {
		return filtersRef.current;
	}, []);

	const setDensity = React.useCallback(
		(updater: Updater<DataTableDensity>) => {
			const prevState = getCurrentFullState();
			const nextDensity = functionalUpdate(updater, densityRef.current);
			const isControlled =
				optionsRef.current.state?.density !== undefined;

			if (!isControlled) {
				densityRef.current = nextDensity;
				setUncontrolledDensity(nextDensity);
				notifyExtraStoreListeners();
			}
			optionsRef.current.onDensityChange?.(updater);

			const nextState: DataTableState = {
				...prevState,
				density: nextDensity,
			};
			optionsRef.current.onStateChange?.(nextState);
			persistViewStateIfNeeded(nextState);
		},
		[
			getCurrentFullState,
			notifyExtraStoreListeners,
			persistViewStateIfNeeded,
		],
	);

	const getDensity = React.useCallback((): DataTableDensity => {
		return densityRef.current;
	}, []);

	const getQueryState = React.useCallback((): DataTableQueryState => {
		return buildQueryState(getCurrentFullState());
	}, [getCurrentFullState]);

	const getViewState = React.useCallback((): TableViewState => {
		return extractViewState(getCurrentFullState());
	}, [getCurrentFullState]);

	const applyViewState = React.useCallback(
		(snapshot: Partial<TableViewState>) => {
			const prevState = getCurrentFullState();
			const patch = buildViewStatePatch(snapshot, prevState.pagination);
			const t = tanstackTableRef.current;
			if (!t) return;

			if (patch.columnVisibility !== undefined) {
				if (optionsRef.current.state?.columnVisibility === undefined) {
					t.baseAtoms.columnVisibility.set(patch.columnVisibility);
				}
				optionsRef.current.onColumnVisibilityChange?.(
					patch.columnVisibility,
				);
			}
			if (patch.columnOrder !== undefined) {
				if (optionsRef.current.state?.columnOrder === undefined) {
					t.baseAtoms.columnOrder.set(patch.columnOrder);
				}
				optionsRef.current.onColumnOrderChange?.(patch.columnOrder);
			}
			if (patch.columnPinning !== undefined) {
				if (optionsRef.current.state?.columnPinning === undefined) {
					t.baseAtoms.columnPinning.set(patch.columnPinning);
				}
				optionsRef.current.onColumnPinningChange?.(patch.columnPinning);
			}
			if (patch.columnSizing !== undefined) {
				if (optionsRef.current.state?.columnSizing === undefined) {
					t.baseAtoms.columnSizing.set(patch.columnSizing);
				}
				optionsRef.current.onColumnSizingChange?.(patch.columnSizing);
			}
			if (patch.sorting !== undefined) {
				if (optionsRef.current.state?.sorting === undefined) {
					t.baseAtoms.sorting.set(patch.sorting);
				}
				optionsRef.current.onSortingChange?.(patch.sorting);
			}
			if (patch.globalFilter !== undefined) {
				if (optionsRef.current.state?.globalFilter === undefined) {
					t.baseAtoms.globalFilter.set(patch.globalFilter);
				}
				optionsRef.current.onGlobalFilterChange?.(patch.globalFilter);
			}
			if (patch.grouping !== undefined) {
				if (optionsRef.current.state?.grouping === undefined) {
					t.baseAtoms.grouping.set(patch.grouping);
				}
				optionsRef.current.onGroupingChange?.(patch.grouping);
			}
			if (patch.pagination !== undefined) {
				if (optionsRef.current.state?.pagination === undefined) {
					t.baseAtoms.pagination.set(patch.pagination);
				}
				optionsRef.current.onPaginationChange?.(patch.pagination);
			}
			if (patch.filters !== undefined) {
				if (optionsRef.current.state?.filters === undefined) {
					filtersRef.current = patch.filters;
					setUncontrolledFilters(patch.filters);
				}
				optionsRef.current.onFiltersChange?.(patch.filters);
			}
			if (patch.density !== undefined) {
				if (optionsRef.current.state?.density === undefined) {
					densityRef.current = patch.density;
					setUncontrolledDensity(patch.density);
				}
				optionsRef.current.onDensityChange?.(patch.density);
			}

			notifyExtraStoreListeners();

			const nextState: DataTableState = {
				...prevState,
				...patch,
			};
			optionsRef.current.onStateChange?.(nextState);
			persistViewStateIfNeeded(nextState);

			const affectsQuery =
				patch.sorting !== undefined ||
				patch.filters !== undefined ||
				patch.globalFilter !== undefined ||
				patch.pagination !== undefined;

			if (affectsQuery) {
				scheduleQueryChange(buildQueryState(nextState), "reset", 0);
			}
		},
		[
			getCurrentFullState,
			notifyExtraStoreListeners,
			persistViewStateIfNeeded,
			scheduleQueryChange,
		],
	);

	const resetAll = React.useCallback(() => {
		const t = tanstackTableRef.current;
		if (!t) return;

		const emptyFilters = createEmptyFilterGroup();
		const resetPagination: PaginationState = {
			pageIndex: 0,
			pageSize: configRef.current.pagination.enabled
				? configRef.current.pagination.pageSize
				: Number.POSITIVE_INFINITY,
		};

		if (optionsRef.current.state?.sorting === undefined) {
			t.baseAtoms.sorting.set([]);
		}
		optionsRef.current.onSortingChange?.([]);

		if (optionsRef.current.state?.globalFilter === undefined) {
			t.baseAtoms.globalFilter.set("");
		}
		optionsRef.current.onGlobalFilterChange?.("");

		if (optionsRef.current.state?.columnFilters === undefined) {
			t.baseAtoms.columnFilters.set([]);
		}
		optionsRef.current.onColumnFiltersChange?.([]);

		if (optionsRef.current.state?.pagination === undefined) {
			t.baseAtoms.pagination.set(resetPagination);
		}
		optionsRef.current.onPaginationChange?.(resetPagination);

		if (optionsRef.current.state?.filters === undefined) {
			filtersRef.current = emptyFilters;
			setUncontrolledFilters(emptyFilters);
		}
		optionsRef.current.onFiltersChange?.(emptyFilters);

		notifyExtraStoreListeners();

		const nextState: DataTableState = {
			...getCurrentFullState(),
			sorting: [],
			globalFilter: "",
			columnFilters: [],
			pagination: resetPagination,
			filters: emptyFilters,
		};

		optionsRef.current.onStateChange?.(nextState);
		persistViewStateIfNeeded(nextState);
		scheduleQueryChange(buildQueryState(nextState), "reset", 0);
	}, [
		getCurrentFullState,
		notifyExtraStoreListeners,
		persistViewStateIfNeeded,
		scheduleQueryChange,
	]);

	/* ---------------------------------------------------------------------- */
	/* 9. External Persistence Subscriptions & Controlled Sync Notification   */
	/* ---------------------------------------------------------------------- */

	React.useEffect(() => {
		const persistence = options.persistence;
		if (!persistence?.subscribe) return;

		return persistence.subscribe((snapshot) => {
			if (snapshot) {
				applyViewState(snapshot);
			}
		});
	}, [options.persistence, applyViewState]);

	// Hydrate persisted state or default saved view from localStorage on client mount
	const hasHydratedViewsRef = React.useRef(false);
	React.useEffect(() => {
		if (hasHydratedViewsRef.current) return;
		hasHydratedViewsRef.current = true;

		if (
			!resolvedConfig.views.enabled ||
			!resolvedConfig.views.persistCurrentState ||
			options.persistence
		) {
			return;
		}

		const storageKey = resolvedConfig.views.storageKey;
		const savedState =
			createLocalStoragePersistenceAdapter(storageKey).read();

		if (savedState) {
			applyViewState(savedState);
			return;
		}

		const savedViews = loadSavedViews(
			storageKey,
			resolvedConfig.views.defaultViews,
		);
		const defaultView = savedViews.find((v) => v.isDefault);
		if (defaultView) {
			applyViewState(defaultView.state);
			persistActiveViewId(storageKey, defaultView.id);
		}
	}, [
		resolvedConfig.views.enabled,
		resolvedConfig.views.persistCurrentState,
		resolvedConfig.views.storageKey,
		resolvedConfig.views.defaultViews,
		options.persistence,
		applyViewState,
	]);

	// Notify subscribers when controlled filters or density props change
	const prevExtraSlicesRef = React.useRef({ filters, density });
	React.useEffect(() => {
		if (
			prevExtraSlicesRef.current.filters !== filters ||
			prevExtraSlicesRef.current.density !== density
		) {
			prevExtraSlicesRef.current = { filters, density };
			notifyExtraStoreListeners();
		}
	}, [filters, density, notifyExtraStoreListeners]);

	/* ---------------------------------------------------------------------- */
	/* 10. Unified Reactive Store for `useDataTableSelector`                  */
	/* ---------------------------------------------------------------------- */

	const cachedSnapshotRef = React.useRef<{
		base: TableState<DataTableFeatures> | null;
		filters: FilterGroup | null;
		density: DataTableDensity | null;
		merged: DataTableState | null;
	}>({
		base: null,
		filters: null,
		density: null,
		merged: null,
	});

	const dataTableStore = React.useMemo<DataTableStateStore>(
		() => ({
			get: () => {
				const base = tanstackTableRef.current?.store.get();
				if (!base) {
					throw new Error(
						"DataTableStore accessed before initialization.",
					);
				}
				const currentFilters = filtersRef.current;
				const currentDensity = densityRef.current;
				const cached = cachedSnapshotRef.current;

				if (
					cached.merged !== null &&
					cached.base === base &&
					cached.filters === currentFilters &&
					cached.density === currentDensity
				) {
					return cached.merged;
				}

				const merged = buildFullState(
					base,
					currentFilters,
					currentDensity,
				);
				cached.base = base;
				cached.filters = currentFilters;
				cached.density = currentDensity;
				cached.merged = merged;
				return merged;
			},
			subscribe: (listener) => {
				const emit = () => {
					listener(dataTableStore.get());
				};
				const baseSub = tanstackTableRef.current?.store.subscribe(emit);
				extraStoreListenersRef.current.add(emit);

				return {
					unsubscribe: () => {
						baseSub?.unsubscribe();
						extraStoreListenersRef.current.delete(emit);
					},
				};
			},
		}),
		[],
	);

	/* ---------------------------------------------------------------------- */
	/* 11. Compose Returned DataTableInstance                                 */
	/* ---------------------------------------------------------------------- */

	const fullState = React.useMemo<DataTableState>(
		() => buildFullState(tanstackTable.state, filters, density),
		[tanstackTable.state, filters, density],
	);

	return React.useMemo<DataTableInstance<TData>>(
		() => ({
			...tanstackTable,
			state: fullState,
			dataTableStore,
			config: resolvedConfig,
			getFilters,
			setFilters,
			resetFilters,
			getDensity,
			setDensity,
			getQueryState,
			getViewState,
			applyViewState,
			resetAll,
		}),
		[
			tanstackTable,
			fullState,
			dataTableStore,
			resolvedConfig,
			getFilters,
			setFilters,
			resetFilters,
			getDensity,
			setDensity,
			getQueryState,
			getViewState,
			applyViewState,
			resetAll,
		],
	);
}
