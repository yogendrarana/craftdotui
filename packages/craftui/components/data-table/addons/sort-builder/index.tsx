"use client";

import * as React from "react";
import {
	DndContext,
	KeyboardSensor,
	PointerSensor,
	closestCenter,
	useSensor,
	useSensors,
	type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
	SortableContext,
	arrayMove,
	sortableKeyboardCoordinates,
	useSortable,
	verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type {
	Column,
	ColumnSort,
	RowData,
	SortingState,
} from "@tanstack/react-table";
import {
	ArrowUpDownIcon,
	GripVerticalIcon,
	PlusIcon,
	RotateCcwIcon,
	Trash2Icon,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { Popover } from "@craftdotui/baseui/components/popover";
import { Select } from "@craftdotui/baseui/components/select";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	useDataTableSelector,
	useOptionalDataTableContext,
	type DataTableColumnMeta,
	type DataTableFeatures,
	type DataTableInstance,
} from "@craftdotui/craftui/components/data-table";

/* -------------------------------------------------------------------------- */
/* Pure Sorting State Helpers                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Reorders a `SortingState` array by moving `activeId` to the index of `overId`.
 */
export function reorderSortingState(
	sorting: SortingState,
	activeId: string,
	overId: string,
): SortingState {
	if (activeId === overId) return sorting;
	const oldIndex = sorting.findIndex((item) => item.id === activeId);
	const newIndex = sorting.findIndex((item) => item.id === overId);
	if (oldIndex === -1 || newIndex === -1) return sorting;
	return arrayMove(sorting, oldIndex, newIndex);
}

/**
 * Appends a sort entry for `columnId` if it is not already present in `sorting`.
 */
export function addSortColumn(
	sorting: SortingState,
	columnId: string,
	desc = false,
): SortingState {
	if (sorting.some((item) => item.id === columnId)) return sorting;
	return [...sorting, { id: columnId, desc }];
}

/**
 * Updates the column ID and/or direction of an existing sort entry.
 * Prevents duplicate column IDs in the resulting `SortingState`.
 */
export function updateSortColumn(
	sorting: SortingState,
	currentId: string,
	patch: { id?: string; desc?: boolean },
): SortingState {
	const index = sorting.findIndex((item) => item.id === currentId);
	if (index === -1) return sorting;

	const existing = sorting[index];
	if (!existing) return sorting;

	const nextId = patch.id ?? existing.id;
	const nextDesc = patch.desc ?? existing.desc;

	if (nextId !== currentId && sorting.some((item) => item.id === nextId)) {
		return sorting;
	}

	if (nextId === existing.id && nextDesc === existing.desc) {
		return sorting;
	}

	const next = [...sorting];
	next[index] = { id: nextId, desc: nextDesc };
	return next;
}

/**
 * Removes the sort entry matching `columnId` from `sorting`.
 */
export function removeSortColumn(
	sorting: SortingState,
	columnId: string,
): SortingState {
	if (!sorting.some((item) => item.id === columnId)) return sorting;
	return sorting.filter((item) => item.id !== columnId);
}

/* -------------------------------------------------------------------------- */
/* Internal Column Helpers                                                    */
/* -------------------------------------------------------------------------- */

interface SortableColumnOption {
	id: string;
	label: string;
}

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

const DIRECTION_OPTIONS = [
	{ value: "asc", label: "Asc" },
	{ value: "desc", label: "Desc" },
] as const;

/* -------------------------------------------------------------------------- */
/* Sortable Sort Row                                                          */
/* -------------------------------------------------------------------------- */

interface SortableSortRowProps {
	sort: ColumnSort;
	availableColumns: SortableColumnOption[];
	columnLabelMap: Map<string, string>;
	onUpdate: (
		currentId: string,
		patch: { id?: string; desc?: boolean },
	) => void;
	onRemove: (columnId: string) => void;
}

function SortableSortRow({
	sort,
	availableColumns,
	columnLabelMap,
	onUpdate,
	onRemove,
}: SortableSortRowProps) {
	const {
		attributes,
		listeners,
		setNodeRef,
		transform,
		transition,
		isDragging,
	} = useSortable({ id: sort.id });

	const style: React.CSSProperties = {
		transform: CSS.Transform.toString(transform),
		transition,
	};

	const currentLabel = columnLabelMap.get(sort.id) ?? sort.id;
	const directionValue = sort.desc ? "desc" : "asc";
	const directionLabel = sort.desc ? "Desc" : "Asc";

	const columnItems = React.useMemo(
		() =>
			availableColumns.map((col) => ({
				value: col.id,
				label: col.label,
			})),
		[availableColumns],
	);

	return (
		<li
			ref={setNodeRef}
			style={style}
			data-slot="data-table-sort-builder-row"
			data-dragging={isDragging ? "" : undefined}
			className={cn(
				"flex items-center gap-2 rounded-md",
				isDragging && "z-10 bg-popover opacity-80 shadow-sm",
			)}
		>
			<Select.Root
				value={sort.id}
				items={columnItems}
				onValueChange={(value) => {
					if (typeof value === "string" && value !== sort.id) {
						onUpdate(sort.id, { id: value });
					}
				}}
			>
				<Select.Trigger
					size="sm"
					aria-label="Sort column"
					className="h-7.5 min-h-7.5 w-full min-w-0 flex-1 text-xs"
				>
					<Select.Value>{currentLabel}</Select.Value>
				</Select.Trigger>
				<Select.Content alignItemWithTrigger={false}>
					{availableColumns.map((col) => (
						<Select.Item key={col.id} value={col.id}>
							{col.label}
						</Select.Item>
					))}
				</Select.Content>
			</Select.Root>

			<Select.Root
				value={directionValue}
				items={DIRECTION_OPTIONS}
				onValueChange={(value) => {
					if (value === "asc" || value === "desc") {
						onUpdate(sort.id, { desc: value === "desc" });
					}
				}}
			>
				<Select.Trigger
					size="sm"
					aria-label={`Sort direction for ${currentLabel}`}
					className="h-7.5 min-h-7.5 w-24 shrink-0 text-xs"
				>
					<Select.Value>{directionLabel}</Select.Value>
				</Select.Trigger>
				<Select.Content alignItemWithTrigger={false}>
					<Select.Item value="asc">Asc</Select.Item>
					<Select.Item value="desc">Desc</Select.Item>
				</Select.Content>
			</Select.Root>

			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={`Remove ${currentLabel} sort`}
				className="shrink-0 text-muted-foreground hover:text-destructive"
				onClick={() => onRemove(sort.id)}
			>
				<Trash2Icon className="size-3.5" />
			</Button>

			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={`Drag to reorder ${currentLabel} sort`}
				className="shrink-0 cursor-grab text-muted-foreground active:cursor-grabbing"
				{...attributes}
				{...listeners}
			>
				<GripVerticalIcon className="size-3.5" />
			</Button>
		</li>
	);
}

/* -------------------------------------------------------------------------- */
/* DataTableSortBuilder                                                       */
/* -------------------------------------------------------------------------- */

export interface DataTableSortBuilderProps<TData extends RowData = RowData> {
	/** Optional explicit table instance; defaults to `useOptionalDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Trigger button label. Defaults to `"Sort"`. */
	label?: string;
	/** Popover alignment relative to trigger. Defaults to `"end"`. */
	align?: "start" | "center" | "end";
	/** Additional class name for the trigger button. */
	className?: string;
	/** Additional class name for the popover content. */
	contentClassName?: string;
}

export function DataTableSortBuilder<TData extends RowData = RowData>({
	table: explicitTable,
	label = "Sort",
	align = "end",
	className,
	contentClassName,
}: DataTableSortBuilderProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"DataTableSortBuilder must be used within a <DataTableProvider> or <DataTable>, or given an explicit `table` prop.",
		);
	}

	const sorting = useDataTableSelector((state) => state.sorting, table);

	const sensors = useSensors(
		useSensor(PointerSensor, {
			activationConstraint: { distance: 4 },
		}),
		useSensor(KeyboardSensor, {
			coordinateGetter: sortableKeyboardCoordinates,
		}),
	);

	const sortableColumns = React.useMemo<SortableColumnOption[]>(() => {
		return table
			.getAllLeafColumns()
			.filter((column) => column.getCanSort())
			.map((column) => ({
				id: column.id,
				label: getColumnLabel(column),
			}));
	}, [table]);

	const columnLabelMap = React.useMemo(() => {
		const map = new Map<string, string>();
		for (const col of sortableColumns) {
			map.set(col.id, col.label);
		}
		return map;
	}, [sortableColumns]);

	const activeSortIds = React.useMemo(
		() => new Set(sorting.map((item) => item.id)),
		[sorting],
	);

	const nextUnusedColumn = React.useMemo(
		() => sortableColumns.find((col) => !activeSortIds.has(col.id)),
		[sortableColumns, activeSortIds],
	);

	const maxMultiSortColCount = table.config.sorting.maxMultiSortColCount;
	const multiSortEnabled = table.config.sorting.multiSort;

	const isMaxReached =
		(maxMultiSortColCount !== undefined &&
			sorting.length >= maxMultiSortColCount) ||
		(!multiSortEnabled && sorting.length >= 1);

	const canAddSort = Boolean(nextUnusedColumn) && !isMaxReached;

	const handleAddSort = React.useCallback(() => {
		if (!nextUnusedColumn || isMaxReached) return;
		table.setSorting((prev) =>
			addSortColumn(prev, nextUnusedColumn.id, false),
		);
	}, [table, nextUnusedColumn, isMaxReached]);

	const handleUpdateSort = React.useCallback(
		(currentId: string, patch: { id?: string; desc?: boolean }) => {
			table.setSorting((prev) =>
				updateSortColumn(prev, currentId, patch),
			);
		},
		[table],
	);

	const handleRemoveSort = React.useCallback(
		(columnId: string) => {
			table.setSorting((prev) => removeSortColumn(prev, columnId));
		},
		[table],
	);

	const handleResetSorting = React.useCallback(() => {
		table.setSorting([]);
	}, [table]);

	const handleDragEnd = React.useCallback(
		(event: DragEndEvent) => {
			const { active, over } = event;
			if (!over || active.id === over.id) return;
			table.setSorting((prev) =>
				reorderSortingState(prev, String(active.id), String(over.id)),
			);
		},
		[table],
	);

	if (!table.config.sorting.enabled) {
		return null;
	}

	return (
		<Popover.Root>
			<Popover.Trigger
				render={
					<Button
						variant="outline"
						size="sm"
						data-slot="data-table-sort-builder-trigger"
						className={cn("gap-1.5", className)}
					/>
				}
			>
				<ArrowUpDownIcon className="size-3.5 text-muted-foreground" />
				<span>{label}</span>
				{sorting.length > 0 && (
					<Badge
						variant="secondary"
						size="sm"
						data-slot="data-table-sort-builder-count"
						className="h-4.5 min-w-4.5 px-1 font-mono text-[11px]"
					>
						{sorting.length}
					</Badge>
				)}
			</Popover.Trigger>

			<Popover.Content
				hasArrow={false}
				positionerProps={{ align, sideOffset: 6 }}
				data-slot="data-table-sort-builder-content"
				className={cn(
					"w-96 max-w-[calc(100vw-2rem)] space-y-0 p-0",
					contentClassName,
				)}
			>
				<div className="flex flex-col gap-3 pt-4">
					<div className="flex items-center justify-between gap-2 px-4">
						<Popover.Title className="text-sm font-medium">
							Sort by
						</Popover.Title>
						{sorting.length > 0 && (
							<span className="text-xs text-muted-foreground">
								Drag to reorder priority
							</span>
						)}
					</div>

					{sorting.length === 0 ? (
						<p
							data-slot="data-table-sort-builder-empty"
							className="px-4 text-sm text-muted-foreground"
						>
							No sorting applied. Add a sort rule to order rows by
							one or more columns.
						</p>
					) : (
						<DndContext
							sensors={sensors}
							collisionDetection={closestCenter}
							modifiers={[restrictToVerticalAxis]}
							onDragEnd={handleDragEnd}
						>
							<SortableContext
								items={sorting.map((item) => item.id)}
								strategy={verticalListSortingStrategy}
							>
								<ol
									aria-label="Active sort rules"
									className="m-0 flex list-none flex-col gap-2.5 px-4 py-0"
								>
									{sorting.map((sort) => {
										const availableColumns =
											sortableColumns.filter(
												(col) =>
													col.id === sort.id ||
													!activeSortIds.has(col.id),
											);
										return (
											<SortableSortRow
												key={sort.id}
												sort={sort}
												availableColumns={
													availableColumns
												}
												columnLabelMap={columnLabelMap}
												onUpdate={handleUpdateSort}
												onRemove={handleRemoveSort}
											/>
										);
									})}
								</ol>
							</SortableContext>
						</DndContext>
					)}

					<div className="flex items-center gap-2 border-t border-border px-4 py-3">
						<Button
							variant="default"
							size="sm"
							disabled={!canAddSort}
							onClick={handleAddSort}
						>
							<PlusIcon className="size-3.5" />
							<span>Add sort</span>
						</Button>

						{sorting.length > 0 && (
							<Button
								variant="outline"
								size="sm"
								onClick={handleResetSorting}
							>
								<RotateCcwIcon className="size-3.5" />
								<span>Reset sorting</span>
							</Button>
						)}
					</div>
				</div>
			</Popover.Content>
		</Popover.Root>
	);
}
