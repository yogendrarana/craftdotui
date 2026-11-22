"use client";

import type * as React from "react";
import {
	ArrowDownToLineIcon,
	ArrowUpToLineIcon,
	MoreHorizontalIcon,
	PinOffIcon,
} from "lucide-react";
import type { Row, RowData } from "@tanstack/react-table";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { Menu } from "@craftdotui/baseui/components/menu";
import { useOptionalDataTableContext } from "./context";
import type { DataTableFeatures, DataTableInstance } from "./types";

/* -------------------------------------------------------------------------- */
/* DataTableRowActions                                                        */
/* -------------------------------------------------------------------------- */

export interface DataTableRowActionsProps<TData extends RowData = RowData> {
	/** The TanStack Table row this action menu targets. */
	row: Row<DataTableFeatures, TData>;
	/** Optional explicit table instance; defaults to `useOptionalDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Custom menu items (`Menu.Item`, `Menu.Separator`, etc.). */
	children?: React.ReactNode;
	/** Whether to include built-in row pinning actions when `rowPinning` is enabled. Defaults to `true`. */
	showPinActions?: boolean;
	/** Accessible label for the trigger button. Defaults to `"Open row actions"`. */
	triggerLabel?: string;
	/** Alignment of the menu popup relative to the trigger. Defaults to `"end"`. */
	align?: "start" | "center" | "end";
	/** Additional class name applied to the menu popup content. */
	className?: string;
}

export function DataTableRowActions<TData extends RowData = RowData>({
	row,
	table: explicitTable,
	children,
	showPinActions = true,
	triggerLabel = "Open row actions",
	align = "end",
	className,
}: DataTableRowActionsProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const resolvedTable = explicitTable ?? contextTable;

	const canPin =
		showPinActions &&
		(resolvedTable?.config.rowPinning.enabled ?? false) &&
		row.getCanPin();
	const pinnedPosition = canPin ? row.getIsPinned() : false;

	return (
		<Menu.Root>
			<Menu.Trigger
				render={
					<Button
						variant="ghost"
						size="icon-xs"
						aria-label={triggerLabel}
						data-slot="data-table-row-actions-trigger"
						data-row-click-ignore=""
						className="data-popup-open:bg-muted"
					/>
				}
			>
				<MoreHorizontalIcon className="size-4" />
			</Menu.Trigger>
			<Menu.Content
				className={cn("w-44", className)}
				positionerProps={{ align }}
			>
				{children}
				{children && canPin && <Menu.Separator />}
				{canPin && (
					<>
						{pinnedPosition !== "top" && (
							<Menu.Item onClick={() => row.pin("top")}>
								<ArrowUpToLineIcon className="size-3.5 text-muted-foreground" />
								<span>Pin to top</span>
							</Menu.Item>
						)}
						{pinnedPosition !== "bottom" && (
							<Menu.Item onClick={() => row.pin("bottom")}>
								<ArrowDownToLineIcon className="size-3.5 text-muted-foreground" />
								<span>Pin to bottom</span>
							</Menu.Item>
						)}
						{pinnedPosition && (
							<Menu.Item onClick={() => row.pin(false)}>
								<PinOffIcon className="size-3.5 text-muted-foreground" />
								<span>Unpin</span>
							</Menu.Item>
						)}
					</>
				)}
			</Menu.Content>
		</Menu.Root>
	);
}
