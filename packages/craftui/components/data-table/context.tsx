"use client";

import * as React from "react";
import type { RowData } from "@tanstack/react-table";
import { isFilterGroup } from "./persistence";
import type {
	DataTableInstance,
	DataTableState,
	FilterGroup,
	FilterRule,
} from "./types";
import { shallowEqual } from "./utils";

/* -------------------------------------------------------------------------- */
/* Internal Context                                                           */
/* -------------------------------------------------------------------------- */

// Internal erased context; public hooks narrow `TData` cleanly without leaking `any`.
const DataTableContext = React.createContext<DataTableInstance<RowData> | null>(
	null,
);

/* -------------------------------------------------------------------------- */
/* DataTableProvider                                                          */
/* -------------------------------------------------------------------------- */

export interface DataTableProviderProps<TData extends RowData> {
	table: DataTableInstance<TData>;
	children: React.ReactNode;
}

export function DataTableProvider<TData extends RowData>({
	table,
	children,
}: DataTableProviderProps<TData>) {
	return (
		<DataTableContext.Provider
			value={table as unknown as DataTableInstance<RowData>}
		>
			{children}
		</DataTableContext.Provider>
	);
}

/* -------------------------------------------------------------------------- */
/* useDataTableContext                                                        */
/* -------------------------------------------------------------------------- */

export function useDataTableContext<
	TData extends RowData = RowData,
>(): DataTableInstance<TData> {
	const context = React.useContext(DataTableContext);
	if (!context) {
		throw new Error(
			"useDataTableContext must be used within a <DataTableProvider> or <DataTable>.",
		);
	}
	return context as DataTableInstance<TData>;
}

/**
 * Optional variant of `useDataTableContext` for primitives that support both
 * context consumption and an explicit `table` prop.
 */
export function useOptionalDataTableContext<
	TData extends RowData = RowData,
>(): DataTableInstance<TData> | null {
	return React.useContext(
		DataTableContext,
	) as DataTableInstance<TData> | null;
}

/* -------------------------------------------------------------------------- */
/* useDataTableSelector                                                       */
/* -------------------------------------------------------------------------- */

/**
 * Fine-grained TanStack Store subscription hook for `DataTableState`.
 *
 * Uses `useSyncExternalStore` over `table.dataTableStore` with shallow equality
 * comparison so leaf components only re-render when their selected slice changes.
 */
export function useDataTableSelector<
	TSelected,
	TData extends RowData = RowData,
>(
	selector: (state: DataTableState) => TSelected,
	explicitTable?: DataTableInstance<TData>,
): TSelected {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"useDataTableSelector must be used within a <DataTableProvider> or given an explicit `table`.",
		);
	}

	const selectorRef = React.useRef(selector);
	selectorRef.current = selector;

	const cacheRef = React.useRef<{ hasValue: boolean; value: TSelected }>({
		hasValue: false,
		value: undefined as TSelected,
	});

	const subscribe = React.useCallback(
		(onStoreChange: () => void) => {
			const subscription = table.dataTableStore.subscribe(onStoreChange);
			return () => {
				subscription.unsubscribe();
			};
		},
		[table.dataTableStore],
	);

	const getSnapshot = React.useCallback((): TSelected => {
		const nextSelected = selectorRef.current(table.dataTableStore.get());
		if (
			cacheRef.current.hasValue &&
			shallowEqual(cacheRef.current.value, nextSelected)
		) {
			return cacheRef.current.value;
		}
		cacheRef.current = { hasValue: true, value: nextSelected };
		return nextSelected;
	}, [table.dataTableStore]);

	return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/* -------------------------------------------------------------------------- */
/* useDataTableFilters                                                        */
/* -------------------------------------------------------------------------- */

