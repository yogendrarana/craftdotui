"use client";

import type * as React from "react";
import { AlertCircleIcon, InboxIcon, RotateCcwIcon } from "lucide-react";
import { cn } from "cn";
import { Empty } from "@craftdotui/craftui/components/empty";
import { Skeleton } from "@craftdotui/craftui/components/skeleton";
import { Button } from "@craftdotui/baseui/components/button";
import { useOptionalDataTableContext } from "./context";

/* -------------------------------------------------------------------------- */
/* DataTableLoadingState                                                      */
/* -------------------------------------------------------------------------- */

export interface DataTableLoadingStateProps
	extends React.HTMLAttributes<HTMLDivElement> {
	/** Number of skeleton columns to render. Defaults to visible leaf column count or 4. */
	columns?: number;
	/** Number of skeleton rows to render. Defaults to 5. */
	rows?: number;
}

export function DataTableLoadingState({
	columns,
	rows = 5,
	className,
	...props
}: DataTableLoadingStateProps) {
	const contextTable = useOptionalDataTableContext();
	const columnCount = Math.max(
		columns ?? contextTable?.getVisibleLeafColumns().length ?? 4,
		1,
	);
	const rowCount = Math.max(rows, 1);

	return (
		<div
			role="status"
			aria-live="polite"
			aria-label="Loading table data"
			data-slot="data-table-loading-state"
			className={cn("flex w-full flex-col gap-3 py-2", className)}
			{...props}
		>
			{Array.from({ length: rowCount }).map((_, rowIndex) => (
				<div
					key={rowIndex}
					aria-hidden="true"
					className="grid gap-3"
					style={{
						gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))`,
					}}
				>
					{Array.from({ length: columnCount }).map((__, colIndex) => (
						<Skeleton
							key={colIndex}
							className="h-4 w-full rounded"
						/>
					))}
				</div>
			))}
			<span className="sr-only">Loading table data...</span>
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/* DataTableEmptyState                                                        */
/* -------------------------------------------------------------------------- */

export interface DataTableEmptyStateProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
	title?: React.ReactNode;
	description?: React.ReactNode;
	icon?: React.ReactNode;
	action?: React.ReactNode;
}

export function DataTableEmptyState({
	title = "No results found",
	description = "There are no records to display.",
	icon,
	action,
	className,
	...props
}: DataTableEmptyStateProps) {
	return (
		<Empty.Root
			data-slot="data-table-empty-state"
			className={cn("py-10 md:py-12", className)}
			{...props}
		>
			<Empty.Header>
				<Empty.Media variant="icon">
					{icon ?? (
						<InboxIcon aria-hidden="true" className="size-5" />
					)}
				</Empty.Media>
				{title && <Empty.Title>{title}</Empty.Title>}
				{description && (
					<Empty.Description>{description}</Empty.Description>
				)}
			</Empty.Header>
			{action && <Empty.Content>{action}</Empty.Content>}
		</Empty.Root>
	);
}

/* -------------------------------------------------------------------------- */
/* DataTableErrorState                                                        */
/* -------------------------------------------------------------------------- */

export interface DataTableErrorStateProps
	extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
	error: Error;
	onRetry?: () => void;
	title?: React.ReactNode;
	retryLabel?: React.ReactNode;
}

export function DataTableErrorState({
	error,
	onRetry,
	title = "Something went wrong",
	retryLabel = "Try again",
	className,
	...props
}: DataTableErrorStateProps) {
	return (
		<Empty.Root
			role="alert"
			data-slot="data-table-error-state"
			className={cn("py-10 md:py-12", className)}
			{...props}
		>
			<Empty.Header className="gap-1">
				<Empty.Media
					variant="icon"
					className="border-destructive/30 bg-destructive/10 text-destructive"
				>
					<AlertCircleIcon aria-hidden="true" className="size-5" />
				</Empty.Media>
				{title && <Empty.Title>{title}</Empty.Title>}
				<Empty.Description>
					{error.message || "Failed to load table data."}
				</Empty.Description>
			</Empty.Header>
			{onRetry && (
				<Empty.Content>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={onRetry}
					>
						<RotateCcwIcon
							aria-hidden="true"
							className="size-3.5"
						/>
						{retryLabel}
					</Button>
				</Empty.Content>
			)}
		</Empty.Root>
	);
}
