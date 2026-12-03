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
} from "@dnd-kit/core";
import { restrictToHorizontalAxis } from "@dnd-kit/modifiers";
import {
	SortableContext,
	horizontalListSortingStrategy,
	sortableKeyboardCoordinates,
	useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Header, RowData } from "@tanstack/react-table";
import { GripVerticalIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { Table } from "@craftdotui/craftui/components/table";
import {
	SYSTEM_COLUMN_IDS,
	getColumnPinningClasses,
	getColumnPinningStyles,
	type DataTableFeatures,
	type DataTableHeaderProps,
	type DataTableInstance,
} from "@craftdotui/craftui/components/data-table";
import { ROW_DRAG_COLUMN_ID } from "./row-dnd";
import { reorderColumnOrder } from "./utils";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const NON_REORDERABLE_COLUMN_IDS = new Set<string>([
	SYSTEM_COLUMN_IDS.SELECT,
	SYSTEM_COLUMN_IDS.EXPAND,
	SYSTEM_COLUMN_IDS.ACTIONS,
	ROW_DRAG_COLUMN_ID,
]);

function getAlignClass(align?: "left" | "center" | "right"): string {
	if (align === "center") return "text-center";
	if (align === "right") return "text-right";
	return "text-left";
}

function getFlexJustifyClass(align?: "left" | "center" | "right"): string {
	if (align === "center") return "justify-center";
	if (align === "right") return "justify-end";
	return "justify-start";
}

function getHeaderLabel<TData extends RowData>(
	header: Header<DataTableFeatures, TData, unknown>,
): string {
	const meta = header.column.columnDef.meta;
	if (meta?.label) return meta.label;
	if (typeof header.column.columnDef.header === "string") {
		return header.column.columnDef.header;
	}
	return header.column.id;
}

/* -------------------------------------------------------------------------- */
/* Draggable Table Head Cell                                                  */
/* -------------------------------------------------------------------------- */

interface DraggableTableHeadProps<TData extends RowData> {
	header: Header<DataTableFeatures, TData, unknown>;
	table: DataTableInstance<TData>;
	resizingEnabled: boolean;
	orderingEnabled: boolean;
	isLastHeader?: boolean;
}

function DraggableTableHead<TData extends RowData>({
	header,
	table,
	resizingEnabled,
	orderingEnabled,
	isLastHeader,
}: DraggableTableHeadProps<TData>) {
	const isPinned = header.column.getIsPinned();
	const isLeafHeader = header.subHeaders.length === 0;
	const isDraggable =
		orderingEnabled &&
		!header.isPlaceholder &&
		isLeafHeader &&
		!isPinned &&
		!NON_REORDERABLE_COLUMN_IDS.has(header.column.id);

	const {
		attributes,
		listeners,
		setNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({
		id: header.column.id,
		disabled: !isDraggable,
	});

	const canSort = header.column.getCanSort();
	const sorted = header.column.getIsSorted();
	const ariaSort = canSort
		? sorted === "asc"
			? ("ascending" as const)
			: sorted === "desc"
				? ("descending" as const)
				: ("none" as const)
		: undefined;

	const pinningStyles = getColumnPinningStyles(header.column);
	const meta = header.column.columnDef.meta;
	const canResize =
		!header.isPlaceholder &&
		resizingEnabled &&
		header.column.getCanResize();
	const label = getHeaderLabel(header);

	const style: React.CSSProperties = {
		...pinningStyles,
		width: `var(--header-${header.id}-size)`,
		minWidth: `var(--header-${header.id}-size)`,
		maxWidth: isPinned ? `var(--header-${header.id}-size)` : undefined,
		transform: isDraggable ? CSS.Translate.toString(transform) : undefined,
		transition: isDraggable ? transition : undefined,
	};

	return (
		<Table.Head
			ref={setNodeRef}
			scope={header.colSpan > 1 ? "colgroup" : "col"}
			colSpan={header.colSpan}
			aria-sort={ariaSort}
			data-slot="data-table-draggable-head"
			data-pinned={isPinned || undefined}
			data-dragging={isDragging ? "" : undefined}
			style={style}
			className={cn(
				"relative",
				getAlignClass(meta?.align),
				getColumnPinningClasses(header.column, "header"),
				isDragging &&
					"z-20 bg-background opacity-85 ring-2 ring-primary/40 shadow-sm",
				meta?.headerClassName,
			)}
		>
			{header.isPlaceholder ? null : isDraggable ? (
				<div
					className={cn(
						"flex items-center gap-1",
						getFlexJustifyClass(meta?.align),
					)}
				>
					<Button
						variant="ghost"
						size="icon-xs"
						data-slot="data-table-column-drag-handle"
						data-row-click-ignore=""
						aria-label={`Drag to reorder ${label} column`}
						className="size-6 shrink-0 cursor-grab text-muted-foreground hover:text-foreground active:cursor-grabbing"
						onClick={(event) => event.stopPropagation()}
						{...attributes}
						{...listeners}
					>
						<GripVerticalIcon
							aria-hidden="true"
							className="size-3.5"
						/>
					</Button>
					<div className="min-w-0 flex-1">
						<table.FlexRender header={header} />
					</div>
				</div>
			) : (
				<table.FlexRender header={header} />
			)}

			{canResize && (
				<div
					role="separator"
					tabIndex={0}
					aria-orientation="vertical"
					aria-valuenow={Math.round(header.getSize())}
					aria-label={`Resize ${label} column`}
					data-slot="data-table-column-resizer"
					data-resizing={
						header.column.getIsResizing() ? "" : undefined
					}
					data-row-click-ignore=""
					onDoubleClick={() => header.column.resetSize()}
					onKeyDown={(event) => {
						if (
							event.key === "ArrowLeft" ||
							event.key === "ArrowRight"
						) {
							event.preventDefault();
							const delta = event.key === "ArrowRight" ? 10 : -10;
							const min = header.column.columnDef.minSize ?? 40;
							const max =
								header.column.columnDef.maxSize ??
								Number.MAX_SAFE_INTEGER;
							const nextSize = Math.min(
								max,
								Math.max(min, header.getSize() + delta),
							);
							table.setColumnSizing((prev) => ({
								...prev,
								[header.column.id]: nextSize,
							}));
						} else if (
							event.key === "Home" ||
							event.key === "Enter"
						) {
							event.preventDefault();
							header.column.resetSize();
						}
					}}
					onMouseDown={header.getResizeHandler()}
					onTouchStart={header.getResizeHandler()}
					className={cn(
						"group/resizer absolute top-0 right-0 z-20 flex h-full w-3 cursor-col-resize items-center justify-center select-none touch-none focus-visible:outline-none",
						!isLastHeader && "translate-x-1/2",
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
}

/* -------------------------------------------------------------------------- */
/* DataTableDraggableHeader                                                   */
/* -------------------------------------------------------------------------- */

export type DataTableDraggableHeaderProps<TData extends RowData = RowData> =
	DataTableHeaderProps<TData>;

/**
 * Drop-in replacement for `<DataTable components={{ header: DataTableDraggableHeader }} />`
 * enabling horizontal drag-and-drop column reordering on non-pinned leaf headers.
 */
export function DataTableDraggableHeader<TData extends RowData = RowData>({
	table,
}: DataTableDraggableHeaderProps<TData>) {
	const dndId = React.useId();
	const headerGroups = table.getHeaderGroups();
	const resizingEnabled = table.config.columnResizing.enabled;
	const orderingEnabled = table.config.columnOrdering.enabled;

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

	const handleDragEnd = React.useCallback(
		(event: DragEndEvent) => {
			const { active, over } = event;
			if (!over || active.id === over.id) return;

			const allColumnIds = table
				.getAllLeafColumns()
				.map((column) => column.id);

			table.setColumnOrder((currentOrder) =>
				reorderColumnOrder(
					currentOrder,
					allColumnIds,
					String(active.id),
					String(over.id),
				),
			);
		},
		[table],
	);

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
			modifiers={[restrictToHorizontalAxis]}
			onDragEnd={handleDragEnd}
		>
			<Table.Header data-slot="data-table-draggable-header">
				{headerGroups.map((headerGroup) => {
					const sortableIds = headerGroup.headers.map(
						(header) => header.column.id,
					);

					return (
						<SortableContext
							key={headerGroup.id}
							items={sortableIds}
							strategy={horizontalListSortingStrategy}
						>
							<Table.Row>
								{headerGroup.headers.map(
									(header, headerIndex) => (
										<DraggableTableHead
											key={header.id}
											header={header}
											table={table}
											resizingEnabled={resizingEnabled}
											orderingEnabled={orderingEnabled}
											isLastHeader={
												headerIndex ===
												headerGroup.headers.length - 1
											}
										/>
									),
								)}
							</Table.Row>
						</SortableContext>
					);
				})}
			</Table.Header>
		</DndContext>
	);
}
