"use client";

import type { Column, RowData } from "@tanstack/react-table";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import {
	PopoverContent,
	PopoverRoot,
	PopoverTrigger,
} from "@craftdotui/baseui/components/popover";
import { useDataTableSelector, useOptionalDataTableContext } from "./context";
import { SYSTEM_COLUMN_IDS } from "./system-columns";
import type {
	DataTableColumnMeta,
	DataTableFeatures,
	DataTableInstance,
} from "./types";

const SYSTEM_COLUMN_ID_SET = new Set<string>(Object.values(SYSTEM_COLUMN_IDS));

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getColumnLabel<TData extends RowData>(
	column: Column<DataTableFeatures, TData, unknown>,
): string {
	const meta = column.columnDef.meta as
		| DataTableColumnMeta<TData>
		| undefined;
	if (meta?.label) return meta.label;
	if (typeof column.columnDef.header === "string") {
		return column.columnDef.header;
	}
	return column.id;
}

/* -------------------------------------------------------------------------- */
/* DataTableColumnVisibilityControl                                           */
/* -------------------------------------------------------------------------- */

export interface DataTableColumnVisibilityControlProps<
	TData extends RowData = RowData,
> {
	/** Optional explicit table instance; defaults to `useOptionalDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Trigger button label. Defaults to `"Columns"`. */
	label?: string;
	/** Additional class name for the trigger button. */
	className?: string;
	/** Popover alignment relative to the trigger. Defaults to `"end"`. */
	align?: "start" | "center" | "end";
}

/**
 * Built-in toolbar popover control for toggling the visibility of all hideable
 * leaf columns in one place. Keeps hidden columns accessible so users can
 * restore them without refreshing.
 */
export function DataTableColumnVisibilityControl<
	TData extends RowData = RowData,
>({
	table: explicitTable,
	label = "Columns",
	className,
	align = "end",
}: DataTableColumnVisibilityControlProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"DataTableColumnVisibilityControl must be used within a <DataTableProvider> or given an explicit `table` prop.",
		);
	}

	const columnVisibility = useDataTableSelector(
		(state) => state.columnVisibility,
		table,
	);

	if (!table.config.columnVisibility.enabled) {
		return null;
	}

	const hideableColumns = table
		.getAllLeafColumns()
		.filter(
			(column) =>
				column.getCanHide() && !SYSTEM_COLUMN_ID_SET.has(column.id),
		);

	if (hideableColumns.length === 0) {
		return null;
	}

	const hasHiddenColumns = hideableColumns.some(
		(column) => columnVisibility[column.id] === false,
	);

	return (
		<PopoverRoot>
			<PopoverTrigger
				render={
					<Button
						type="button"
						variant="outline"
						size="sm"
						aria-label={label}
						data-slot="data-table-column-visibility-trigger"
						className={cn("shrink-0 gap-1.5", className)}
					/>
				}
			>
				<span>{label}</span>
				<ChevronDownIcon className="size-3.5 text-muted-foreground" />
			</PopoverTrigger>

			<PopoverContent
				hasArrow={false}
				positionerProps={{ align, sideOffset: 6 }}
				data-slot="data-table-column-visibility-content"
				className="w-44 space-y-0 p-1.5"
			>
				<div className="max-h-64 space-y-0.5 overflow-y-auto">
					{hideableColumns.map((column) => {
						const isVisible = columnVisibility[column.id] !== false;
						const columnLabel = getColumnLabel(column);
						return (
							<Button
								key={column.id}
								type="button"
								variant="ghost"
								size="sm"
								aria-pressed={isVisible}
								onClick={() =>
									column.toggleVisibility(!isVisible)
								}
								className="w-full justify-between gap-2 px-2 font-normal"
							>
								<span className="truncate">{columnLabel}</span>
								{isVisible && (
									<CheckIcon className="size-4 shrink-0 text-foreground" />
								)}
							</Button>
						);
					})}
				</div>

				{hasHiddenColumns && (
					<div className="mt-1 border-t border-border pt-1">
						<Button
							type="button"
							size="sm"
							variant="outline"
							onClick={() => table.setColumnVisibility({})}
							className="w-full text-muted-foreground hover:text-foreground"
						>
							Show all
						</Button>
					</div>
				)}
			</PopoverContent>
		</PopoverRoot>
	);
}
