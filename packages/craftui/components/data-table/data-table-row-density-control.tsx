"use client";

import type { RowData } from "@tanstack/react-table";
import { CheckIcon, Rows3Icon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import {
	PopoverContent,
	PopoverRoot,
	PopoverTrigger,
} from "@craftdotui/baseui/components/popover";
import { useDataTableSelector, useOptionalDataTableContext } from "./context";
import type { DataTableDensity, DataTableInstance } from "./types";

/* -------------------------------------------------------------------------- */
/* Constants                                                                  */
/* -------------------------------------------------------------------------- */

const DENSITY_OPTIONS: ReadonlyArray<{
	value: DataTableDensity;
	label: string;
}> = [
	{ value: "compact", label: "Compact" },
	{ value: "default", label: "Default" },
	{ value: "comfortable", label: "Comfortable" },
];

/* -------------------------------------------------------------------------- */
/* DataTableRowDensityControl                                                 */
/* -------------------------------------------------------------------------- */

export interface DataTableRowDensityControlProps<
	TData extends RowData = RowData,
> {
	/** Optional explicit table instance; defaults to `useOptionalDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Additional class name for the trigger button. */
	className?: string;
	/** Popover alignment relative to the trigger. Defaults to `"end"`. */
	align?: "start" | "center" | "end";
}

/**
 * Built-in toolbar popover control for switching table row density
 * (`compact`, `default`, `comfortable`).
 */
export function DataTableRowDensityControl<TData extends RowData = RowData>({
	table: explicitTable,
	className,
	align = "end",
}: DataTableRowDensityControlProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"DataTableRowDensityControl must be used within a <DataTableProvider> or given an explicit `table` prop.",
		);
	}

	const density = useDataTableSelector((state) => state.density, table);

	return (
		<PopoverRoot>
			<PopoverTrigger
				render={
					<Button
						type="button"
						variant="outline"
						size="icon-sm"
						aria-label="Row density"
						title="Row density"
						data-slot="data-table-row-density-control-trigger"
						className={cn("shrink-0", className)}
					/>
				}
			>
				<Rows3Icon className="size-3.5 text-muted-foreground" />
			</PopoverTrigger>

			<PopoverContent
				hasArrow={false}
				positionerProps={{ align, sideOffset: 6 }}
				data-slot="data-table-row-density-control-content"
				className="w-40 space-y-0 p-1.5"
			>
				<div className="px-2 py-1 text-xs font-medium text-muted-foreground">
					Row density
				</div>
				<div className="space-y-0.5">
					{DENSITY_OPTIONS.map((option) => {
						const isSelected = density === option.value;
						return (
							<button
								key={option.value}
								type="button"
								aria-pressed={isSelected}
								onClick={() => table.setDensity(option.value)}
								className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs transition-colors hover:bg-muted"
							>
								<span>{option.label}</span>
								{isSelected && (
									<CheckIcon className="size-3.5 shrink-0 text-foreground" />
								)}
							</button>
						);
					})}
				</div>
			</PopoverContent>
		</PopoverRoot>
	);
}
