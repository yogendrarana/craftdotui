"use client";

import * as React from "react";
import { GripVerticalIcon } from "lucide-react";
import type { Row, RowData } from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { cn } from "cn";
import {
	DataTableEmptyState,
	DataTableErrorState,
	DataTableLoadingState,
	computeColumnAggregation,
	getColumnPinningClasses,
	getColumnPinningStyles,
	getColumnSizingVars,
	isInteractiveElement,
	useDataTableSelector,
	useOptionalDataTableContext,
	type DataTableBodyProps,
	type DataTableComponentOverrides,
	type DataTableFeatures,
	type DataTableInstance,
	type DataTableSlots,
} from "@craftdotui/craftui/components/data-table";
import { Table } from "@craftdotui/craftui/components/table";

/* -------------------------------------------------------------------------- */
/* Constants & Helpers                                                        */
/* -------------------------------------------------------------------------- */

export const DEFAULT_VIRTUAL_ESTIMATE_ROW_HEIGHT = 44;
export const DEFAULT_VIRTUAL_OVERSCAN = 10;
export const DEFAULT_VIRTUAL_MAX_HEIGHT = 520;

function getAlignClass(align?: "left" | "center" | "right"): string {
	if (align === "center") return "justify-center text-center";
	if (align === "right") return "justify-end text-right";
	return "justify-start text-left";
}

function resolveNumericHeight(
	maxHeight: number | string | undefined,
	fallback = DEFAULT_VIRTUAL_MAX_HEIGHT,
): number {
	if (typeof maxHeight === "number" && Number.isFinite(maxHeight)) {
		return maxHeight;
	}
	if (typeof maxHeight === "string") {
		const parsed = Number.parseFloat(maxHeight);
		if (Number.isFinite(parsed) && parsed > 0) {
			return parsed;
		}
	}
	return fallback;
}

function formatCssSize(size: number | string): string {
	return typeof size === "number" ? `${size}px` : size;
}

function getMeasureElementFn(): ((element: Element) => number) | undefined {
	if (
		typeof window !== "undefined" &&
		typeof navigator !== "undefined" &&
		navigator.userAgent.indexOf("Firefox") === -1
	) {
		return (element: Element) => element.getBoundingClientRect().height;
	}
	return undefined;
}

function findScrollContainer(node: HTMLElement | null): Element | null {
	if (!node) return null;
	const container = node.closest(
		'[data-slot="data-table-virtual-scroll-container"], [data-slot="table-container"]',
	);
	if (container) return container;
	const tableElement = node.closest("table");
	if (tableElement?.parentElement) return tableElement.parentElement;
	return node.parentElement;
}

/* -------------------------------------------------------------------------- */
/* Shared Virtual Options                                                     */
/* -------------------------------------------------------------------------- */

export interface DataTableVirtualOptions {
	/**
	 * Estimated height (in px) for each row before dynamic measurement.
	 * @default 44
	 */
	estimateRowHeight?: number;
	/**
	 * Number of extra rows rendered above and below the visible viewport.
	 * @default 10
	 */
	overscan?: number;
	/**
	 * Maximum height of the scrollable viewport (number in px or CSS length).
	 * @default 520
	 */
	maxHeight?: number | string;
}

/* -------------------------------------------------------------------------- */
/* DataTableVirtualBody (Compatible with <DataTable components={{ body }} />) */
/* -------------------------------------------------------------------------- */

export interface DataTableVirtualBodyProps<TData extends RowData = RowData>
	extends Omit<DataTableBodyProps<TData>, "table">,
		DataTableVirtualOptions {
	/** Optional explicit table instance; defaults to `useOptionalDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Optional external scroll element ref (used by `DataTableVirtualContent`). */
	scrollElementRef?: React.RefObject<HTMLElement | null>;
	/** Displays loading state inside the virtual body. */
	loading?: boolean;
	/** Displays error state inside the virtual body. */
	error?: Error | null;
	/** Retry callback passed to the error state. */
	onRetry?: () => void;
	/** Custom empty state description when no `components.emptyState` override is provided. */
	emptyMessage?: React.ReactNode;
	/** Additional class name applied to the `<tbody>` element. */
	className?: string;
}