function removeRuleRecursive(group: FilterGroup, ruleId: string): FilterGroup {
	let changed = false;
	const nextRules: Array<FilterRule | FilterGroup> = [];

	for (const node of group.rules) {
		if (node.id === ruleId) {
			changed = true;
			continue;
		}
		if (isFilterGroup(node)) {
			const updatedChild = removeRuleRecursive(node, ruleId);
			if (updatedChild !== node) changed = true;
			nextRules.push(updatedChild);
		} else {
			nextRules.push(node);
		}
	}

	return changed ? { ...group, rules: nextRules } : group;
}

/**
 * Counts rules in the root `FilterGroup` that cannot be represented as simple
 * top-level `AND` single-column pills (ADR-008).
 */
function countComplexRules(group: FilterGroup): number {
	if (group.rules.length === 0) return 0;

	if (group.joinOperator === "or") {
		return group.rules.length;
	}

	let complexCount = 0;
	const seenColumns = new Set<string>();

	for (const node of group.rules) {
		if (isFilterGroup(node)) {
			complexCount += 1;
		} else if (seenColumns.has(node.columnId)) {
			complexCount += 1;
		} else {
			seenColumns.add(node.columnId);
		}
	}

	return complexCount;
}

function generateRuleId(columnId: string): string {
	return `rule-${columnId}-${Math.random().toString(36).slice(2, 9)}`;
}

export interface UseDataTableFiltersResult {
	filterGroup: FilterGroup;
	setFilterGroup: (
		next: FilterGroup | ((prev: FilterGroup) => FilterGroup),
	) => void;
	upsertSimpleRule: (
		columnId: string,
		rule: Omit<FilterRule, "id"> | null,
	) => void;
	removeRule: (ruleId: string) => void;
	resetFilters: () => void;
	complexRuleCount: number;
}

/**
 * Core filter state accessor operating on the unified `FilterGroup` AST
 * (ADR-003, ADR-008).
 */
export function useDataTableFilters<TData extends RowData = RowData>(
	explicitTable?: DataTableInstance<TData>,
): UseDataTableFiltersResult {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"useDataTableFilters must be used within a <DataTableProvider> or given an explicit `table`.",
		);
	}

	const filterGroup = useDataTableSelector((state) => state.filters, table);

	const setFilterGroup = React.useCallback(
		(next: FilterGroup | ((prev: FilterGroup) => FilterGroup)) => {
			table.setFilters(next);
		},
		[table],
	);

	const upsertSimpleRule = React.useCallback(
		(columnId: string, rule: Omit<FilterRule, "id"> | null) => {
			table.setFilters((prev) => {
				const existingIndex = prev.rules.findIndex(
					(node) =>
						!isFilterGroup(node) && node.columnId === columnId,
				);

				if (rule === null) {
					if (existingIndex === -1) return prev;
					return {
						...prev,
						rules: prev.rules.filter(
							(_, idx) => idx !== existingIndex,
						),
					};
				}

				if (existingIndex !== -1) {
					const existing = prev.rules[existingIndex] as FilterRule;
					const nextRules = [...prev.rules];
					nextRules[existingIndex] = { ...rule, id: existing.id };
					return { ...prev, rules: nextRules };
				}

				return {
					...prev,
					rules: [
						...prev.rules,
						{ ...rule, id: generateRuleId(columnId) },
					],
				};
			});
		},
		[table],
	);

	const removeRule = React.useCallback(
		(ruleId: string) => {
			table.setFilters((prev) => removeRuleRecursive(prev, ruleId));
		},
		[table],
	);

	const resetFilters = React.useCallback(() => {
		table.resetFilters();
	}, [table]);

	const complexRuleCount = React.useMemo(
		() => countComplexRules(filterGroup),
		[filterGroup],
	);

	return React.useMemo(
		() => ({
			filterGroup,
			setFilterGroup,
			upsertSimpleRule,
			removeRule,
			resetFilters,
			complexRuleCount,
		}),
		[
			filterGroup,
			setFilterGroup,
			upsertSimpleRule,
			removeRule,
			resetFilters,
			complexRuleCount,
		],
	);
}
