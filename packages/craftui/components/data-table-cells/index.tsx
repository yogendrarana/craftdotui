"use client";

import * as React from "react";
import { CheckIcon, CopyIcon, XIcon } from "lucide-react";
import {
	cellSelectionFeature,
	cellSpanningFeature,
	createColumnHelper,
	tableFeatures,
	useTable,
} from "@tanstack/react-table";
import type {
	CellSelectionBounds,
	CellSelectionDirection,
	CellSelectionEdges,
	CellSelectionRange,
	CellSelectionState,
	ColumnHelper,
	ReactTable,
	RowData,
	TableOptions,
} from "@tanstack/react-table";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { Badge } from "@craftdotui/craftui/components/badge";
import { dataTableFeatures } from "@craftdotui/craftui/components/data-table";
import { Table } from "@craftdotui/craftui/components/table";
import {
	formatCellGridToTsv,
	formatSelectedRangesToTsv,
	getSelectionBounds,
	isCellInRange,
	moveCellCoord,
	type CellCoord,
	type CellCoordBounds,
	type CellNavigationKey,
} from "./utils";

/* -------------------------------------------------------------------------- */
/* Re-exports                                                                 */
/* -------------------------------------------------------------------------- */

export {
	formatCellGridToTsv,
	formatSelectedRangesToTsv,
	getSelectionBounds,
	isCellInRange,
	moveCellCoord,
	type CellCoord,
	type CellCoordBounds,
	type CellNavigationKey,
};

export type {
	CellSelectionBounds,
	CellSelectionDirection,
	CellSelectionEdges,
	CellSelectionRange,
	CellSelectionState,
};

/* -------------------------------------------------------------------------- */
/* TanStack Table v9 Cell Features & Hook                                     */
/* -------------------------------------------------------------------------- */

/**
 * Extended TanStack Table v9 feature bundle adding `cellSelectionFeature` and
 * `cellSpanningFeature` on top of core `dataTableFeatures`.
 */
export const dataTableCellFeatures = tableFeatures({
	...dataTableFeatures,
	cellSelectionFeature,
	cellSpanningFeature,
});

export type DataTableCellFeatures = typeof dataTableCellFeatures;

export type UseCellInteractiveTableOptions<TData extends RowData> = Omit<
	TableOptions<DataTableCellFeatures, TData>,
	"features"
>;

export type CellInteractiveTableInstance<TData extends RowData> = ReactTable<
	DataTableCellFeatures,
	TData
>;

/**
 * Typed column helper bound to `dataTableCellFeatures` with full support for
 * `enableCellSelection`, `enableCellSpanning`, `spanRows`, and `spanColumns`.
 */
export function createCellInteractiveColumnHelper<
	TData extends RowData,
>(): ColumnHelper<DataTableCellFeatures, TData> {
	return createColumnHelper<DataTableCellFeatures, TData>();
}

/**
 * Creates a TanStack Table v9 instance with cell selection, range selection,
 * drag selection, and cell spanning enabled out of the box while keeping the
 * core `craftui-data-table` bundle lean.
 */
