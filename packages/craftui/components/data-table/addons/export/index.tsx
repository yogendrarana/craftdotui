"use client";

import {
	DownloadIcon,
	FileJsonIcon,
	FileSpreadsheetIcon,
	FileTextIcon,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { Menu } from "@craftdotui/baseui/components/menu";
import {
	type DataTableInstance,
	useDataTableSelector,
	useOptionalDataTableContext,
} from "@craftdotui/craftui/components/data-table";
import {
	type ExcelExportAdapter,
	type ExportScope,
	exportTableToCsv,
	exportTableToExcel,
	exportTableToJson,
} from "./exporters";

export {
	buildCsvString,
	buildJsonString,
	escapeCsvCell,
	exportTableToCsv,
	exportTableToExcel,
	exportTableToJson,
	extractExportData,
	type EscapeCsvCellOptions,
	type ExcelExportAdapter,
	type ExcelExportPayload,
	type ExportScope,
	type ExportTableOptions,
	type ExportTableToExcelOptions,
	type ExtractedExportData,
} from "./exporters";

/* -------------------------------------------------------------------------- */
/* DataTableExportMenu                                                        */
/* -------------------------------------------------------------------------- */

export interface DataTableExportMenuProps<
	TData extends object = Record<string, unknown>,
> {
	/** Optional explicit table instance; falls back to `<DataTableProvider>` context. */
	table?: DataTableInstance<TData>;
	/** Base filename for downloaded files. Defaults to `"table-export"`. */
	filename?: string;
	/** Trigger button label. Defaults to `"Export"`. */
	label?: string;
	/** Include hidden columns in exported output. Defaults to `false`. */
	includeHiddenColumns?: boolean;
	/** Column IDs to omit from exported output. */
	excludeColumns?: string[];
	/** Neutralize leading formula characters in CSV cells. Defaults to `true`. */
	sanitizeFormulas?: boolean;
	/** Field delimiter for CSV export. Defaults to `","`. */
	delimiter?: string;
	/** Format JSON output with 2-space indentation. Defaults to `true`. */
	prettyJson?: boolean;
	/** Optional pluggable Excel export adapter (e.g. `xlsx` or `exceljs`). */
	excelAdapter?: ExcelExportAdapter;
	/** Optional worksheet name passed to `excelAdapter`. */
	excelSheetName?: string;
	/** Optional callback fired after an export action is triggered. */
	onExport?: (info: {
		format: "csv" | "json" | "excel";
		scope: ExportScope;
	}) => void;
	className?: string;
}

export function DataTableExportMenu<
	TData extends object = Record<string, unknown>,
>({
	table: explicitTable,
	filename = "table-export",
	label = "Export",
	includeHiddenColumns = false,
	excludeColumns,
	sanitizeFormulas = true,
	delimiter = ",",
	prettyJson = true,
	excelAdapter,
	excelSheetName,
	onExport,
	className,
}: DataTableExportMenuProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"DataTableExportMenu must be used within a <DataTableProvider> or <DataTable>, or given an explicit `table` prop.",
		);
	}

	const rowSelection = useDataTableSelector(
		(state) => state.rowSelection,
		table,
	);
	const selectedCount = Object.values(rowSelection).filter(Boolean).length;

	const baseOptions = {
		filename,
		includeHiddenColumns,
		excludeColumns,
		sanitizeFormulas,
		delimiter,
		prettyJson,
	};

	const handleCsvExport = (scope: ExportScope) => {
		exportTableToCsv(table, { ...baseOptions, scope });
		onExport?.({ format: "csv", scope });
	};

	const handleJsonExport = (scope: ExportScope) => {
		exportTableToJson(table, { ...baseOptions, scope });
		onExport?.({ format: "json", scope });
	};

	const handleExcelExport = (scope: ExportScope) => {
		if (!excelAdapter) return;
		void exportTableToExcel(table, excelAdapter, {
			...baseOptions,
			scope,
			sheetName: excelSheetName,
		});
		onExport?.({ format: "excel", scope });
	};

	return (
		<Menu.Root>
			<Menu.Trigger
				render={
					<Button
						variant="outline"
						size="sm"
						className={cn("gap-1.5", className)}
						data-slot="data-table-export-trigger"
					>
						<DownloadIcon className="size-3.5" />
						<span>{label}</span>
					</Button>
				}
			/>
			<Menu.Content
				className="w-56"
				positionerProps={{ align: "end", sideOffset: 4 }}
				data-slot="data-table-export-content"
			>
				<Menu.Group>
					<Menu.GroupLabel>CSV</Menu.GroupLabel>
					<Menu.Item onClick={() => handleCsvExport("filtered")}>
						<FileTextIcon className="size-3.5 text-muted-foreground" />
						<span>Export CSV (Filtered)</span>
					</Menu.Item>
					<Menu.Item onClick={() => handleCsvExport("all")}>
						<FileTextIcon className="size-3.5 text-muted-foreground" />
						<span>Export CSV (All rows)</span>
					</Menu.Item>
				</Menu.Group>

				<Menu.Separator />

				<Menu.Group>
					<Menu.GroupLabel>JSON</Menu.GroupLabel>
					<Menu.Item onClick={() => handleJsonExport("filtered")}>
						<FileJsonIcon className="size-3.5 text-muted-foreground" />
						<span>Export JSON (Filtered)</span>
					</Menu.Item>
					<Menu.Item onClick={() => handleJsonExport("all")}>
						<FileJsonIcon className="size-3.5 text-muted-foreground" />
						<span>Export JSON (All rows)</span>
					</Menu.Item>
				</Menu.Group>

				{selectedCount > 0 && (
					<>
						<Menu.Separator />
						<Menu.Group>
							<Menu.GroupLabel>
								Selected ({selectedCount})
							</Menu.GroupLabel>
							<Menu.Item
								onClick={() => handleCsvExport("selected")}
							>
								<FileTextIcon className="size-3.5 text-muted-foreground" />
								<span>Export Selected as CSV</span>
							</Menu.Item>
							<Menu.Item
								onClick={() => handleJsonExport("selected")}
							>
								<FileJsonIcon className="size-3.5 text-muted-foreground" />
								<span>Export Selected as JSON</span>
							</Menu.Item>
						</Menu.Group>
					</>
				)}

				{excelAdapter && (
					<>
						<Menu.Separator />
						<Menu.Group>
							<Menu.GroupLabel>Excel</Menu.GroupLabel>
							<Menu.Item
								onClick={() => handleExcelExport("filtered")}
							>
								<FileSpreadsheetIcon className="size-3.5 text-muted-foreground" />
								<span>Export Excel (Filtered)</span>
							</Menu.Item>
							<Menu.Item onClick={() => handleExcelExport("all")}>
								<FileSpreadsheetIcon className="size-3.5 text-muted-foreground" />
								<span>Export Excel (All rows)</span>
							</Menu.Item>
							{selectedCount > 0 && (
								<Menu.Item
									onClick={() =>
										handleExcelExport("selected")
									}
								>
									<FileSpreadsheetIcon className="size-3.5 text-muted-foreground" />
									<span>Export Selected as Excel</span>
								</Menu.Item>
							)}
						</Menu.Group>
					</>
				)}
			</Menu.Content>
		</Menu.Root>
	);
}
