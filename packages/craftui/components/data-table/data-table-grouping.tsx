"use client";

import * as React from "react";
import type { Column, RowData } from "@tanstack/react-table";
import {
	CheckIcon,
	ChevronsDownUpIcon,
	ChevronsUpDownIcon,
	LayersIcon,
	XIcon,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import {
	PopoverContent,
	PopoverRoot,
	PopoverTrigger,
} from "@craftdotui/baseui/components/popover";
import { Separator } from "@craftdotui/baseui/components/separator";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	collapseAllGroups,
	expandAllGroups,
	getGroupableColumns,
	toggleColumnGrouping,
} from "./aggregations";
import { useDataTableSelector, useOptionalDataTableContext } from "./context";
import type {
	DataTableColumnMeta,
	DataTableFeatures,
	DataTableInstance,
} from "./types";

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
/* DataTableGroupingControl                                                   */
/* -------------------------------------------------------------------------- */

export interface DataTableGroupingControlProps<
	TData extends RowData = RowData,
> {
	/** Optional explicit table instance; defaults to `useDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Trigger button label. Defaults to `"Group by"`. */
	label?: string;
	/** Additional class name for the trigger button. */
	className?: string;
	/** Popover alignment relative to the trigger. Defaults to `"start"`. */
	align?: "start" | "center" | "end";
}

export function DataTableGroupingControl<TData extends RowData = RowData>({
	table: explicitTable,
	label = "Group by",
	className,
	align = "start",
}: DataTableGroupingControlProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"DataTableGroupingControl must be used within a <DataTableProvider> or given an explicit `table`.",
		);
	}

	const { grouping, expanded } = useDataTableSelector(
		(state) => ({
			grouping: state.grouping,
			expanded: state.expanded,
		}),
		table,
	);

	const groupableColumns = getGroupableColumns(table);
	const isGrouped = grouping.length > 0;
	const isAllExpanded = expanded === true;

	const getLabelById = React.useCallback(
		(columnId: string) => {
			const column = table.getColumn(columnId);
			return column ? getColumnLabel(column) : columnId;
		},
		[table],
	);

	return (
		<PopoverRoot>
			<PopoverTrigger
				render={
					<Button
						type="button"
						variant="outline"
						size="sm"
						data-slot="data-table-grouping-trigger"
						className={cn(
							"gap-1.5",
							!isGrouped && "border-dashed",
							className,
						)}
					/>
				}
			>
				<LayersIcon className="size-3.5 text-muted-foreground" />
				<span>{label}</span>
				{isGrouped && (
					<>
						<Separator
							orientation="vertical"
							className="h-3.5 data-[orientation=vertical]:mx-0.5"
						/>
						<div className="flex items-center gap-1">
							{grouping.length > 2 ? (
								<Badge
									variant="secondary"
									size="sm"
									className="border-border"
								>
									{grouping.length} levels
								</Badge>
							) : (
								grouping.map((colId) => (
									<Badge
										key={colId}
										variant="secondary"
										size="sm"
										className="border-border"
									>
										{getLabelById(colId)}
									</Badge>
								))
							)}
						</div>
					</>
				)}
			</PopoverTrigger>

			<PopoverContent
				hasArrow={false}
				positionerProps={{ align, sideOffset: 6 }}
				data-slot="data-table-grouping-content"
				className="w-60 p-0"
			>
				<div className="flex items-center justify-between border-b border-border px-2.5 py-2 text-xs font-medium">
					<span>Group rows by</span>
					{isGrouped && (
						<button
							type="button"
							onClick={() => table.setGrouping([])}
							className="inline-flex cursor-pointer items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
						>
							<XIcon className="size-3" />
							Clear
						</button>
					)}
				</div>

				<div className="max-h-60 space-y-0.5 overflow-y-auto p-1.5">
					{groupableColumns.length === 0 ? (
						<p className="py-4 text-center text-xs text-muted-foreground">
							No groupable columns.
						</p>
					) : (
						groupableColumns.map((column) => {
							const groupIndex = grouping.indexOf(column.id);
							const checked = groupIndex !== -1;
							const colLabel = getColumnLabel(column);

							return (
								<button
									key={column.id}
									type="button"
									aria-pressed={checked}
									onClick={() =>
										toggleColumnGrouping(table, column.id)
									}
									className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted"
								>
									<span className="flex-1 truncate text-left">
										{colLabel}
									</span>
									{checked && (
										<span className="inline-flex shrink-0 items-center gap-1.5">
											{grouping.length > 1 && (
												<Badge
													variant="secondary"
													size="sm"
													className="border-border"
													aria-label={`Group level ${groupIndex + 1}`}
												>
													{groupIndex + 1}
												</Badge>
											)}
											<CheckIcon className="size-3.5 text-foreground" />
										</span>
									)}
								</button>
							);
						})
					)}
				</div>

				{isGrouped && (
					<div className="grid grid-cols-2 gap-1.5 border-t border-border p-1.5">
						<Button
							type="button"
							variant="ghost"
							size="xs"
							disabled={isAllExpanded}
							onClick={() => expandAllGroups(table)}
							className="justify-center gap-1 text-xs"
						>
							<ChevronsUpDownIcon className="size-3.5" />
							Expand all
						</Button>
						<Button
							type="button"
							variant="ghost"
							size="xs"
							onClick={() => collapseAllGroups(table)}
							className="justify-center gap-1 text-xs"
						>
							<ChevronsDownUpIcon className="size-3.5" />
							Collapse all
						</Button>
					</div>
				)}
			</PopoverContent>
		</PopoverRoot>
	);
}
