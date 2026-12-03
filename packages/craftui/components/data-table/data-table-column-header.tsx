"use client";

import type * as React from "react";
import {
	ArrowDownIcon,
	ArrowLeftIcon,
	ArrowRightIcon,
	ArrowUpIcon,
	ChevronsUpDownIcon,
	EllipsisVerticalIcon,
	EyeOffIcon,
	GripVerticalIcon,
	LayersIcon,
	PinIcon,
	PinOffIcon,
	RotateCcwIcon,
} from "lucide-react";
import type { Column, Header, RowData } from "@tanstack/react-table";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { Menu } from "@craftdotui/baseui/components/menu";
import { toggleColumnGrouping } from "./aggregations";
import { useOptionalDataTableContext } from "./context";
import { SYSTEM_COLUMN_IDS } from "./system-columns";
import type { DataTableFeatures, DataTableInstance } from "./types";

const SYSTEM_COLUMN_ID_SET = new Set<string>(Object.values(SYSTEM_COLUMN_IDS));

/* -------------------------------------------------------------------------- */
/* DataTableColumnHeader                                                      */
/* -------------------------------------------------------------------------- */

export interface DataTableColumnHeaderProps<
	TData extends RowData = RowData,
	TValue = unknown,
> extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
	column: Column<DataTableFeatures, TData, TValue>;
	/** Optional TanStack Header instance (enables rendering the resize handle inside custom headers). */
	header?: Header<DataTableFeatures, TData, TValue>;
	/** Optional explicit table instance; defaults to `useDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Custom header label; defaults to `column.columnDef.meta.label` or string header/id. */
	title?: React.ReactNode;
	/** Whether to render the column action menu (sort, pin, hide). Defaults to `true`. */
	enableMenu?: boolean;
	/** Whether to render the resize handle when `header` is provided. Defaults to `true`. */
	enableResizing?: boolean;
}

export function DataTableColumnHeader<
	TData extends RowData = RowData,
	TValue = unknown,
