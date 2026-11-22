"use client";

import type * as React from "react";
import type { RowData } from "@tanstack/react-table";
import { cn } from "cn";
import { Pagination } from "@craftdotui/craftui/components/pagination";
import { Select } from "@craftdotui/baseui/components/select";
import { useDataTableContext, useDataTableSelector } from "./context";
import type { DataTableInstance } from "./types";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function getVisiblePageNumbers(
	currentPage: number,
	totalPages: number,
): Array<number | "ellipsis"> {
	if (totalPages <= 5) {
		return Array.from({ length: totalPages }, (_, idx) => idx + 1);
	}

	const pages: Array<number | "ellipsis"> = [1];

	if (currentPage > 3) {
		pages.push("ellipsis");
	}

	const start = Math.max(2, currentPage - 1);
	const end = Math.min(totalPages - 1, currentPage + 1);
	for (let page = start; page <= end; page++) {
		pages.push(page);
	}

	if (currentPage < totalPages - 2) {
		pages.push("ellipsis");
	}

	pages.push(totalPages);
	return pages;
}

/* -------------------------------------------------------------------------- */
/* DataTablePagination                                                        */
/* -------------------------------------------------------------------------- */

export interface DataTablePaginationProps<TData extends RowData = RowData>
	extends React.HTMLAttributes<HTMLDivElement> {
	/** Optional explicit table instance; defaults to `useDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Page size choices for the selector; defaults to `table.config.pagination.pageSizeOptions`. */
	pageSizeOptions?: number[];
	/** Whether to display numbered page buttons; defaults to `table.config.pagination.showPageNumbers`. */
	showPageNumbers?: boolean;
	/** Whether to display First/Last page buttons; defaults to `table.config.pagination.showFirstLast`. */
	showFirstLast?: boolean;
	/** Whether to display the row/selection count summary. Defaults to `true`. */
	showRowCount?: boolean;
}

export function DataTablePagination<TData extends RowData = RowData>({
	table: explicitTable,
	pageSizeOptions: propPageSizeOptions,
	showPageNumbers: propShowPageNumbers,
	showFirstLast: propShowFirstLast,
	showRowCount = true,
	className,
	...props
}: DataTablePaginationProps<TData>) {
	const contextTable = useDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	// Fine-grained subscription so pagination only re-renders on pagination or selection changes.
	const { pageIndex, pageSize, selectedCount } = useDataTableSelector(
		(state) => ({
			pageIndex: state.pagination.pageIndex,
			pageSize: state.pagination.pageSize,
			selectedCount: Object.values(state.rowSelection ?? {}).filter(
				Boolean,
			).length,
		}),
		table,
	);

	const paginationConfig = table.config.pagination;
	const pageSizeOptions =
		propPageSizeOptions ?? paginationConfig.pageSizeOptions;
	const showPageNumbers =
		propShowPageNumbers ?? paginationConfig.showPageNumbers;
	const showFirstLast = propShowFirstLast ?? paginationConfig.showFirstLast;

	const rawPageCount = table.getPageCount();
	const pageCount = Math.max(rawPageCount, 1);
	const currentPage = Math.min(pageIndex + 1, pageCount);
	const totalRows = table.getRowCount();
	const canPreviousPage = table.getCanPreviousPage();
	const canNextPage = table.getCanNextPage();

	const startRow = totalRows === 0 ? 0 : pageIndex * pageSize + 1;
	const endRow = Math.min((pageIndex + 1) * pageSize, totalRows);

	const resolvedPageSizeOptions = pageSizeOptions.includes(pageSize)
		? pageSizeOptions
		: [...pageSizeOptions, pageSize].sort((a, b) => a - b);

	const visiblePages = showPageNumbers
		? getVisiblePageNumbers(currentPage, pageCount)
		: [];

	return (
		<div
			data-slot="data-table-pagination"
			className={cn(
				"flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between",
				className,
			)}
			{...props}
		>
			{showRowCount ? (
				<div className="text-sm text-muted-foreground">
					{table.config.rowSelection.enabled && selectedCount > 0 ? (
						<span>
							{selectedCount} of {totalRows}{" "}
							{totalRows === 1 ? "row" : "rows"} selected
						</span>
					) : totalRows > 0 ? (
						<span>
							Showing {startRow}–{endRow} of {totalRows}{" "}
							{totalRows === 1 ? "row" : "rows"}
						</span>
					) : (
						<span>0 rows</span>
					)}
				</div>
			) : (
				<div />
			)}

			<div className="flex flex-wrap items-center gap-4 sm:gap-6">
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

				<div className="text-sm font-medium whitespace-nowrap text-muted-foreground">
					Page {currentPage} of {pageCount}
				</div>

				<Pagination.Root className="mx-0 w-auto">
					<Pagination.Content>
						{showFirstLast && (
							<Pagination.Item>
								<Pagination.First
									render={
										<button
											type="button"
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
								render={
									<button
										type="button"
										disabled={!canPreviousPage}
									/>
								}
								disabled={!canPreviousPage}
								onClick={() => table.previousPage()}
							/>
						</Pagination.Item>

						{showPageNumbers &&
							visiblePages.map((page, index) => (
								<Pagination.Item
									key={
										page === "ellipsis"
											? `ellipsis-${index}`
											: page
									}
									className="hidden md:block"
								>
									{page === "ellipsis" ? (
										<Pagination.Ellipsis />
									) : (
										<Pagination.Link
											render={<button type="button" />}
											aria-label={`Page ${page}`}
											isActive={page === currentPage}
											onClick={() =>
												table.setPageIndex(page - 1)
											}
										>
											{page}
										</Pagination.Link>
									)}
								</Pagination.Item>
							))}

						<Pagination.Item>
							<Pagination.Next
								render={
									<button
										type="button"
										disabled={!canNextPage}
									/>
								}
								disabled={!canNextPage}
								onClick={() => table.nextPage()}
							/>
						</Pagination.Item>

						{showFirstLast && (
							<Pagination.Item>
								<Pagination.Last
									render={
										<button
											type="button"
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
	);
}
