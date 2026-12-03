"use client";

import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import type { ColumnDef, RowData, TableOptions } from "@tanstack/react-table";
import { Button } from "@craftdotui/baseui/components/button";
import { Checkbox } from "@craftdotui/baseui/components/checkbox";
import type {
	DataTableFeatures,
	DataTableSlots,
	FeatureProp,
	RowExpansionFeatureConfig,
	RowSelectionFeatureConfig,
} from "./types";
import { normalizeFeatureConfig } from "./utils";

/* -------------------------------------------------------------------------- */
/* Constants & Config Helpers                                                 */
/* -------------------------------------------------------------------------- */

export const SYSTEM_COLUMN_IDS = {
	SELECT: "_select",
	EXPAND: "_expand",
	ACTIONS: "_actions",
} as const;

export interface SystemColumnsConfig {
	rowSelection: {
		enabled: boolean;
		mode: "single" | "multi";
		enableSelectAll: boolean;
	};
	rowExpansion: {
		enabled: boolean;
	};
}

function resolveRowSelectionConfig<TData extends RowData>(
	enableRowSelection?: FeatureProp<RowSelectionFeatureConfig<TData>>,
): SystemColumnsConfig["rowSelection"] {
	if (!enableRowSelection) {
		return { enabled: false, mode: "multi", enableSelectAll: true };
	}

	if (enableRowSelection === true) {
		return { enabled: true, mode: "multi", enableSelectAll: true };
	}

	if (enableRowSelection.mode === "single") {
		return { enabled: true, mode: "single", enableSelectAll: false };
	}

	return {
		enabled: true,
		mode: "multi",
		enableSelectAll: enableRowSelection.enableSelectAll ?? true,
	};
}

/**
 * Resolves raw `enableRowSelection` and `enableRowExpansion` feature props into
 * the normalized config slice needed by `injectSystemColumns`.
 */
export function resolveSystemColumnConfig<TData extends RowData = RowData>(
	enableRowSelection?: FeatureProp<RowSelectionFeatureConfig<TData>>,
	enableRowExpansion?: FeatureProp<RowExpansionFeatureConfig<TData>>,
): SystemColumnsConfig {
	const rowSelection = resolveRowSelectionConfig(enableRowSelection);

	const rowExpansion = normalizeFeatureConfig(enableRowExpansion, false, {
		getSubRows: undefined as
			| ((row: TData) => TData[] | undefined)
			| undefined,
		expandAllByDefault: false,
	});

	return {
		rowSelection,
		rowExpansion,
	};
}

function hasColumnId<TData extends RowData>(
	columns: ReadonlyArray<ColumnDef<DataTableFeatures, TData, unknown>>,
	targetId: string,
): boolean {
	for (const col of columns) {
		const id =
			col.id ??
			("accessorKey" in col && typeof col.accessorKey === "string"
				? col.accessorKey
				: undefined);
		if (id === targetId) return true;
		if ("columns" in col && Array.isArray(col.columns)) {
			if (
				hasColumnId(
					col.columns as ReadonlyArray<
						ColumnDef<DataTableFeatures, TData, unknown>
					>,
					targetId,
				)
			) {
				return true;
			}
		}
	}
	return false;
}

/* -------------------------------------------------------------------------- */
/* injectSystemColumns                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Automatically injects system display columns (`_select`, `_expand`, `_actions`)
 * based on table feature configuration and slots, without duplicating any
 * column IDs the consumer has already defined manually.
 */
