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
		<div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
			<section
				aria-label="Bulk actions"
				data-slot="data-table-bulk-actions"
				className={cn(
					"pointer-events-auto flex w-fit max-w-full origin-bottom items-center gap-2 whitespace-nowrap rounded-lg border border-border bg-background/95 p-1.5 text-sm shadow-lg backdrop-blur-sm",
					"transition-[transform,opacity] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]",
					"starting:translate-y-4 starting:scale-95 starting:opacity-0",
					className,
				)}
				{...props}
			>
				<div className="inline-flex h-7 items-center rounded-md border border-border bg-background pl-2.5 pr-1 text-xs font-medium text-foreground">
					<span>{selectedCount} selected</span>
					<Separator
						orientation="vertical"
						className="h-3.5 data-[orientation=vertical]:mx-1.5"
					/>
					<Button
						variant="ghost"
						size="icon-xs"
						onClick={clearSelection}
						aria-label="Clear selection"
						className="size-5 text-muted-foreground hover:text-foreground"
					>
						<XIcon aria-hidden="true" className="size-3.5" />
					</Button>
				</div>

				{(showSelectPage || showSelectAll) && (
					<>
						<Separator
							orientation="vertical"
							className="h-4 data-[orientation=vertical]:mx-0.5"
						/>
						<div className="flex items-center gap-1.5">
							{showSelectPage && (
								<Button
									variant="outline"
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
									variant="outline"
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
						<Separator
							orientation="vertical"
							className="h-4 data-[orientation=vertical]:mx-0.5"
						/>
						<div className="flex items-center gap-1.5">
							{slots?.renderBulkActions?.({
								selectedRows,
								clearSelection,
							})}
							{children}
						</div>
					</>
				)}
			</section>
		</div>
	);
}