export function useCellInteractiveTable<TData extends RowData>(
	options: UseCellInteractiveTableOptions<TData>,
): CellInteractiveTableInstance<TData> {
	return useTable<DataTableCellFeatures, TData>({
		enableCellSelection: true,
		enableCellRangeSelection: true,
		enableCellSelectionDrag: true,
		enableMultiCellRangeSelection: true,
		enableCellSpanning: true,
		...options,
		features: dataTableCellFeatures,
	});
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const ARROW_KEY_TO_DIRECTION: Record<string, CellSelectionDirection> = {
	ArrowUp: "up",
	ArrowDown: "down",
	ArrowLeft: "left",
	ArrowRight: "right",
};

function getAlignClass(align?: "left" | "center" | "right"): string {
	if (align === "center") return "text-center";
	if (align === "right") return "text-right";
	return "text-left";
}

function getSelectionEdgeShadow(
	edges: CellSelectionEdges,
	isFocused: boolean,
): string | undefined {
	const shadows: string[] = [];

	if (edges.top) {
		shadows.push("inset 0 2px 0 0 var(--color-primary)");
	}
	if (edges.bottom) {
		shadows.push("inset 0 -2px 0 0 var(--color-primary)");
	}
	if (edges.left) {
		shadows.push("inset 2px 0 0 0 var(--color-primary)");
	}
	if (edges.right) {
		shadows.push("inset -2px 0 0 0 var(--color-primary)");
	}

	if (isFocused && shadows.length === 0) {
		shadows.push("inset 0 0 0 2px var(--color-primary)");
	}

	return shadows.length > 0 ? shadows.join(", ") : undefined;
}

/* -------------------------------------------------------------------------- */
/* DataTableCellGrid                                                          */
/* -------------------------------------------------------------------------- */

export interface DataTableCellGridProps<TData extends RowData = RowData>
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "children" | "onCopy"> {
	/** Table instance returned by `useCellInteractiveTable()`. */
	table: CellInteractiveTableInstance<TData>;
	/** Called after selected cells are serialized and copied as TSV. */
	onCopy?: (tsv: string, cellCount: number) => void;
	/** Show the selection summary & copy footer bar. Defaults to `true`. */
	showFooter?: boolean;
	/** Enable arrow, Home/End, Escape, and Ctrl/Cmd+A keyboard navigation. Defaults to `true`. */
	enableKeyboardNavigation?: boolean;
	/** Enable Ctrl/Cmd+C TSV clipboard copy. Defaults to `true`. */
	enableClipboardCopy?: boolean;
	/** Fallback content displayed when the table has no rows. */
	emptyMessage?: React.ReactNode;
	/** Additional class name applied to the underlying `<table>` element. */
	tableClassName?: string;
	/** Additional class name applied to the scrollable table container. */
	containerClassName?: string;
}

export function DataTableCellGrid<TData extends RowData = RowData>({
	table,
	onCopy,
	showFooter = true,
	enableKeyboardNavigation = true,
	enableClipboardCopy = true,
	emptyMessage = "No data available.",
	className,
	tableClassName,
	containerClassName,
	...props
}: DataTableCellGridProps<TData>) {
	const gridRef = React.useRef<HTMLDivElement>(null);
	const copiedTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
		null,
	);
	const [copied, setCopied] = React.useState(false);

	React.useEffect(() => {
		return () => {
			if (copiedTimerRef.current !== null) {
				clearTimeout(copiedTimerRef.current);
			}
		};
	}, []);

	const headerGroups = table.getHeaderGroups();
	const rows = table.getRowModel().rows;
	const visibleLeafColumns = table.getVisibleLeafColumns();
	const totalColSpan = Math.max(visibleLeafColumns.length, 1);
	const selectedCount = table.getSelectedCellCount();
	const focusedCell = table.getFocusedCell();

	const focusActiveCellElement = React.useCallback(() => {
		const focusNow = () => {
			const el = gridRef.current?.querySelector<HTMLElement>(
				"[data-cell-focused]",
			);
			el?.focus();
		};
		if (typeof requestAnimationFrame === "function") {
			requestAnimationFrame(focusNow);
		} else {
			focusNow();
		}
	}, []);

	const handleCopySelection = React.useCallback(() => {
		const ranges = table.getSelectedCellRangesData();
		let tsv = formatSelectedRangesToTsv(ranges);
		let count = table.getSelectedCellCount();

		if (!tsv) {
			const activeCell = table.getFocusedCell();
			if (!activeCell) return;
			tsv = formatCellGridToTsv([[activeCell.getValue()]]);
			count = 1;
		}

		if (
			typeof navigator !== "undefined" &&
			navigator.clipboard &&
			typeof navigator.clipboard.writeText === "function"
		) {
			navigator.clipboard.writeText(tsv).catch(() => {
				// Ignore clipboard permission errors in restricted contexts
			});
		}

		setCopied(true);
		if (copiedTimerRef.current !== null) {
			clearTimeout(copiedTimerRef.current);
		}
		copiedTimerRef.current = setTimeout(() => {
			setCopied(false);
			copiedTimerRef.current = null;
		}, 1500);

		onCopy?.(tsv, count);
	}, [onCopy, table]);

	const handleGridKeyDown = React.useCallback(
		(event: React.KeyboardEvent<HTMLTableElement>) => {
			const hasModifier = event.ctrlKey || event.metaKey;
			const lowerKey = event.key.toLowerCase();

			if (enableClipboardCopy && hasModifier && lowerKey === "c") {
				if (
					table.getSelectedCellCount() > 0 ||
					table.getFocusedCell()
				) {
					event.preventDefault();
					handleCopySelection();
				}
				return;
			}

			if (!enableKeyboardNavigation) {
				return;
			}

			if (hasModifier && lowerKey === "a") {
				event.preventDefault();
				table.selectAllCells();
				return;
			}

			if (event.key === "Escape") {
				event.preventDefault();
				table.resetCellSelection(true);
				return;
			}

			const direction = ARROW_KEY_TO_DIRECTION[event.key];
			if (direction) {
				event.preventDefault();
				if (event.shiftKey) {
					table.extendCellSelection(direction);
				} else {
					table.moveCellSelection(direction);
				}
				focusActiveCellElement();
				return;
			}

			if (event.key === "Home" || event.key === "End") {
				const activeCell = table.getFocusedCell();
				if (!activeCell) return;

				const currentRows = table.getRowModel().rows;
				const rowIndex = currentRows.findIndex(
					(r) => r.id === activeCell.row.id,
				);
				if (rowIndex === -1) return;

				const row = currentRows[rowIndex];
				if (!row) return;

				const selectableCells = row
					.getVisibleCells()
					.filter((c) => !c.getIsCovered() && c.getCanSelect());
				if (selectableCells.length === 0) return;

				const colIndex = selectableCells.findIndex(
					(c) => c.column.id === activeCell.column.id,
				);
				const nextCoord = moveCellCoord(
					{ rowIndex, columnIndex: Math.max(0, colIndex) },
					event.key,
					currentRows.length,
					selectableCells.length,
				);
				const targetCell = selectableCells[nextCoord.columnIndex];
				if (!targetCell) return;

				event.preventDefault();
				if (event.shiftKey) {
					const activeRanges = table.state.cellSelection;
					const lastRange = activeRanges[activeRanges.length - 1];
					table.selectCellRange(
						{
							anchorRowId:
								lastRange?.anchorRowId ?? activeCell.row.id,
							anchorColumnId:
								lastRange?.anchorColumnId ??
								activeCell.column.id,
							focusRowId: row.id,
							focusColumnId: targetCell.column.id,
						},
						{ mode: "replace" },
					);
				} else {
					table.setFocusedCell(row.id, targetCell.column.id);
				}
				focusActiveCellElement();
			}
		},
		[
			enableClipboardCopy,
			enableKeyboardNavigation,
			focusActiveCellElement,
			handleCopySelection,
			table,
		],
	);

	// Track whether we've assigned a fallback tabIndex=0 when no cell is focused yet
	let assignedInitialTabStop = Boolean(focusedCell);

	return (
		<div
			ref={gridRef}
			data-slot="data-table-cell-grid"
			className={cn(
				"w-full overflow-hidden rounded-md border border-border bg-background",
				className,
			)}
			{...props}
		>
			<Table.Root
				role="grid"
				aria-multiselectable="true"
				onKeyDown={handleGridKeyDown}
				className={cn("border-collapse select-none", tableClassName)}
				containerClassName={containerClassName}
			>
				<Table.Header>
					{headerGroups.map((headerGroup) => (
						<Table.Row key={headerGroup.id} role="row">
							{headerGroup.headers.map((header) => {
								const meta = header.column.columnDef.meta;
								return (
									<Table.Head
										key={header.id}
										role="columnheader"
										scope={
											header.colSpan > 1
												? "colgroup"
												: "col"
										}
										colSpan={
											header.colSpan > 1
												? header.colSpan
												: undefined
										}
										className={cn(
											"border-r border-border last:border-r-0 bg-muted/40",
											getAlignClass(meta?.align),
											meta?.headerClassName,
										)}
									>
										{header.isPlaceholder ? null : (
											<table.FlexRender header={header} />
										)}
									</Table.Head>
								);
							})}
						</Table.Row>
					))}
				</Table.Header>

				<Table.Body>
					{rows.length === 0 ? (
						<Table.Row role="row" className="hover:bg-transparent">
							<Table.Cell
								role="gridcell"
								colSpan={totalColSpan}
								className="py-8 text-center text-muted-foreground"
							>
								{emptyMessage}
							</Table.Cell>
						</Table.Row>
					) : (
						rows.map((row, rowIndex) => (
							<Table.Row
								key={row.id}
								role="row"
								className="hover:bg-transparent"
							>
								{row.getVisibleCells().map((cell, colIndex) => {
									if (cell.getIsCovered()) {
										return null;
									}

									const colSpan = cell.getColSpan();
									const rowSpan = cell.getRowSpan();
									const isSpanned =
										rowSpan > 1 || colSpan > 1;
									const canSelect = cell.getCanSelect();
									const isSelected = cell.getIsSelected();
									const isFocused = cell.getIsFocused();
									const edges = cell.getSelectionEdges();
									const edgeShadow = getSelectionEdgeShadow(
										edges,
										isFocused,
									);
									const meta = cell.column.columnDef.meta;

									let tabIndex = cell.getTabIndex();
									if (!assignedInitialTabStop && canSelect) {
										tabIndex = 0;
										assignedInitialTabStop = true;
									}

									return (
										<Table.Cell
											key={cell.id}
											role="gridcell"
											tabIndex={
												canSelect ? tabIndex : undefined
											}
											colSpan={
												colSpan > 1
													? colSpan
													: undefined
											}
											rowSpan={
												rowSpan > 1
													? rowSpan
													: undefined
											}
											aria-selected={
												canSelect
													? isSelected
													: undefined
											}
											data-slot="data-table-cell"
											data-cell-selected={
												isSelected ? "" : undefined
											}
											data-cell-focused={
												isFocused ? "" : undefined
											}
											data-cell-spanned={
												isSpanned ? "" : undefined
											}
											data-row-index={rowIndex}
											data-col-index={colIndex}
											onFocus={
												canSelect
													? () => {
															if (
																!cell.getIsFocused()
															) {
																table.setFocusedCell(
																	row.id,
																	cell.column
																		.id,
																);
															}
														}
													: undefined
											}
											onMouseDown={
												canSelect
													? cell.getSelectionStartHandler()
													: undefined
											}
											onMouseEnter={
												canSelect
													? cell.getSelectionExtendHandler()
													: undefined
											}
											style={
												edgeShadow
													? { boxShadow: edgeShadow }
													: undefined
											}
											className={cn(
												"relative border-r border-border last:border-r-0 outline-none transition-colors",
												getAlignClass(meta?.align),
												canSelect &&
													"cursor-cell hover:bg-muted/40",
												isSpanned &&
													!isSelected &&
													"bg-muted/20 font-medium",
												isSelected &&
													"bg-primary/10 hover:bg-primary/15",
												isFocused &&
													"z-10 ring-2 ring-inset ring-primary",
												meta?.className,
											)}
										>
											<table.FlexRender cell={cell} />
										</Table.Cell>
									);
								})}
							</Table.Row>
						))
					)}
				</Table.Body>
			</Table.Root>

			{showFooter && (
				<div
					data-slot="data-table-cell-footer"
					className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/30 px-3 py-2 text-xs"
				>
					<div
						aria-live="polite"
						className="flex items-center gap-2 text-muted-foreground"
					>
						{selectedCount > 0 ? (
							<Badge
								variant="secondary"
								size="sm"
								data-slot="data-table-cell-selection-count"
							>
								{selectedCount}{" "}
								{selectedCount === 1 ? "cell" : "cells"}{" "}
								selected
							</Badge>
						) : (
							<span>
								Click, Shift+Click, or drag to select cells ·
								Ctrl/Cmd+C to copy
							</span>
						)}
					</div>

					{selectedCount > 0 && (
						<div className="flex items-center gap-1.5">
							{enableClipboardCopy && (
								<Button
									type="button"
									variant="outline"
									size="xs"
									data-slot="data-table-cell-copy-button"
									onClick={handleCopySelection}
								>
									{copied ? (
										<>
											<CheckIcon
												aria-hidden="true"
												className="size-3.5"
											/>
											Copied
										</>
									) : (
										<>
											<CopyIcon
												aria-hidden="true"
												className="size-3.5"
											/>
											Copy
										</>
									)}
								</Button>
							)}
							<Button
								type="button"
								variant="ghost"
								size="xs"
								data-slot="data-table-cell-clear-button"
								onClick={() => table.resetCellSelection(true)}
							>
								<XIcon
									aria-hidden="true"
									className="size-3.5"
								/>
								Clear
							</Button>
						</div>
					)}
				</div>
			)}
		</div>
	);
}
