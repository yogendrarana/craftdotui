"use client";

import type * as React from "react";
import type { RowData } from "@tanstack/react-table";
import { cn } from "cn";
import { useOptionalDataTableContext } from "./context";
import { DataTableColumnVisibilityControl } from "./data-table-column-visibility-control";
import { DataTableRowDensityControl } from "./data-table-row-density-control";
import { DataTableViewsControl } from "./data-table-views-control";
import { DataTableGlobalSearch } from "./data-table-global-search";
import { DataTablePlainFilters } from "./data-table-plain-filters";
import type {
	DataTableColumnMeta,
	DataTableInstance,
	DataTableSlots,
} from "./types";

/* -------------------------------------------------------------------------- */
/* DataTableToolbar                                                           */
/* -------------------------------------------------------------------------- */

export interface DataTableToolbarProps<TData extends RowData = RowData> {
	table?: DataTableInstance<TData>;
	slots?: Pick<DataTableSlots<TData>, "toolbarStart" | "toolbarEnd">;
	children?: React.ReactNode;
	className?: string;
}

/**
 * Composable toolbar container. When `children` are provided, renders them
 * directly; otherwise auto-composes `slots.toolbarStart`, `DataTableGlobalSearch`,
 * `DataTablePlainFilters`, and `slots.toolbarEnd` based on table config.
 */
export function DataTableToolbar<TData extends RowData = RowData>({
	table: explicitTable,
	slots,
	children,
	className,
}: DataTableToolbarProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (children !== undefined) {
		return (
			<div
				data-slot="data-table-toolbar"
				className={cn(
					"flex flex-wrap items-center justify-between gap-2",
					className,
				)}
			>
				{children}
			</div>
		);
	}

	if (!table) {
		throw new Error(
			"DataTableToolbar must be used within a <DataTableProvider> or given an explicit `table` prop.",
		);
	}

	const showGlobalSearch = table.config.globalSearch.enabled;
	const hasFilterableColumns = table.getAllLeafColumns().some((col) => {
		const meta = col.columnDef.meta as
			| DataTableColumnMeta<TData>
			| undefined;
		return Boolean(meta?.filterVariant) && col.getCanFilter();
	});
	const showPlainFilters =
		table.config.filtering.enabled &&
		table.config.filtering.showPlainFilters &&
		(hasFilterableColumns ||
			table.config.filtering.presets.length > 0 ||
			table.state.filters.rules.length > 0);

	const showColumnVisibilityControl =
		table.config.columnVisibility.enabled &&
		table.config.columnVisibility.showControl;
	const showRowDensityControl = table.config.rowDensity.enabled;
	const showViewsControl = table.config.views.enabled;

	const hasAnyContent =
		Boolean(slots?.toolbarStart) ||
		Boolean(slots?.toolbarEnd) ||
		showGlobalSearch ||
		showPlainFilters ||
		showColumnVisibilityControl ||
		showViewsControl ||
		showRowDensityControl;

	if (!hasAnyContent) {
		return null;
	}

	return (
		<div
			data-slot="data-table-toolbar"
			className={cn(
				"flex flex-wrap items-center justify-between gap-2",
				className,
			)}
		>
			<div className="flex flex-wrap items-center gap-2">
				{slots?.toolbarStart}
				{showGlobalSearch && <DataTableGlobalSearch table={table} />}
				{showPlainFilters && <DataTablePlainFilters table={table} />}
			</div>
			{(slots?.toolbarEnd ||
				showColumnVisibilityControl ||
				showViewsControl ||
				showRowDensityControl) && (
				<div className="flex flex-wrap items-center gap-2">
					{slots?.toolbarEnd}
					{showViewsControl && (
						<DataTableViewsControl table={table} />
					)}
					{showColumnVisibilityControl && (
						<DataTableColumnVisibilityControl table={table} />
					)}
					{showRowDensityControl && (
						<DataTableRowDensityControl table={table} />
					)}
				</div>
			)}
		</div>
	);
}
