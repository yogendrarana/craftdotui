"use client";

import * as React from "react";
import {
	ChevronDownIcon,
	ChevronRightIcon,
	GripVerticalIcon,
} from "lucide-react";
import type { Row, RowData } from "@tanstack/react-table";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { ContextMenu } from "@craftdotui/baseui/components/context-menu";
import { Table } from "@craftdotui/craftui/components/table";
import { computeColumnAggregation } from "./aggregations";
import { useDataTableContext, useDataTableSelector } from "./context";
import {
	DataTableEmptyState,
	DataTableErrorState,
	DataTableLoadingState,
} from "./data-table-states";
import type {
	DataTableComponentOverrides,
	DataTableFeatures,
	DataTableInstance,
	DataTableSlots,
} from "./types";
import {
	getColumnPinningClasses,
	getColumnPinningStyles,
	getColumnSizingVars,
	isInteractiveElement,
} from "./utils";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getAlignClass(align?: "left" | "center" | "right"): string {
	if (align === "center") return "text-center";
	if (align === "right") return "text-right";
	return "text-left";
}

/* -------------------------------------------------------------------------- */
/* DataTableContent                                                           */
/* -------------------------------------------------------------------------- */

export interface DataTableContentProps<TData extends RowData = RowData>
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
	/** Optional explicit table instance; defaults to `useDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Displays loading state inside the table body. */
	loading?: boolean;
	/** Displays error state inside the table body. */
	error?: Error | null;
	/** Retry callback passed to the error state. */
	onRetry?: () => void;
	/** Row click callback guarded by `isInteractiveElement` (ADR-009). */
	onRowClick?: (
		row: Row<DataTableFeatures, TData>,
		event: React.MouseEvent<HTMLTableRowElement>,
	) => void;
	/** Standardized slots (ADR-013). */
	slots?: DataTableSlots<TData>;
	/** Standardized structural component overrides (ADR-013). */
	components?: DataTableComponentOverrides<TData>;
	/** Additional class name applied to the underlying `<table>` element. */
	tableClassName?: string;
	/** Additional class name applied to the scrollable table container. */
	containerClassName?: string;
	/** Custom empty state description when no `components.emptyState` override is provided. */
	emptyMessage?: React.ReactNode;
}

