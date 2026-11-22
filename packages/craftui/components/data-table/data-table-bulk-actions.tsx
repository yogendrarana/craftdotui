"use client";

import type * as React from "react";
import { XIcon } from "lucide-react";
import type { RowData } from "@tanstack/react-table";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { Separator } from "@craftdotui/baseui/components/separator";
import { useDataTableSelector, useOptionalDataTableContext } from "./context";
import type { DataTableInstance, DataTableSlots } from "./types";

/* -------------------------------------------------------------------------- */
/* DataTableBulkActions                                                       */
/* -------------------------------------------------------------------------- */

export interface DataTableBulkActionsProps<TData extends RowData = RowData>
	extends React.HTMLAttributes<HTMLDivElement> {
	/** Optional explicit table instance; defaults to `useDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Standardized slots (`renderBulkActions`). */
	slots?: DataTableSlots<TData>;
}

export function DataTableBulkActions<TData extends RowData = RowData>({
	table: explicitTable,
	slots,
	children,
	className,
	...props
}: DataTableBulkActionsProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;
	if (!table) {
		throw new Error(
			"DataTableBulkActions must be used within a <DataTableProvider> or receive an explicit `table` prop.",
		);
	}

	const rowSelection = useDataTableSelector((s) => s.rowSelection, table);
	const selectedCount = Object.values(rowSelection ?? {}).filter(
		Boolean,
	).length;

	if (selectedCount === 0) {
		return null;
	}

	const selectedRows = table.getSelectedRowModel().rows;
	const clearSelection = () => table.resetRowSelection(true);

	const canSelectAll =
		table.config.rowSelection.mode === "multi" &&
		table.config.rowSelection.enableSelectAll;

	const isAllPageSelected = table.getIsAllPageRowsSelected();
	const isAllRowsSelected = table.getIsAllRowsSelected();
	const currentPageRowCount = table.getRowModel().rows.length;
	const totalFilteredCount = table.getFilteredRowModel().rows.length;

	const showSelectPage =
		canSelectAll && !isAllPageSelected && currentPageRowCount > 0;
	const showSelectAll =
		canSelectAll &&
		!isAllRowsSelected &&
		totalFilteredCount > selectedCount;

	return (
		<section
			aria-label="Bulk actions"
			data-slot="data-table-bulk-actions"
			className={cn(
				"sticky bottom-4 z-30 mx-auto flex w-fit max-w-full flex-wrap items-center gap-2 rounded-lg border border-border bg-background/95 px-3 py-2 text-sm shadow-lg backdrop-blur-sm",
				className,
			)}
			{...props}
		>
			<span className="font-medium text-foreground">
				{selectedCount} {selectedCount === 1 ? "row" : "rows"} selected
			</span>

			{(showSelectPage || showSelectAll) && (
				<>
					<Separator orientation="vertical" className="h-4" />
					<div className="flex items-center gap-1">
						{showSelectPage && (
							<Button
								variant="ghost"
								size="xs"
								onClick={() =>
									table.toggleAllPageRowsSelected(true)
								}
							>
								Select page
							</Button>
						)}
						{showSelectAll && (
							<Button
								variant="ghost"
								size="xs"
								onClick={() =>
									table.toggleAllRowsSelected(true)
								}
							>
								Select all ({totalFilteredCount})
							</Button>
						)}
					</div>
				</>
			)}

			{(slots?.renderBulkActions || children) && (
				<>
					<Separator orientation="vertical" className="h-4" />
					<div className="flex items-center gap-1.5">
						{slots?.renderBulkActions?.({
							selectedRows,
							clearSelection,
						})}
						{children}
					</div>
				</>
			)}

			<Separator orientation="vertical" className="h-4" />

			<Button
				variant="ghost"
				size="xs"
				onClick={clearSelection}
				aria-label="Clear selection"
			>
				<XIcon aria-hidden="true" className="size-3.5" />
				<span>Clear</span>
			</Button>
		</section>
	);
}