export function injectSystemColumns<TData extends RowData>(
	columns: TableOptions<DataTableFeatures, TData>["columns"],
	config: SystemColumnsConfig,
	slots?: DataTableSlots<TData>,
): TableOptions<DataTableFeatures, TData>["columns"] {
	const existing = columns as ReadonlyArray<
		ColumnDef<DataTableFeatures, TData, unknown>
	>;

	const prepended: Array<ColumnDef<DataTableFeatures, TData, unknown>> = [];
	const appended: Array<ColumnDef<DataTableFeatures, TData, unknown>> = [];

	if (
		config.rowSelection.enabled &&
		!hasColumnId(existing, SYSTEM_COLUMN_IDS.SELECT)
	) {
		const isMulti = config.rowSelection.mode === "multi";
		const enableSelectAll = isMulti && config.rowSelection.enableSelectAll;

		prepended.push({
			id: SYSTEM_COLUMN_IDS.SELECT,
			size: 40,
			minSize: 40,
			maxSize: 48,
			enableSorting: false,
			enableHiding: false,
			enableResizing: false,
			enableGrouping: false,
			meta: {
				label: "Select",
				align: "center",
				exportable: false,
			},
			header: ({ table }) => {
				if (!enableSelectAll) return null;
				const isAllPageSelected = table.getIsAllPageRowsSelected();
				const isSomePageSelected = table.getIsSomePageRowsSelected();
				return (
					<div
						className="flex items-center justify-center"
						data-row-click-ignore=""
					>
						<Checkbox.Root
							checked={isAllPageSelected}
							indeterminate={
								!isAllPageSelected && isSomePageSelected
							}
							onCheckedChange={(checked) =>
								table.toggleAllPageRowsSelected(
									Boolean(checked),
								)
							}
							aria-label="Select all rows on this page"
						>
							<Checkbox.Indicator />
						</Checkbox.Root>
					</div>
				);
			},
			cell: ({ row }) => (
				<div
					className="flex items-center justify-center"
					data-row-click-ignore=""
				>
					<Checkbox.Root
						checked={row.getIsSelected()}
						indeterminate={
							!row.getIsSelected() && row.getIsSomeSelected()
						}
						disabled={!row.getCanSelect()}
						onCheckedChange={(checked) =>
							row.toggleSelected(Boolean(checked))
						}
						aria-label="Select row"
					>
						<Checkbox.Indicator />
					</Checkbox.Root>
				</div>
			),
		});
	}

	if (
		config.rowExpansion.enabled &&
		!hasColumnId(existing, SYSTEM_COLUMN_IDS.EXPAND)
	) {
		prepended.push({
			id: SYSTEM_COLUMN_IDS.EXPAND,
			size: 40,
			minSize: 40,
			maxSize: 64,
			enableSorting: false,
			enableHiding: false,
			enableResizing: false,
			enableGrouping: false,
			meta: {
				label: "Expand",
				align: "center",
				exportable: false,
			},
			header: ({ table }) => {
				if (!table.getCanSomeRowsExpand()) return null;
				const isAllExpanded = table.getIsAllRowsExpanded();
				return (
					<div
						className="flex items-center justify-center"
						data-row-click-ignore=""
					>
						<Button
							variant="ghost"
							size="icon-xs"
							data-slot="data-table-expand-all-toggle"
							aria-label={
								isAllExpanded
									? "Collapse all rows"
									: "Expand all rows"
							}
							aria-expanded={isAllExpanded}
							onClick={() => table.toggleAllRowsExpanded()}
						>
							{isAllExpanded ? (
								<ChevronDownIcon className="size-4" />
							) : (
								<ChevronRightIcon className="size-4" />
							)}
						</Button>
					</div>
				);
			},
			cell: ({ row }) => {
				const canExpand = row.getCanExpand();
				const isExpanded = row.getIsExpanded();
				const indentPx = row.depth > 0 ? row.depth * 16 : 0;

				if (!canExpand) {
					return indentPx > 0 ? (
						<span
							aria-hidden="true"
							style={{ paddingLeft: `${indentPx}px` }}
							className="inline-block"
						/>
					) : null;
				}

				return (
					<div
						className="flex items-center justify-center"
						style={
							indentPx > 0
								? { paddingLeft: `${indentPx}px` }
								: undefined
						}
						data-row-click-ignore=""
					>
						<Button
							variant="ghost"
							size="icon-xs"
							data-slot="data-table-expand-toggle"
							aria-label={
								isExpanded ? "Collapse row" : "Expand row"
							}
							aria-expanded={isExpanded}
							onClick={(event) => {
								event.stopPropagation();
								row.toggleExpanded();
							}}
						>
							{isExpanded ? (
								<ChevronDownIcon className="size-4" />
							) : (
								<ChevronRightIcon className="size-4" />
							)}
						</Button>
					</div>
				);
			},
		});
	}

	if (
		slots?.renderRowActions &&
		!hasColumnId(existing, SYSTEM_COLUMN_IDS.ACTIONS)
	) {
		const renderRowActions = slots.renderRowActions;
		appended.push({
			id: SYSTEM_COLUMN_IDS.ACTIONS,
			size: 48,
			minSize: 44,
			maxSize: 64,
			enableSorting: false,
			enableHiding: false,
			enableResizing: false,
			enableGrouping: false,
			meta: {
				label: "Actions",
				align: "right",
				exportable: false,
			},
			header: () => <span className="sr-only">Actions</span>,
			cell: ({ row }) => (
				<div
					className="flex items-center justify-end"
					data-row-click-ignore=""
				>
					{renderRowActions({ row })}
				</div>
			),
		});
	}

	if (prepended.length === 0 && appended.length === 0) {
		return columns;
	}

	return [...prepended, ...existing, ...appended] as TableOptions<
		DataTableFeatures,
		TData
	>["columns"];
}