export function DataTableVirtualBody<TData extends RowData = RowData>({
	table: explicitTable,
	onRowClick,
	slots,
	components,
	estimateRowHeight = DEFAULT_VIRTUAL_ESTIMATE_ROW_HEIGHT,
	overscan = DEFAULT_VIRTUAL_OVERSCAN,
	maxHeight = DEFAULT_VIRTUAL_MAX_HEIGHT,
	scrollElementRef,
	loading = false,
	error = null,
	onRetry,
	emptyMessage,
	className,
}: DataTableVirtualBodyProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"DataTableVirtualBody must be used within a <DataTableProvider> or <DataTable>, or given an explicit `table` prop.",
		);
	}

	const tbodyRef = React.useRef<HTMLTableSectionElement | null>(null);

	// Subscribe to reactive table state so sorting, filtering, selection,
	// expansion, pinning, resizing, and density re-render cleanly.
	useDataTableSelector((state) => state, table);

	const rowPinningEnabled = table.config.rowPinning.enabled;
	const rows = rowPinningEnabled
		? [
				...table.getTopRows(),
				...table.getCenterRows(),
				...table.getBottomRows(),
			]
		: table.getRowModel().rows;

	const visibleLeafColumns = table.getVisibleLeafColumns();
	const colSpan = Math.max(visibleLeafColumns.length, 1);
	const totalTableWidth = table.getTotalSize();

	const resolvedViewportHeight = resolveNumericHeight(maxHeight);

	const rowVirtualizer = useVirtualizer({
		count: rows.length,
		getScrollElement: () =>
			scrollElementRef?.current ?? findScrollContainer(tbodyRef.current),
		estimateSize: () => estimateRowHeight,
		overscan,
		initialRect: { width: 0, height: resolvedViewportHeight },
		measureElement: getMeasureElementFn(),
	});

	const CustomRow = components?.row;
	const CustomLoadingState = components?.loadingState;
	const CustomEmptyState = components?.emptyState;
	const CustomErrorState = components?.errorState;

	if (error) {
		return (
			<Table.Body
				ref={tbodyRef}
				role="rowgroup"
				data-slot="data-table-virtual-body"
				style={{ display: "grid" }}
				className={className}
			>
				<Table.Row
					role="row"
					style={{ display: "flex", width: "100%" }}
					className="hover:bg-transparent"
				>
					<Table.Cell
						role="cell"
						colSpan={colSpan}
						className="w-full p-4"
					>
						{CustomErrorState ? (
							<CustomErrorState error={error} onRetry={onRetry} />
						) : (
							<DataTableErrorState
								error={error}
								onRetry={onRetry}
							/>
						)}
					</Table.Cell>
				</Table.Row>
			</Table.Body>
		);
	}

	if (loading) {
		return (
			<Table.Body
				ref={tbodyRef}
				role="rowgroup"
				data-slot="data-table-virtual-body"
				style={{ display: "grid" }}
				className={className}
			>
				<Table.Row
					role="row"
					style={{ display: "flex", width: "100%" }}
					className="hover:bg-transparent"
				>
					<Table.Cell
						role="cell"
						colSpan={colSpan}
						className="w-full p-4"
					>
						{CustomLoadingState ? (
							<CustomLoadingState />
						) : (
							<DataTableLoadingState columns={colSpan} />
						)}
					</Table.Cell>
				</Table.Row>
			</Table.Body>
		);
	}

	if (rows.length === 0) {
		return (
			<Table.Body
				ref={tbodyRef}
				role="rowgroup"
				data-slot="data-table-virtual-body"
				style={{ display: "grid" }}
				className={className}
			>
				<Table.Row
					role="row"
					style={{ display: "flex", width: "100%" }}
					className="hover:bg-transparent"
				>
					<Table.Cell
						role="cell"
						colSpan={colSpan}
						className="w-full p-4"
					>
						{CustomEmptyState ? (
							<CustomEmptyState />
						) : (
							<DataTableEmptyState description={emptyMessage} />
						)}
					</Table.Cell>
				</Table.Row>
			</Table.Body>
		);
	}

	const virtualItems = rowVirtualizer.getVirtualItems();
	const totalSize = rowVirtualizer.getTotalSize();

	return (
		<Table.Body
			ref={tbodyRef}
			role="rowgroup"
			data-slot="data-table-virtual-body"
			data-virtual-count={rows.length}
			style={{
				display: "grid",
				height: `${totalSize}px`,
				position: "relative",
			}}
			className={className}
		>
			{virtualItems.map((virtualRow) => {
				const row = rows[virtualRow.index];
				if (!row) return null;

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
				const pinnedPosition = rowPinningEnabled
					? row.getIsPinned()
					: false;
				const hasSubComponent =
					isExpanded &&
					!isGroupedRow &&
					Boolean(slots?.renderSubComponent);

				return (
					<Table.Row
						key={row.id}
						ref={(node) => {
							rowVirtualizer.measureElement(node);
						}}
						role="row"
						aria-rowindex={virtualRow.index + 2}
						data-index={virtualRow.index}
						data-state={isSelected ? "selected" : undefined}
						data-pinned={pinnedPosition || undefined}
						data-grouped={isGroupedRow ? "" : undefined}
						aria-selected={
							table.config.rowSelection.enabled
								? isSelected
								: undefined
						}
						style={{
							display: "flex",
							flexWrap: hasSubComponent ? "wrap" : "nowrap",
							position: "absolute",
							top: 0,
							left: 0,
							width: "100%",
							minWidth: `${totalTableWidth}px`,
							transform: `translateY(${virtualRow.start}px)`,
						}}
						className={cn(
							"group/row",
							onRowClick && "cursor-pointer",
							isGroupedRow && "bg-muted/30 font-medium",
						)}
						onClick={
							onRowClick
								? (event) => {
										if (
											isInteractiveElement(event.target)
										) {
											return;
										}
										onRowClick(row, event);
									}
								: undefined
						}
					>
						{row.getVisibleCells().map((cell) => {
							const isPinned = cell.column.getIsPinned();
							const pinningStyles = getColumnPinningStyles(
								cell.column,
							);
							const meta = cell.column.columnDef.meta;
							const isGroupedCell = cell.getIsGrouped();
							const isAggregatedCell = cell.getIsAggregated();
							const isPlaceholderCell = cell.getIsPlaceholder();

							return (
								<Table.Cell
									key={cell.id}
									role="cell"
									data-pinned={isPinned || undefined}
									data-grouped={
										isGroupedCell ? "" : undefined
									}
									data-aggregated={
										isAggregatedCell ? "" : undefined
									}
									style={{
										...pinningStyles,
										display: "flex",
										alignItems: "center",
										width: `var(--col-${cell.column.id}-size)`,
										flexShrink: 0,
									}}
									className={cn(
										getAlignClass(meta?.align),
										getColumnPinningClasses(
											cell.column,
											"cell",
										),
										meta?.className,
									)}
								>
									{isGroupedCell ? (
										<div className="flex items-center gap-1.5 font-medium">
											<button
												type="button"
												data-slot="data-table-group-toggle"
												data-row-click-ignore=""
												aria-label={
													isExpanded
														? "Collapse group"
														: "Expand group"
												}
												aria-expanded={isExpanded}
												className="inline-flex size-5 items-center justify-center rounded hover:bg-muted"
												onClick={(event) => {
													event.stopPropagation();
													row.toggleExpanded();
												}}
											>
												{isExpanded ? "▾" : "▸"}
											</button>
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

						{hasSubComponent && slots?.renderSubComponent && (
							<Table.Cell
								role="cell"
								data-slot="data-table-expanded-row"
								colSpan={colSpan}
								style={{
									flexBasis: "100%",
									width: "100%",
								}}
								className="border-t border-border bg-muted/30 p-4 whitespace-normal"
							>
								{slots.renderSubComponent({ row })}
							</Table.Cell>
						)}
					</Table.Row>
				);
			})}
		</Table.Body>
	);
}

/* -------------------------------------------------------------------------- */
/* Factory for <DataTable components={{ body: createVirtualDataTableBody() }} */
/* -------------------------------------------------------------------------- */

export function createVirtualDataTableBody<TData extends RowData = RowData>(
	options?: DataTableVirtualOptions,
): React.ComponentType<DataTableBodyProps<TData>> {
	function ConfiguredDataTableVirtualBody(props: DataTableBodyProps<TData>) {
		return <DataTableVirtualBody {...options} {...props} />;
	}
	ConfiguredDataTableVirtualBody.displayName = "DataTableVirtualBody";
	return ConfiguredDataTableVirtualBody;
}

/* -------------------------------------------------------------------------- */
/* DataTableVirtualContent (Full Semantic Grid Virtualized Table - ADR-010)   */
/* -------------------------------------------------------------------------- */

export interface DataTableVirtualContentProps<TData extends RowData = RowData>
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "children">,
		DataTableVirtualOptions {
	/** Optional explicit table instance; defaults to `useOptionalDataTableContext()`. */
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
	/** Additional class name applied to the scrollable viewport container. */
	containerClassName?: string;
	/** Custom empty state description when no `components.emptyState` override is provided. */
	emptyMessage?: React.ReactNode;
}

export function DataTableVirtualContent<TData extends RowData = RowData>({
	table: explicitTable,
	loading = false,
	error = null,
	onRetry,
	onRowClick,
	slots,
	components,
	estimateRowHeight = DEFAULT_VIRTUAL_ESTIMATE_ROW_HEIGHT,
	overscan = DEFAULT_VIRTUAL_OVERSCAN,
	maxHeight = DEFAULT_VIRTUAL_MAX_HEIGHT,
	className,
	tableClassName,
	containerClassName,
	emptyMessage,
	...props
}: DataTableVirtualContentProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"DataTableVirtualContent must be used within a <DataTableProvider> or <DataTable>, or given an explicit `table` prop.",
		);
	}

	const scrollContainerRef = React.useRef<HTMLDivElement | null>(null);

	const tableState = useDataTableSelector((state) => state, table);
	const density = tableState.density;

	const columnSizingVars = getColumnSizingVars(table);
	const headerGroups = table.getHeaderGroups();
	const footerGroups = table.getFooterGroups();
	const totalTableWidth = table.getTotalSize();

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
	const resizingEnabled = table.config.columnResizing.enabled;

	return (
		<div
			data-slot="data-table-virtual-content"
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
			<div
				ref={scrollContainerRef}
				data-slot="data-table-virtual-scroll-container"
				style={{ maxHeight: formatCssSize(maxHeight) }}
				className={cn(
					"relative w-full overflow-auto",
					containerClassName,
				)}
			>
				<table
					// biome-ignore lint/a11y/noRedundantRoles: Explicit table role required for Safari/VoiceOver when CSS display: grid is applied (ADR-010)
					role="table"
					aria-rowcount={totalRows + headerGroups.length}
					data-slot="table"
					style={{
						...columnSizingVars,
						display: "grid",
						width: "100%",
						minWidth: `${totalTableWidth}px`,
					}}
					className={cn(
						"w-full caption-bottom text-sm",
						tableClassName,
					)}
				>
					{CustomHeader ? (
						<CustomHeader table={table} />
					) : (
						<Table.Header
							role="rowgroup"
							style={{
								display: "grid",
								position: "sticky",
								top: 0,
								zIndex: 20,
							}}
							className="bg-background"
						>
							{headerGroups.map((headerGroup) => (
								<Table.Row
									key={headerGroup.id}
									role="row"
									style={{
										display: "flex",
										width: "100%",
									}}
									className="hover:bg-transparent"
								>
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
													role="columnheader"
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
														display: "flex",
														alignItems: "center",
														width: `var(--header-${header.id}-size)`,
														flexShrink: 0,
														zIndex: isPinned
															? 21
															: undefined,
													}}
													className={cn(
														"relative",
														getAlignClass(
															meta?.align,
														),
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
															onKeyDown={(
																event,
															) => {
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
																		(
																			prev,
																		) => ({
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

					<DataTableVirtualBody
						table={table}
						scrollElementRef={scrollContainerRef}
						estimateRowHeight={estimateRowHeight}
						overscan={overscan}
						maxHeight={maxHeight}
						loading={loading}
						error={error}
						onRetry={onRetry}
						onRowClick={onRowClick}
						slots={slots}
						components={components}
						emptyMessage={emptyMessage}
					/>

					{hasFooters && (
						<Table.Footer
							role="rowgroup"
							style={{
								display: "grid",
								position: "sticky",
								bottom: 0,
								zIndex: 10,
							}}
						>
							{footerGroups.map((footerGroup) => (
								<Table.Row
									key={footerGroup.id}
									role="row"
									style={{
										display: "flex",
										width: "100%",
									}}
								>
									{footerGroup.headers.map((header) => {
										const isPinned =
											header.column.getIsPinned();
										const pinningStyles =
											getColumnPinningStyles(
												header.column,
											);
										const meta =
											header.column.columnDef.meta;
										const hasCustomFooter =
											header.column.columnDef.footer !==
											undefined;
										const metaAggregation =
											meta?.aggregation;

										return (
											<Table.Cell
												key={header.id}
												role="cell"
												colSpan={header.colSpan}
												data-pinned={
													isPinned || undefined
												}
												style={{
													...pinningStyles,
													display: "flex",
													alignItems: "center",
													width: `var(--col-${header.column.id}-size)`,
													flexShrink: 0,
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
																	header
																		.column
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
				</table>
			</div>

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
