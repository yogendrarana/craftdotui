"use client";

import * as React from "react";
import type { RowData } from "@tanstack/react-table";
import { SearchIcon, XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { Input } from "@craftdotui/baseui/components/input";
import { useDataTableSelector, useOptionalDataTableContext } from "./context";
import type { DataTableInstance } from "./types";

/* -------------------------------------------------------------------------- */
/* DataTableGlobalSearch                                                      */
/* -------------------------------------------------------------------------- */

export interface DataTableGlobalSearchProps<TData extends RowData = RowData> {
	table?: DataTableInstance<TData>;
	placeholder?: string;
	className?: string;
	inputClassName?: string;
	"aria-label"?: string;
}

/**
 * Independent global search input operating alongside both Simple and Advanced
 * filter modes (ADR-008). Maintains immediate local draft state for responsive
 * typing while `useDataTable` debounces server-side `onQueryChange` emissions
 * (ADR-015).
 */
export function DataTableGlobalSearch<TData extends RowData = RowData>({
	table: explicitTable,
	placeholder,
	className,
	inputClassName,
	"aria-label": ariaLabel = "Search table",
}: DataTableGlobalSearchProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"DataTableGlobalSearch must be used within a <DataTableProvider> or given an explicit `table` prop.",
		);
	}

	const globalFilter = useDataTableSelector(
		(state) => state.globalFilter,
		table,
	);

	const [draft, setDraft] = React.useState(globalFilter);

	// Keep local draft synced when globalFilter changes externally (resetAll / controlled)
	React.useEffect(() => {
		setDraft(globalFilter);
	}, [globalFilter]);

	const resolvedPlaceholder =
		placeholder ?? table.config.globalSearch.placeholder ?? "Search...";

	const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		const nextValue = event.target.value;
		setDraft(nextValue);
		table.setGlobalFilter(nextValue);
	};

	const handleClear = () => {
		setDraft("");
		table.setGlobalFilter("");
	};

	return (
		<div
			data-slot="data-table-global-search"
			className={cn("relative flex items-center", className)}
		>
			<SearchIcon
				aria-hidden="true"
				className="pointer-events-none absolute left-2.5 size-3.5 text-muted-foreground"
			/>
			<Input
				type="search"
				size="sm"
				value={draft}
				onChange={handleChange}
				placeholder={resolvedPlaceholder}
				aria-label={ariaLabel}
				className={cn("w-48 pl-8 pr-7 sm:w-64", inputClassName)}
			/>
			{draft.length > 0 && (
				<Button
					type="button"
					variant="ghost"
					size="icon-xs"
					aria-label="Clear search"
					onClick={handleClear}
					className="absolute right-1 size-6 text-muted-foreground hover:text-foreground"
				>
					<XIcon className="size-3.5" />
				</Button>
			)}
		</div>
	);
}