>({
	column,
	header,
	table: explicitTable,
	title,
	enableMenu = true,
	enableResizing = true,
	className,
	...props
}: DataTableColumnHeaderProps<TData, TValue>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const resolvedTable = explicitTable ?? contextTable;

	const meta = column.columnDef.meta;
	const Icon = meta?.icon;
	const resolvedTitle =
		title ??
		meta?.label ??
		(typeof column.columnDef.header === "string"
			? column.columnDef.header
			: column.id);

	const canSort =
		column.getCanSort() && (resolvedTable?.config.sorting.enabled ?? true);
	const canPin =
		column.getCanPin() &&
		(resolvedTable?.config.columnPinning.enabled ?? true);
	const canHide =
		column.getCanHide() &&
		(resolvedTable?.config.columnVisibility.enabled ?? true);
	const canGroup =
		Boolean(resolvedTable?.config.grouping.enabled) &&
		column.getCanGroup() &&
		!SYSTEM_COLUMN_ID_SET.has(column.id);

	const isSorted = column.getIsSorted();
	const isPinned = column.getIsPinned();
	const isGrouped = canGroup && column.getIsGrouped();

	const canReorder =
		Boolean(resolvedTable) &&
		(resolvedTable?.config.columnOrdering.enabled ?? true) &&
		!isPinned &&
		!SYSTEM_COLUMN_ID_SET.has(column.id);

	const movableColumns = canReorder
		? (resolvedTable
				?.getVisibleLeafColumns()
				.filter(
					(col) =>
						!col.getIsPinned() && !SYSTEM_COLUMN_ID_SET.has(col.id),
				) ?? [])
		: [];
	const movableIndex = movableColumns.findIndex(
		(col) => col.id === column.id,
	);
	const canMove =
		canReorder && movableColumns.length > 1 && movableIndex !== -1;
	const canMoveLeft = canMove && movableIndex > 0;
	const canMoveRight = canMove && movableIndex < movableColumns.length - 1;

	const moveColumn = (direction: -1 | 1) => {
		if (!resolvedTable) return;
		const neighbor = movableColumns[movableIndex + direction];
		if (!neighbor) return;

		resolvedTable.setColumnOrder((prev) => {
			const allIds = resolvedTable
				.getAllLeafColumns()
				.map((col) => col.id);
			const next = prev.length > 0 ? [...prev] : [...allIds];
			for (const id of allIds) {
				if (!next.includes(id)) next.push(id);
			}
			const fromIdx = next.indexOf(column.id);
			const toIdx = next.indexOf(neighbor.id);
			if (fromIdx === -1 || toIdx === -1) return prev;
			next.splice(fromIdx, 1);
			next.splice(toIdx, 0, column.id);
			return next;
		});
	};

	const hasMenu =
		enableMenu && (canSort || canPin || canMove || canGroup || canHide);

	const alignClass =
		meta?.align === "right"
			? "justify-end"
			: meta?.align === "center"
				? "justify-center"
				: "justify-start";

	const showResizeHandle =
		Boolean(header) &&
		enableResizing &&
		column.getCanResize() &&
		(resolvedTable?.config.columnResizing.enabled ?? true);

	const sortIndicator = canSort ? (
		isSorted === "asc" ? (
			<ArrowUpIcon
				aria-hidden="true"
				className="size-3.5 shrink-0 text-foreground"
			/>
		) : isSorted === "desc" ? (
			<ArrowDownIcon
				aria-hidden="true"
				className="size-3.5 shrink-0 text-foreground"
			/>
		) : (
			<ChevronsUpDownIcon
				aria-hidden="true"
				className="size-3.5 shrink-0 text-muted-foreground/70"
			/>
		)
	) : (
		<EllipsisVerticalIcon
			aria-hidden="true"
			className="size-3.5 shrink-0 text-muted-foreground/70"
		/>
	);

	return (
		<div
			data-slot="data-table-column-header"
			data-sort={isSorted || "none"}
			data-pinned={isPinned || undefined}
			className={cn(
				"relative flex items-center gap-1.5",
				alignClass,
				className,
			)}
			{...props}
		>
			{hasMenu ? (
				<Menu.Root>
					<Menu.Trigger
						render={
							<Button
								variant="ghost"
								size="sm"
								className={cn(
									"h-8 px-2 font-medium text-foreground data-popup-open:bg-muted",
									meta?.align === "right"
										? "-mr-2"
										: meta?.align === "center"
											? undefined
											: "-ml-2",
								)}
							/>
						}
					>
						{Icon && (
							<Icon
								aria-hidden="true"
								className="size-3.5 shrink-0 text-muted-foreground"
							/>
						)}
						<span className="truncate">{resolvedTitle}</span>
						{sortIndicator}
					</Menu.Trigger>
					<Menu.Content
						className="w-40"
						positionerProps={{ align: "start" }}
					>
						{canSort && (
							<>
								<Menu.Item
									onClick={() => column.toggleSorting(false)}
								>
									<ArrowUpIcon
										aria-hidden="true"
										className="size-3.5 text-muted-foreground"
									/>
									<span>Asc</span>
								</Menu.Item>
								<Menu.Item
									onClick={() => column.toggleSorting(true)}
								>
									<ArrowDownIcon
										aria-hidden="true"
										className="size-3.5 text-muted-foreground"
									/>
									<span>Desc</span>
								</Menu.Item>
								{isSorted && (
									<Menu.Item
										onClick={() => column.clearSorting()}
									>
										<RotateCcwIcon
											aria-hidden="true"
											className="size-3.5 text-muted-foreground"
										/>
										<span>Clear sort</span>
									</Menu.Item>
								)}
							</>
						)}

						{canSort &&
							(canPin || canMove || canGroup || canHide) && (
								<Menu.Separator />
							)}

						{canPin && (
							<>
								{isPinned !== "start" && (
									<Menu.Item
										onClick={() => column.pin("start")}
									>
										<PinIcon
											aria-hidden="true"
											className="size-3.5 text-muted-foreground"
										/>
										<span>Pin left</span>
									</Menu.Item>
								)}
								{isPinned !== "end" && (
									<Menu.Item
										onClick={() => column.pin("end")}
									>
										<PinIcon
											aria-hidden="true"
											className="size-3.5 text-muted-foreground"
										/>
										<span>Pin right</span>
									</Menu.Item>
								)}
								{isPinned && (
									<Menu.Item
										onClick={() => column.pin(false)}
									>
										<PinOffIcon
											aria-hidden="true"
											className="size-3.5 text-muted-foreground"
										/>
										<span>Unpin</span>
									</Menu.Item>
								)}
							</>
						)}

						{canPin && (canMove || canGroup || canHide) && (
							<Menu.Separator />
						)}

						{canMove && (
							<>
								<Menu.Item
									disabled={!canMoveLeft}
									onClick={() => moveColumn(-1)}
								>
									<ArrowLeftIcon
										aria-hidden="true"
										className="size-3.5 text-muted-foreground"
									/>
									<span>Move left</span>
								</Menu.Item>
								<Menu.Item
									disabled={!canMoveRight}
									onClick={() => moveColumn(1)}
								>
									<ArrowRightIcon
										aria-hidden="true"
										className="size-3.5 text-muted-foreground"
									/>
									<span>Move right</span>
								</Menu.Item>
							</>
						)}

						{canMove && (canGroup || canHide) && <Menu.Separator />}

						{canGroup && (
							<Menu.Item
								onClick={() =>
									resolvedTable &&
									toggleColumnGrouping(
										resolvedTable,
										column.id,
									)
								}
							>
								<LayersIcon
									aria-hidden="true"
									className="size-3.5 text-muted-foreground"
								/>
								<span>
									{isGrouped ? "Ungroup" : "Group by"}
								</span>
							</Menu.Item>
						)}

						{canGroup && canHide && <Menu.Separator />}

						{canHide && (
							<Menu.Item
								onClick={() => column.toggleVisibility(false)}
							>
								<EyeOffIcon
									aria-hidden="true"
									className="size-3.5 text-muted-foreground"
								/>
								<span>Hide column</span>
							</Menu.Item>
						)}
					</Menu.Content>
				</Menu.Root>
			) : (
				<div className="flex items-center gap-1.5">
					{Icon && (
						<Icon
							aria-hidden="true"
							className="size-3.5 shrink-0 text-muted-foreground"
						/>
					)}
					<span className="truncate">{resolvedTitle}</span>
				</div>
			)}

			{showResizeHandle && header && (
				<div
					role="separator"
					tabIndex={0}
					aria-orientation="vertical"
					aria-valuenow={Math.round(header.getSize())}
					aria-label={`Resize ${typeof resolvedTitle === "string" ? resolvedTitle : column.id} column`}
					data-slot="data-table-column-resizer"
					data-resizing={column.getIsResizing() ? "" : undefined}
					data-row-click-ignore=""
					onDoubleClick={() => column.resetSize()}
					onKeyDown={(event) => {
						if (
							event.key === "ArrowLeft" ||
							event.key === "ArrowRight"
						) {
							event.preventDefault();
							const delta = event.key === "ArrowRight" ? 10 : -10;
							const min = column.columnDef.minSize ?? 40;
							const max =
								column.columnDef.maxSize ??
								Number.MAX_SAFE_INTEGER;
							const nextSize = Math.min(
								max,
								Math.max(min, header.getSize() + delta),
							);
							resolvedTable?.setColumnSizing((prev) => ({
								...prev,
								[column.id]: nextSize,
							}));
						} else if (
							event.key === "Home" ||
							event.key === "Enter"
						) {
							event.preventDefault();
							column.resetSize();
						}
					}}
					onMouseDown={header.getResizeHandler()}
					onTouchStart={header.getResizeHandler()}
					className="group/resizer absolute top-0 -right-3 z-20 flex h-full w-3 translate-x-1/2 cursor-col-resize items-center justify-center select-none touch-none focus-visible:outline-none"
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
		</div>
	);
}