export function DataTableContent<TData extends RowData = RowData>({
	table: explicitTable,
	loading = false,
	error = null,
	onRetry,
	onRowClick,
	slots,
	components,
	className,
	tableClassName,
	containerClassName,
	emptyMessage,
	...props
}: DataTableContentProps<TData>) {
	const contextTable = useDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	// Subscribe to reactive table state so sorting, pagination, resizing, pinning,
	// visibility, selection, expansion, grouping, filters, and density re-render cleanly.
	const tableState = useDataTableSelector((state) => state, table);
	const density = tableState.density;

	const columnSizingVars = getColumnSizingVars(table);
	const headerGroups = table.getHeaderGroups();
	const footerGroups = table.getFooterGroups();
	const visibleLeafColumns = table.getVisibleLeafColumns();
	const colSpan = Math.max(visibleLeafColumns.length, 1);

	const rowPinningEnabled = table.config.rowPinning.enabled;
	const rows = rowPinningEnabled
		? [
				...table.getTopRows(),
				...table.getCenterRows(),
				...table.getBottomRows(),
			]
		: table.getRowModel().rows;

	const hasFooters = footerGroups.some((group) =>
		group.headers.some(
			(header) =>
				header.column.columnDef.footer !== undefined ||
				header.column.columnDef.meta?.aggregation !== undefined,
		),
	);

	const aggregationSourceRows = hasFooters
		? table.getPreGroupedRowModel().flatRows
		: [];
	const aggregationSourceData = hasFooters
		? aggregationSourceRows.map((r) => r.original)
		: [];

	const selectedCount = Object.values(tableState.rowSelection ?? {}).filter(
		Boolean,
	).length;
	const totalRows = table.getRowCount();
	const pageIndex = tableState.pagination.pageIndex;
	const pageCount = Math.max(table.getPageCount(), 1);

	const CustomHeader = components?.header;
	const CustomBody = components?.body;
	const CustomRow = components?.row;
	const CustomLoadingState = components?.loadingState;
	const CustomEmptyState = components?.emptyState;
	const CustomErrorState = components?.errorState;

	const resizingEnabled = table.config.columnResizing.enabled;

	const renderBodyRow = (row: Row<DataTableFeatures, TData>) => {
		if (CustomRow) {
			return (
				<CustomRow
					key={row.id}
					row={row}
					table={table}
					onRowClick={onRowClick}
					slots={slots}
				/>
			);
		}

		const isSelected = row.getIsSelected();
		const isExpanded = row.getIsExpanded();
		const isGroupedRow = row.getIsGrouped();
		const pinnedPosition = rowPinningEnabled ? row.getIsPinned() : false;

		const rowElement = (
			<Table.Row
				data-state={isSelected ? "selected" : undefined}
				data-pinned={pinnedPosition || undefined}
				data-grouped={isGroupedRow ? "" : undefined}
				aria-selected={
					table.config.rowSelection.enabled ? isSelected : undefined
				}
				className={cn(
					"group/row",
					onRowClick && "cursor-pointer",
					pinnedPosition === "top" &&
						"sticky top-0 z-10 bg-background [&>td]:relative [&>td]:before:pointer-events-none [&>td]:before:absolute [&>td]:before:inset-x-0 [&>td]:before:top-full [&>td]:before:z-10 [&>td]:before:h-2 [&>td]:before:bg-linear-to-b [&>td]:before:from-black/6 [&>td]:before:to-transparent dark:[&>td]:before:from-black/22",
					pinnedPosition === "bottom" &&
						"sticky bottom-0 z-10 bg-background shadow-[0_-1px_0_0_var(--color-border)] [&>td]:relative [&>td]:before:pointer-events-none [&>td]:before:absolute [&>td]:before:inset-x-0 [&>td]:before:bottom-full [&>td]:before:z-10 [&>td]:before:h-2 [&>td]:before:bg-linear-to-t [&>td]:before:from-black/6 [&>td]:before:to-transparent dark:[&>td]:before:from-black/22",
					isGroupedRow && "bg-muted/30 font-medium",
				)}
				onClick={
					onRowClick
						? (event) => {
								if (isInteractiveElement(event.target)) {
									return;
								}
								onRowClick(row, event);
							}
						: undefined
				}
			>
				{row.getVisibleCells().map((cell) => {
					const isPinned = cell.column.getIsPinned();
					const pinningStyles = getColumnPinningStyles(cell.column);
					const meta = cell.column.columnDef.meta;
					const isGroupedCell = cell.getIsGrouped();
					const isAggregatedCell = cell.getIsAggregated();
					const isPlaceholderCell = cell.getIsPlaceholder();

					return (
						<Table.Cell
							key={cell.id}
							data-pinned={isPinned || undefined}
							data-grouped={isGroupedCell ? "" : undefined}
							data-aggregated={isAggregatedCell ? "" : undefined}
							style={{
								...pinningStyles,
								width: `var(--col-${cell.column.id}-size)`,
								minWidth: `var(--col-${cell.column.id}-size)`,
								maxWidth: isPinned
									? `var(--col-${cell.column.id}-size)`
									: undefined,
							}}
							className={cn(
								getAlignClass(meta?.align),
								getColumnPinningClasses(cell.column, "cell"),
								meta?.className,
							)}
						>
							{isGroupedCell ? (
								<div className="flex items-center gap-1.5 font-medium">
									<Button
										variant="ghost"
										size="icon-xs"
										data-slot="data-table-group-toggle"
										data-row-click-ignore=""
										aria-label={
											isExpanded
												? "Collapse group"
												: "Expand group"
										}
										aria-expanded={isExpanded}
										onClick={(event) => {
											event.stopPropagation();
											row.toggleExpanded();
										}}
									>
										{isExpanded ? (
											<ChevronDownIcon
												aria-hidden="true"
												className="size-4"
											/>
										) : (
											<ChevronRightIcon
												aria-hidden="true"
												className="size-4"
											/>
										)}
									</Button>
									<table.FlexRender cell={cell} />
									<span className="text-xs text-muted-foreground">
										({row.subRows.length})
									</span>
								</div>
							) : isGroupedRow ? (
								isAggregatedCell ? (
									<table.FlexRender cell={cell} />
								) : null
							) : isPlaceholderCell ? null : (
								<table.FlexRender cell={cell} />
							)}
						</Table.Cell>
					);
				})}
			</Table.Row>
		);

		return (
			<React.Fragment key={row.id}>
				{slots?.renderRowContextMenu ? (
					<ContextMenu.Root>
						<ContextMenu.Trigger
							className="cursor-default select-auto"
							render={rowElement}
						/>
						<ContextMenu.Content>
							{slots.renderRowContextMenu({ row })}
						</ContextMenu.Content>
					</ContextMenu.Root>
				) : (
					rowElement
				)}
				{isExpanded && !isGroupedRow && slots?.renderSubComponent && (
					<Table.Row
						data-slot="data-table-expanded-row"
						className="bg-muted/30 hover:bg-muted/30"
					>
						<Table.Cell colSpan={colSpan} className="p-4">
							{slots.renderSubComponent({ row })}
						</Table.Cell>
					</Table.Row>
				)}
			</React.Fragment>
		);
	};

	return (
		<div
			data-slot="data-table-content"
			data-density={density}
			className={cn(
				"w-full overflow-hidden rounded-md border border-border",
				"data-[density=compact]:[&_th]:h-8 data-[density=compact]:[&_th]:px-2 data-[density=compact]:[&_th]:text-xs",
				"data-[density=compact]:[&_td]:px-2 data-[density=compact]:[&_td]:py-1.5 data-[density=compact]:[&_td]:text-xs",
				"data-[density=comfortable]:[&_th]:h-12 data-[density=comfortable]:[&_th]:px-4",
				"data-[density=comfortable]:[&_td]:px-4 data-[density=comfortable]:[&_td]:py-4",
				className,
			)}
			{...props}
		>
			<Table.Root
				style={columnSizingVars}
				className={tableClassName}
				containerClassName={containerClassName}
			>
				{CustomHeader ? (
					<CustomHeader table={table} />
				) : (
					<Table.Header>
						{headerGroups.map((headerGroup) => (
							<Table.Row key={headerGroup.id}>
								{headerGroup.headers.map(
									(header, headerIndex) => {
										const isLastHeader =
											headerIndex ===
											headerGroup.headers.length - 1;
										const canSort =
											header.column.getCanSort();
										const sorted =
											header.column.getIsSorted();
										const ariaSort = canSort
											? sorted === "asc"
												? ("ascending" as const)
												: sorted === "desc"
													? ("descending" as const)
													: ("none" as const)
											: undefined;
										const isPinned =
											header.column.getIsPinned();
										const pinningStyles =
											getColumnPinningStyles(
												header.column,
											);
										const meta =
											header.column.columnDef.meta;
										const canResize =
											!header.isPlaceholder &&
											resizingEnabled &&
											header.column.getCanResize();

										return (
											<Table.Head
												key={header.id}
												scope={
													header.colSpan > 1
														? "colgroup"
														: "col"
												}
												colSpan={header.colSpan}
												aria-sort={ariaSort}
												data-pinned={
													isPinned || undefined
												}
												style={{
													...pinningStyles,
													width: `var(--header-${header.id}-size)`,
													minWidth: `var(--header-${header.id}-size)`,
													maxWidth: isPinned
														? `var(--header-${header.id}-size)`
														: undefined,
												}}
												className={cn(
													"relative",
													getAlignClass(meta?.align),
													getColumnPinningClasses(
														header.column,
														"header",
													),
													meta?.headerClassName,
												)}
											>
												{header.isPlaceholder ? null : (
													<table.FlexRender
														header={header}
													/>
												)}
												{canResize && (
													<div
														role="separator"
														tabIndex={0}
														aria-orientation="vertical"
														aria-valuenow={Math.round(
															header.getSize(),
														)}
														aria-label={`Resize ${meta?.label ?? header.column.id} column`}
														data-slot="data-table-column-resizer"
														data-resizing={
															header.column.getIsResizing()
																? ""
																: undefined
														}
														data-row-click-ignore=""
														onDoubleClick={() =>
															header.column.resetSize()
														}
														onKeyDown={(event) => {
															if (
																event.key ===
																	"ArrowLeft" ||
																event.key ===
																	"ArrowRight"
															) {
																event.preventDefault();
																const delta =
																	event.key ===
																	"ArrowRight"
																		? 10
																		: -10;
																const min =
																	header
																		.column
																		.columnDef
																		.minSize ??
																	40;
																const max =
																	header
																		.column
																		.columnDef
																		.maxSize ??
																	Number.MAX_SAFE_INTEGER;
																const nextSize =
																	Math.min(
																		max,
																		Math.max(
																			min,
																			header.getSize() +
																				delta,
																		),
																	);
																table.setColumnSizing(
																	(prev) => ({
																		...prev,
																		[header
																			.column
																			.id]:
																			nextSize,
																	}),
																);
															} else if (
																event.key ===
																	"Home" ||
																event.key ===
																	"Enter"
															) {
																event.preventDefault();
																header.column.resetSize();
															}
														}}
														onMouseDown={header.getResizeHandler()}
														onTouchStart={header.getResizeHandler()}
														className={cn(
															"group/resizer absolute top-0 right-0 z-20 flex h-full w-3 cursor-col-resize items-center justify-center select-none touch-none focus-visible:outline-none",
															!isLastHeader &&
																"translate-x-1/2",
														)}
													>
														<span
															aria-hidden="true"
															className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border opacity-0 transition-opacity group-hover/resizer:opacity-100 group-focus-visible/resizer:bg-ring group-focus-visible/resizer:opacity-100 group-data-resizing/resizer:bg-ring group-data-resizing/resizer:opacity-100"
														/>
														<span
															aria-hidden="true"
															className="relative z-10 flex h-5 w-3.5 items-center justify-center rounded-sm border border-border bg-background text-muted-foreground opacity-0 shadow-xs transition-opacity group-hover/resizer:text-foreground group-hover/resizer:opacity-100 group-focus-visible/resizer:border-ring group-focus-visible/resizer:text-foreground group-focus-visible/resizer:opacity-100 group-data-resizing/resizer:border-ring group-data-resizing/resizer:text-foreground group-data-resizing/resizer:opacity-100"
														>
															<GripVerticalIcon className="size-2.5" />
														</span>
													</div>
												)}
											</Table.Head>
										);
									},
								)}
							</Table.Row>
						))}
					</Table.Header>
				)}

				{CustomBody ? (
					<CustomBody
						table={table}
						onRowClick={onRowClick}
						slots={slots}
						components={components}
					/>
				) : (
					<Table.Body>
						{error ? (
							<Table.Row className="hover:bg-transparent">
								<Table.Cell colSpan={colSpan} className="p-4">
									{CustomErrorState ? (
										<CustomErrorState
											error={error}
											onRetry={onRetry}
										/>
									) : (
										<DataTableErrorState
											error={error}
											onRetry={onRetry}
										/>
									)}
								</Table.Cell>
							</Table.Row>
						) : loading ? (
							<Table.Row className="hover:bg-transparent">
								<Table.Cell colSpan={colSpan} className="p-4">
									{CustomLoadingState ? (
										<CustomLoadingState />
									) : (
										<DataTableLoadingState
											columns={colSpan}
										/>
									)}
								</Table.Cell>
							</Table.Row>
						) : rows.length === 0 ? (
							<Table.Row className="hover:bg-transparent">
								<Table.Cell colSpan={colSpan} className="p-4">
									{CustomEmptyState ? (
										<CustomEmptyState />
									) : (
										<DataTableEmptyState
											description={emptyMessage}
										/>
									)}
								</Table.Cell>
							</Table.Row>
						) : (
							rows.map(renderBodyRow)
						)}
					</Table.Body>
				)}

				{hasFooters && (
					<Table.Footer>
						{footerGroups.map((footerGroup) => (
							<Table.Row key={footerGroup.id}>
								{footerGroup.headers.map((header) => {
									const isPinned =
										header.column.getIsPinned();
									const pinningStyles =
										getColumnPinningStyles(header.column);
									const meta = header.column.columnDef.meta;
									const hasCustomFooter =
										header.column.columnDef.footer !==
										undefined;
									const metaAggregation = meta?.aggregation;

									return (
										<Table.Cell
											key={header.id}
											colSpan={header.colSpan}
											data-pinned={isPinned || undefined}
											style={{
												...pinningStyles,
												width: `var(--col-${header.column.id}-size)`,
												minWidth: `var(--col-${header.column.id}-size)`,
												maxWidth: isPinned
													? `var(--col-${header.column.id}-size)`
													: undefined,
											}}
											className={cn(
												getAlignClass(meta?.align),
												getColumnPinningClasses(
													header.column,
													"footer",
												),
											)}
										>
											{header.isPlaceholder ? null : hasCustomFooter ? (
												<table.FlexRender
													footer={header}
												/>
											) : metaAggregation !==
												undefined ? (
												<span
													data-slot="data-table-footer-aggregation"
													className="font-medium tabular-nums"
												>
													{computeColumnAggregation(
														aggregationSourceData,
														header.column.id,
														metaAggregation,
														(_row, index) =>
															aggregationSourceRows[
																index
															]?.getValue(
																header.column
																	.id,
															),
													)}
												</span>
											) : null}
										</Table.Cell>
									);
								})}
							</Table.Row>
						))}
					</Table.Footer>
				)}
			</Table.Root>

			<div className="sr-only" aria-live="polite" aria-atomic="true">
				{loading
					? "Loading table data"
					: error
						? `Error loading table data: ${error.message}`
						: `${totalRows} ${totalRows === 1 ? "row" : "rows"} total${
								table.config.pagination.enabled
									? `, page ${pageIndex + 1} of ${pageCount}`
									: ""
							}${
								selectedCount > 0
									? `, ${selectedCount} selected`
									: ""
							}.`}
			</div>
		</div>
	);
}
