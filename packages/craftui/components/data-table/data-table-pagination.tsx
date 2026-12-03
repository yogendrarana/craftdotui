"use client";

import type * as React from "react";
import type { RowData } from "@tanstack/react-table";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "cn";
import { Pagination } from "@craftdotui/craftui/components/pagination";
import { Button } from "@craftdotui/baseui/components/button";
import { Select } from "@craftdotui/baseui/components/select";
import { useDataTableContext, useDataTableSelector } from "./context";
import type { DataTableInstance } from "./types";

/* -------------------------------------------------------------------------- */
/* DataTablePagination                                                        */
/* -------------------------------------------------------------------------- */

export interface DataTablePaginationProps<TData extends RowData = RowData>
	extends React.HTMLAttributes<HTMLDivElement> {
	/** Optional explicit table instance; defaults to `useDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Page size choices for the selector; defaults to `table.config.pagination.pageSizeOptions`. */
	pageSizeOptions?: number[];
	/** Whether to display First/Last page buttons; defaults to `table.config.pagination.showFirstLast`. */
	showFirstLast?: boolean;
}

export function DataTablePagination<TData extends RowData = RowData>({
	table: explicitTable,
	pageSizeOptions: propPageSizeOptions,
	showFirstLast: propShowFirstLast,
	className,
	...props
}: DataTablePaginationProps<TData>) {
	const contextTable = useDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	// Fine-grained subscription so pagination only re-renders on pagination changes.
	const { pageIndex, pageSize } = useDataTableSelector(
		(state) => ({
			pageIndex: state.pagination.pageIndex,
			pageSize: state.pagination.pageSize,
		}),
		table,
	);

	const paginationConfig = table.config.pagination;
	const pageSizeOptions =
		propPageSizeOptions ?? paginationConfig.pageSizeOptions;
	const showFirstLast = propShowFirstLast ?? paginationConfig.showFirstLast;

	const rawPageCount = table.getPageCount();
	const pageCount = Math.max(rawPageCount, 1);
	const currentPage = Math.min(pageIndex + 1, pageCount);
	const canPreviousPage = table.getCanPreviousPage();
	const canNextPage = table.getCanNextPage();

	const resolvedPageSizeOptions = pageSizeOptions.includes(pageSize)
		? pageSizeOptions
		: [...pageSizeOptions, pageSize].sort((a, b) => a - b);

	return (
		<div
			data-slot="data-table-pagination"
			className={cn("@container w-full px-1", className)}
			{...props}
		>
			<div className="flex flex-col items-center gap-3 @lg:flex-row @lg:items-center @lg:justify-between">
				{resolvedPageSizeOptions.length > 0 && (
					<div className="flex items-center gap-2">
						<span className="text-sm whitespace-nowrap text-muted-foreground">
							Rows per page
						</span>
						<Select.Root
							value={String(pageSize)}
							onValueChange={(value) => {
								if (value === null) return;
								const nextSize = Number(value);
								if (Number.isFinite(nextSize) && nextSize > 0) {
									table.setPageSize(nextSize);
								}
							}}
						>
							<Select.Trigger
								size="sm"
								aria-label="Rows per page"
								className="w-[72px]"
							>
								<Select.Value />
							</Select.Trigger>
							<Select.Content>
								{resolvedPageSizeOptions.map((option) => (
									<Select.Item
										key={option}
										value={String(option)}
									>
										{option}
									</Select.Item>
								))}
							</Select.Content>
						</Select.Root>
					</div>
				)}

				<div className="flex items-center gap-4 @lg:ml-auto">
					<div className="text-sm font-medium whitespace-nowrap text-muted-foreground">
						Page {currentPage} of {pageCount}
					</div>

					<Pagination.Root className="mx-0 w-auto">
						<Pagination.Content>
							{showFirstLast && (
								<Pagination.Item>
									<Pagination.First
										variant="outline"
										size="icon-sm"
										render={
											<Button
												variant="outline"
												size="icon-sm"
												disabled={!canPreviousPage}
											/>
										}
										disabled={!canPreviousPage}
										onClick={() => table.firstPage()}
									/>
								</Pagination.Item>
							)}

							<Pagination.Item>
								<Pagination.Previous
									variant="outline"
									size="icon-sm"
									className="px-0 sm:pl-0"
									render={
										<Button
											variant="outline"
											size="icon-sm"
											disabled={!canPreviousPage}
										/>
									}
									disabled={!canPreviousPage}
									onClick={() => table.previousPage()}
								>
									<ChevronLeftIcon className="size-4" />
								</Pagination.Previous>
							</Pagination.Item>

							<Pagination.Item>
								<Pagination.Next
									variant="outline"
									size="icon-sm"
									className="px-0 sm:pr-0"
									render={
										<Button
											variant="outline"
											size="icon-sm"
											disabled={!canNextPage}
										/>
									}
									disabled={!canNextPage}
									onClick={() => table.nextPage()}
								>
									<ChevronRightIcon className="size-4" />
								</Pagination.Next>
							</Pagination.Item>

							{showFirstLast && (
								<Pagination.Item>
									<Pagination.Last
										variant="outline"
										size="icon-sm"
										render={
											<Button
												variant="outline"
												size="icon-sm"
												disabled={!canNextPage}
											/>
										}
										disabled={!canNextPage}
										onClick={() => table.lastPage()}
									/>
								</Pagination.Item>
							)}
						</Pagination.Content>
					</Pagination.Root>
				</div>
			</div>
		</div>
	);
}
