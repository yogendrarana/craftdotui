"use client";

import * as React from "react";
import type { Column, RowData } from "@tanstack/react-table";
import {
	ChevronsDownUpIcon,
	ChevronsUpDownIcon,
	LayersIcon,
	XIcon,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import {
	CheckboxIndicator,
	CheckboxRoot,
} from "@craftdotui/baseui/components/checkbox";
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
							"h-8 gap-1.5",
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
							className="mx-0.5 h-4"
						/>
						<div className="flex items-center gap-1">
							{grouping.length > 2 ? (
								<Badge variant="secondary" size="sm">
									{grouping.length} levels
								</Badge>
							) : (
								grouping.map((colId) => (
									<Badge
										key={colId}
										variant="secondary"
										size="sm"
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
				className="w-64 p-2.5 space-y-2"
			>
				<div className="flex items-center justify-between px-1 text-xs font-medium">
					<span>Group rows by</span>
					{isGrouped && (
						<button
							type="button"
							onClick={() => table.setGrouping([])}
							className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
						>
							<XIcon className="size-3" />
							Clear
						</button>
					)}
				</div>

				<div className="max-h-60 overflow-y-auto space-y-0.5">
					{groupableColumns.length === 0 ? (
						<p className="py-4 text-center text-xs text-muted-foreground">
							No groupable columns.
						</p>
					) : (
						groupableColumns.map((column) => {
							const groupIndex = grouping.indexOf(column.id);
							const checked = groupIndex !== -1;
							const colLabel = getColumnLabel(column);
							const checkboxId = `group-col-${column.id}`;

							return (
								<div
									key={column.id}
									className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-xs hover:bg-accent hover:text-accent-foreground"
								>
									<CheckboxRoot
										id={checkboxId}
										checked={checked}
										onCheckedChange={() =>
											toggleColumnGrouping(
												table,
												column.id,
											)
										}
									>
										<CheckboxIndicator />
									</CheckboxRoot>
									<label
										htmlFor={checkboxId}
										className="flex flex-1 cursor-pointer items-center justify-between gap-2 truncate"
									>
										<span className="truncate">
											{colLabel}
										</span>
										{checked && (
											<Badge
												variant="secondary"
												size="sm"
												aria-label={`Group level ${groupIndex + 1}`}
											>
												{groupIndex + 1}
											</Badge>
										)}
									</label>
								</div>
							);
						})
					)}
				</div>

				{isGrouped && (
					<>
						<Separator />
						<div className="grid grid-cols-2 gap-1.5">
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
					</>
				)}
			</PopoverContent>
		</PopoverRoot>
	);
}
