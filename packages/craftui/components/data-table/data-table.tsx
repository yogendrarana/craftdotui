"use client";

import * as React from "react";
import type { Row, RowData } from "@tanstack/react-table";
import { cn } from "cn";
import { DataTableProvider } from "./context";
import { DataTableBulkActions } from "./data-table-bulk-actions";
import { DataTableColumnHeader } from "./data-table-column-header";
import { DataTableContent } from "./data-table-content";
import { DataTableRowDensityControl } from "./data-table-row-density-control";
import { DataTableViewsControl } from "./data-table-views-control";
import { DataTableGlobalSearch } from "./data-table-global-search";
import { DataTableGroupingControl } from "./data-table-grouping";
import { DataTablePagination } from "./data-table-pagination";
import { DataTableRowActions } from "./data-table-row-actions";
import { DataTablePlainFilters } from "./data-table-plain-filters";
import {
	DataTableEmptyState,
	DataTableErrorState,
	DataTableLoadingState,
} from "./data-table-states";
import { DataTableToolbar } from "./data-table-toolbar";
import {
	injectSystemColumns,
	resolveSystemColumnConfig,
} from "./system-columns";
import type {
	DataTableComponentOverrides,
	DataTableFeatures,
	DataTableSlots,
	UseDataTableOptions,
} from "./types";
import { useDataTable } from "./use-data-table";

/* -------------------------------------------------------------------------- */
/* DataTableRoot (Dual-Mode Facade, ADR-012)                                  */
/* -------------------------------------------------------------------------- */

export interface DataTableProps<TData extends RowData>
	extends UseDataTableOptions<TData> {
	/**
	 * When omitted, `<DataTable />` auto-renders the default layout
	 * (`DataTableToolbar`, `DataTableContent`, `DataTablePagination`, and
	 * `DataTableBulkActions` when row selection is enabled).
	 * When provided, `<DataTable>` initializes `useDataTable`, wraps `children`
	 * in `<DataTableProvider>`, and renders only what the caller composes.
	 */
	children?: React.ReactNode;
	className?: string;
	tableClassName?: string;
	containerClassName?: string;
	loading?: boolean;
	error?: Error | null;
	onRetry?: () => void;
	onRowClick?: (
		row: Row<DataTableFeatures, TData>,
		event: React.MouseEvent<HTMLTableRowElement>,
	) => void;
	slots?: DataTableSlots<TData>;
	components?: DataTableComponentOverrides<TData>;
	emptyMessage?: React.ReactNode;
}

function DataTableRoot<TData extends RowData>({
	children,
	className,
	tableClassName,
	containerClassName,
	loading,
	error,
	onRetry,
	onRowClick,
	slots,
	components,
	emptyMessage,
	columns,
	enableRowSelection,
	enableRowExpansion,
	tableOptions: passthroughTableOptions,
	...restTableOptions
}: DataTableProps<TData>) {
	const systemColumnConfig = React.useMemo(
		() => resolveSystemColumnConfig(enableRowSelection, enableRowExpansion),
		[enableRowSelection, enableRowExpansion],
	);

	const resolvedColumns = React.useMemo(
		() => injectSystemColumns(columns, systemColumnConfig, slots),
		[columns, systemColumnConfig, slots],
	);

	const resolvedTableOptions = React.useMemo(() => {
		if (
			!slots?.renderSubComponent ||
			passthroughTableOptions?.getRowCanExpand
		) {
			return passthroughTableOptions;
		}
		return {
			...passthroughTableOptions,
			getRowCanExpand: () => true,
		};
	}, [passthroughTableOptions, slots?.renderSubComponent]);

	const table = useDataTable<TData>({
		...restTableOptions,
		columns: resolvedColumns,
		enableRowSelection,
		enableRowExpansion,
		tableOptions: resolvedTableOptions,
	});

	// Pattern B: Inline Compound Composition (children provided)
	if (children !== undefined) {
		return (
			<DataTableProvider table={table}>
				<div
					data-slot="data-table"
					className={cn("flex w-full flex-col gap-4", className)}
				>
					{children}
				</div>
			</DataTableProvider>
		);
	}

	// Pattern A: Auto-Facade Mode (no children)
	return (
		<DataTableProvider table={table}>
			<div
				data-slot="data-table"
				className={cn("flex w-full flex-col gap-4", className)}
			>
				<DataTableToolbar table={table} slots={slots} />

				<DataTableContent
					table={table}
					loading={loading}
					error={error}
					onRetry={onRetry}
					onRowClick={onRowClick}
					slots={slots}
					components={components}
					tableClassName={tableClassName}
					containerClassName={containerClassName}
					emptyMessage={emptyMessage}
				/>

				{table.config.pagination.enabled && (
					<DataTablePagination table={table} />
				)}

				{table.config.rowSelection.enabled && (
					<DataTableBulkActions table={table} slots={slots} />
				)}
			</div>
		</DataTableProvider>
	);
}

/* -------------------------------------------------------------------------- */
/* Compound Export                                                            */
/* -------------------------------------------------------------------------- */

export const DataTable = Object.assign(DataTableRoot, {
	Root: DataTableRoot,
	Provider: DataTableProvider,
	Toolbar: DataTableToolbar,
	GlobalSearch: DataTableGlobalSearch,
	PlainFilters: DataTablePlainFilters,
	Content: DataTableContent,
	ColumnHeader: DataTableColumnHeader,
	Pagination: DataTablePagination,
	BulkActions: DataTableBulkActions,
	RowActions: DataTableRowActions,
	GroupingControl: DataTableGroupingControl,
	RowDensityControl: DataTableRowDensityControl,
	ViewsControl: DataTableViewsControl,
	LoadingState: DataTableLoadingState,
	EmptyState: DataTableEmptyState,
	ErrorState: DataTableErrorState,
});

export { DataTableRoot };
