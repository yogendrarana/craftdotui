"use client";

import * as React from "react";
import {
	DndContext,
	KeyboardSensor,
	PointerSensor,
	TouchSensor,
	closestCenter,
	useSensor,
	useSensors,
	type DragEndEvent,
	type DraggableAttributes,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
	SortableContext,
	sortableKeyboardCoordinates,
	useSortable,
	verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Row, RowData } from "@tanstack/react-table";
import { GripVerticalIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { Table } from "@craftdotui/craftui/components/table";
import {
	DataTableEmptyState,
	getColumnPinningClasses,
	getColumnPinningStyles,
	isInteractiveElement,
	type DataTableBodyProps,
	type DataTableColumnDef,
	type DataTableFeatures,
	type DataTableInstance,
	type DataTableSlots,
} from "@craftdotui/craftui/components/data-table";
import { reorderRowsById } from "./utils";

/* -------------------------------------------------------------------------- */
/* Constants & Row Drag Handle Context                                        */
/* -------------------------------------------------------------------------- */

export const ROW_DRAG_COLUMN_ID = "_drag" as const;

type SortableListeners = ReturnType<typeof useSortable>["listeners"];

interface RowDragHandleContextValue {
	attributes: DraggableAttributes;
	listeners: SortableListeners;
	isDragging: boolean;
	disabled: boolean;
	rowId: string;
}

const RowDragHandleContext =
	React.createContext<RowDragHandleContextValue | null>(null);

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getAlignClass(align?: "left" | "center" | "right"): string {
	if (align === "center") return "text-center";
	if (align === "right") return "text-right";
	return "text-left";
}

/* -------------------------------------------------------------------------- */
/* DataTableRowDragHandle                                                     */
/* -------------------------------------------------------------------------- */

export interface DataTableRowDragHandleProps {
	/** Accessible label for the drag handle button. Defaults to `"Drag to reorder row"`. */
	label?: string;
	/** Additional class name applied to the drag handle button. */
	className?: string;
}

/**
 * Drag handle button bound to the enclosing draggable row's `@dnd-kit` sortable
 * context. Marked with `data-row-click-ignore` so dragging never triggers `onRowClick`.
 */
export function DataTableRowDragHandle({
	label = "Drag to reorder row",
	className,
}: DataTableRowDragHandleProps) {
	const context = React.useContext(RowDragHandleContext);

	return (
		<div
			className="flex items-center justify-center"
			data-row-click-ignore=""
		>
			<Button
				variant="ghost"
				size="icon-xs"
				data-slot="data-table-row-drag-handle"
				data-row-click-ignore=""
				data-dragging={context?.isDragging ? "" : undefined}
				disabled={!context || context.disabled}
				aria-label={label}
				className={cn(
					"size-7 cursor-grab text-muted-foreground hover:text-foreground active:cursor-grabbing",
					context?.isDragging && "cursor-grabbing text-foreground",
					className,
				)}
				onClick={(event) => event.stopPropagation()}
				{...(context?.attributes ?? {})}
				{...(context?.listeners ?? {})}
			>
				<GripVerticalIcon aria-hidden="true" className="size-3.5" />
			</Button>
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/* createRowDragColumn                                                        */
/* -------------------------------------------------------------------------- */

export interface CreateRowDragColumnOptions {
	/** Accessible label for each row's drag handle button. */
	label?: string;
	/** Column width in pixels. Defaults to `40`. */
	size?: number;
}

/**
 * Creates a non-sortable, non-hideable, non-exportable display column (`id: "_drag"`)
 * that renders `<DataTableRowDragHandle />` in each row.
 */
export function createRowDragColumn<TData extends RowData = RowData>(
	options?: CreateRowDragColumnOptions,
): DataTableColumnDef<TData, unknown> {
	const size = options?.size ?? 40;
	const handleLabel = options?.label;

	return {
		id: ROW_DRAG_COLUMN_ID,
		size,
		minSize: Math.min(36, size),
		maxSize: Math.max(48, size),
		enableSorting: false,
		enableHiding: false,
		enableResizing: false,
		enableGrouping: false,
		meta: {
			label: "Reorder",
			align: "center",
			exportable: false,
		},
		header: () => <span className="sr-only">Reorder</span>,
		cell: () => <DataTableRowDragHandle label={handleLabel} />,
	};
}

/* -------------------------------------------------------------------------- */
/* Sortable Body Row                                                          */
/* -------------------------------------------------------------------------- */

interface SortableBodyRowProps<TData extends RowData> {
	row: Row<DataTableFeatures, TData>;
	table: DataTableInstance<TData>;
	colSpan: number;
	disabled: boolean;
	onRowClick?: (
		row: Row<DataTableFeatures, TData>,
		event: React.MouseEvent<HTMLTableRowElement>,
	) => void;
	slots?: DataTableSlots<TData>;
}

function SortableBodyRow<TData extends RowData>({
	row,
	table,
	colSpan,
	disabled,
	onRowClick,
	slots,
}: SortableBodyRowProps<TData>) {
	const isGroupedRow = row.getIsGrouped();
	const rowDragDisabled = disabled || isGroupedRow;

	const {
		attributes,
		listeners,
		setNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({
		id: row.id,
		disabled: rowDragDisabled,
	});

	const handleContextValue = React.useMemo<RowDragHandleContextValue>(
		() => ({
			attributes,
			listeners,
			isDragging,
			disabled: rowDragDisabled,
			rowId: row.id,
		}),
		[attributes, listeners, isDragging, rowDragDisabled, row.id],
	);

	const isSelected = row.getIsSelected();
	const isExpanded = row.getIsExpanded();
	const rowPinningEnabled = table.config.rowPinning.enabled;
	const pinnedPosition = rowPinningEnabled ? row.getIsPinned() : false;

	const style: React.CSSProperties = {
		transform: CSS.Translate.toString(transform),
		transition,
	};

	return (
		<RowDragHandleContext.Provider value={handleContextValue}>
			<Table.Row
				ref={setNodeRef}
				style={style}
				data-slot="data-table-draggable-row"
				data-state={isSelected ? "selected" : undefined}
				data-pinned={pinnedPosition || undefined}
				data-grouped={isGroupedRow ? "" : undefined}
				data-dragging={isDragging ? "" : undefined}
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
					isDragging &&
						"relative z-20 bg-background opacity-85 ring-2 ring-primary/40 shadow-md",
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
					const isPlaceholderCell = cell.getIsPlaceholder();

					return (
						<Table.Cell
							key={cell.id}
							data-pinned={isPinned || undefined}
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
							{isPlaceholderCell ? null : (
								<table.FlexRender cell={cell} />
							)}
						</Table.Cell>
					);
				})}
			</Table.Row>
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
		</RowDragHandleContext.Provider>
	);
}

/* -------------------------------------------------------------------------- */
/* createDraggableDataTableBody                                               */
/* -------------------------------------------------------------------------- */

export interface CreateDraggableDataTableBodyOptions<
	TData extends RowData = RowData,
> {
	/** Called with the reordered data array after a row drop completes. */
	onRowOrderChange: (nextData: TData[]) => void;
	/**
	 * Resolves a stable string ID for each data item.
	 * Defaults to `table.options.getRowId?.(row, index) ?? String(index)`.
	 */
	getRowId?: (row: TData, index: number) => string;
	/** Disables row dragging when `true`. */
	disabled?: boolean;
}

/**
 * Factory that returns a `DataTableBodyProps<TData>`-compatible component for
 * `<DataTable components={{ body: DraggableBody }} />` with vertical drag-and-drop
 * row reordering powered by `@dnd-kit`.
 */
export function createDraggableDataTableBody<TData extends RowData = RowData>(
	options: CreateDraggableDataTableBodyOptions<TData>,
): React.ComponentType<DataTableBodyProps<TData>> {
	function DraggableDataTableBody({
		table,
		onRowClick,
		slots,
		components,
	}: DataTableBodyProps<TData>) {
		const dndId = React.useId();
		const disabled = options.disabled ?? false;

		const sensors = useSensors(
			useSensor(PointerSensor, {
				activationConstraint: { distance: 4 },
			}),
			useSensor(TouchSensor, {
				activationConstraint: { delay: 150, tolerance: 5 },
			}),
			useSensor(KeyboardSensor, {
				coordinateGetter: sortableKeyboardCoordinates,
			}),
		);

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

		const rowIds = React.useMemo(() => rows.map((row) => row.id), [rows]);

		const handleDragEnd = React.useCallback(
			(event: DragEndEvent) => {
				if (disabled) return;
				const { active, over } = event;
				if (!over || active.id === over.id) return;

				const sourceData = table.options.data;
				const resolveId =
					options.getRowId ??
					((row: TData, index: number) =>
						table.options.getRowId?.(row, index) ?? String(index));

				const nextData = reorderRowsById(
					sourceData,
					resolveId,
					String(active.id),
					String(over.id),
				);

				if (nextData !== sourceData) {
					options.onRowOrderChange(nextData);
				}
			},
			[disabled, table],
		);

		const CustomEmptyState = components?.emptyState;

		// Portal @dnd-kit's hidden describedBy & liveRegion <div>s into document.body
		// on client mount so they are never emitted as direct children of <table>.
		const dndAccessibility = React.useMemo(
			() => ({
				container:
					typeof document !== "undefined"
						? (document.body ?? undefined)
						: undefined,
			}),
			[],
		);

		return (
			<DndContext
				id={dndId}
				accessibility={dndAccessibility}
				sensors={sensors}
				collisionDetection={closestCenter}
				modifiers={[restrictToVerticalAxis]}
				onDragEnd={handleDragEnd}
			>
				<Table.Body data-slot="data-table-draggable-body">
					{rows.length === 0 ? (
						<Table.Row className="hover:bg-transparent">
							<Table.Cell colSpan={colSpan} className="p-4">
								{CustomEmptyState ? (
									<CustomEmptyState />
								) : (
									<DataTableEmptyState />
								)}
							</Table.Cell>
						</Table.Row>
					) : (
						<SortableContext
							items={rowIds}
							strategy={verticalListSortingStrategy}
						>
							{rows.map((row) => (
								<SortableBodyRow
									key={row.id}
									row={row}
									table={table}
									colSpan={colSpan}
									disabled={disabled}
									onRowClick={onRowClick}
									slots={slots}
								/>
							))}
						</SortableContext>
					)}
				</Table.Body>
			</DndContext>
		);
	}

	DraggableDataTableBody.displayName = "DraggableDataTableBody";
	return DraggableDataTableBody;
}
