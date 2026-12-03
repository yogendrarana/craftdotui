import type { DataTableInstance } from "@craftdotui/craftui/components/data-table";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type ExportScope = "all" | "filtered" | "selected" | "page";

export interface ExportTableOptions {
	/** Base filename for browser downloads (extension is appended automatically if omitted). */
	filename?: string;
	/** Which row model to export. Defaults to `"filtered"`. */
	scope?: ExportScope;
	/** Include hidden columns in the export. Defaults to `false`. */
	includeHiddenColumns?: boolean;
	/** Additional column IDs to exclude from the export. */
	excludeColumns?: string[];
	/** Neutralize leading formula characters (`=`, `+`, `-`, `@`) in string CSV cells. Defaults to `true`. */
	sanitizeFormulas?: boolean;
	/** Field delimiter for CSV export. Defaults to `","`. */
	delimiter?: string;
	/** Format JSON output with 2-space indentation. Defaults to `true`. */
	prettyJson?: boolean;
	/** Trigger a browser Blob download when `document` is available. Defaults to `true`. */
	download?: boolean;
}

export interface ExtractedExportData {
	columnIds: string[];
	headers: string[];
	rows: unknown[][];
	records: Record<string, unknown>[];
}

export interface ExcelExportPayload extends ExtractedExportData {
	filename: string;
	sheetName?: string;
}

/**
 * Pluggable adapter interface for Excel export.
 * Consumers can wire `xlsx`, `exceljs`, or a server endpoint without adding
 * any dependency to `craftui-data-table-export`.
 */
export interface ExcelExportAdapter {
	export: (payload: ExcelExportPayload) => void | Promise<void>;
}

export interface ExportTableToExcelOptions extends ExportTableOptions {
	sheetName?: string;
}

export interface EscapeCsvCellOptions {
	delimiter?: string;
	sanitizeFormulas?: boolean;
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

const FORMULA_PREFIX_RE = /^[\t\r]*[=+\-@]/;

function ensureExtension(filename: string, extension: string): string {
	const normalizedExt = extension.startsWith(".")
		? extension
		: `.${extension}`;
	return filename.toLowerCase().endsWith(normalizedExt.toLowerCase())
		? filename
		: `${filename}${normalizedExt}`;
}

function serializeCellValue(value: unknown): string {
	if (value === null || value === undefined) {
		return "";
	}

	if (value instanceof Date) {
		return Number.isNaN(value.getTime()) ? "" : value.toISOString();
	}

	if (Array.isArray(value)) {
		const allScalar = value.every(
			(item) =>
				item === null ||
				item === undefined ||
				item instanceof Date ||
				typeof item !== "object",
		);
		if (allScalar) {
			return value.map((item) => serializeCellValue(item)).join(", ");
		}
		try {
			return JSON.stringify(value);
		} catch {
			return String(value);
		}
	}

	if (typeof value === "object") {
		try {
			return JSON.stringify(value);
		} catch {
			return String(value);
		}
	}

	return String(value);
}

function triggerBrowserDownload(
	content: string,
	filename: string,
	mimeType: string,
): void {
	if (
		typeof document === "undefined" ||
		typeof Blob === "undefined" ||
		typeof URL === "undefined" ||
		typeof URL.createObjectURL !== "function"
	) {
		return;
	}

	const blob = new Blob([content], { type: mimeType });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = filename;
	anchor.style.display = "none";
	document.body.appendChild(anchor);
	anchor.click();
	anchor.remove();
	URL.revokeObjectURL(url);
}

/* -------------------------------------------------------------------------- */
/* Data Extraction                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Extracts ordered, exportable columns, headers, row value matrices, and
 * key-value records from a `DataTableInstance`.
 */
export function extractExportData<
	TData extends object = Record<string, unknown>,
>(
	table: DataTableInstance<TData>,
	options: ExportTableOptions = {},
): ExtractedExportData {
	const {
		scope = "filtered",
		includeHiddenColumns = false,
		excludeColumns = [],
	} = options;

	const excludeSet = new Set(excludeColumns);
	const leafColumns = includeHiddenColumns
		? table.getAllLeafColumns()
		: table.getVisibleLeafColumns();

	const exportColumns = leafColumns.filter((column) => {
		if (column.columnDef.meta?.exportable === false) {
			return false;
		}
		if (excludeSet.has(column.id)) {
			return false;
		}
		return true;
	});

	const columnIds = exportColumns.map((column) => column.id);
	const headers = exportColumns.map((column) => {
		const metaLabel = column.columnDef.meta?.label;
		if (typeof metaLabel === "string" && metaLabel.length > 0) {
			return metaLabel;
		}
		if (
			typeof column.columnDef.header === "string" &&
			column.columnDef.header.length > 0
		) {
			return column.columnDef.header;
		}
		return column.id;
	});

	let targetRows: ReturnType<DataTableInstance<TData>["getRowModel"]>["rows"];
	switch (scope) {
		case "selected":
			targetRows = table.getSelectedRowModel().rows;
			break;
		case "all":
			targetRows = table.getCoreRowModel().rows;
			break;
		case "page":
			targetRows = table.getRowModel().rows;
			break;
		default:
			targetRows = table.getFilteredRowModel().rows;
			break;
	}

	const rows: unknown[][] = [];
	const records: Record<string, unknown>[] = [];

	for (const row of targetRows) {
		const rowValues: unknown[] = [];
		const record: Record<string, unknown> = {};

		for (const column of exportColumns) {
			const value = row.getValue(column.id);
			rowValues.push(value);
			record[column.id] = value;
		}

		rows.push(rowValues);
		records.push(record);
	}

	return {
		columnIds,
		headers,
		rows,
		records,
	};
}

/* -------------------------------------------------------------------------- */
/* CSV Export (RFC 4180, zero dependencies)                                   */
/* -------------------------------------------------------------------------- */

/**
 * Escapes a single cell value according to RFC 4180, with optional formula
 * injection neutralization for strings starting with `=`, `+`, `-`, or `@`.
 */
export function escapeCsvCell(
	value: unknown,
	options: EscapeCsvCellOptions = {},
): string {
	const { delimiter = ",", sanitizeFormulas = true } = options;

	let text = serializeCellValue(value);

	if (
		sanitizeFormulas &&
		typeof value === "string" &&
		FORMULA_PREFIX_RE.test(text)
	) {
		text = `'${text}`;
	}

	const needsQuoting =
		text.includes(delimiter) ||
		text.includes('"') ||
		text.includes("\r") ||
		text.includes("\n");

	if (!needsQuoting) {
		return text;
	}

	return `"${text.replace(/"/g, '""')}"`;
}

/**
 * Builds an RFC 4180 CSV string from headers and row matrices.
 */
export function buildCsvString(
	headers: string[],
	rows: unknown[][],
	options: EscapeCsvCellOptions = {},
): string {
	const { delimiter = "," } = options;
	const headerLine = headers
		.map((header) => escapeCsvCell(header, options))
		.join(delimiter);

	const dataLines = rows.map((row) =>
		row.map((cell) => escapeCsvCell(cell, options)).join(delimiter),
	);

	return [headerLine, ...dataLines].join("\r\n");
}

/**
 * Exports a `DataTableInstance` to a CSV string and optionally triggers a
 * browser download.
 */
export function exportTableToCsv<
	TData extends object = Record<string, unknown>,
>(table: DataTableInstance<TData>, options: ExportTableOptions = {}): string {
	const {
		filename = "table-export",
		delimiter = ",",
		sanitizeFormulas = true,
		download = true,
	} = options;

	const { headers, rows } = extractExportData(table, options);
	const csv = buildCsvString(headers, rows, { delimiter, sanitizeFormulas });

	if (download && typeof document !== "undefined") {
		triggerBrowserDownload(
			csv,
			ensureExtension(filename, ".csv"),
			"text/csv;charset=utf-8;",
		);
	}

	return csv;
}

/* -------------------------------------------------------------------------- */
/* JSON Export (zero dependencies)                                            */
/* -------------------------------------------------------------------------- */

/**
 * Serializes extracted records to a JSON string.
 */
export function buildJsonString(
	records: Record<string, unknown>[],
	pretty = true,
): string {
	return JSON.stringify(records, null, pretty ? 2 : undefined);
}

/**
 * Exports a `DataTableInstance` to a JSON string and optionally triggers a
 * browser download.
 */
export function exportTableToJson<
	TData extends object = Record<string, unknown>,
>(table: DataTableInstance<TData>, options: ExportTableOptions = {}): string {
	const {
		filename = "table-export",
		prettyJson = true,
		download = true,
	} = options;

	const { records } = extractExportData(table, options);
	const json = buildJsonString(records, prettyJson);

	if (download && typeof document !== "undefined") {
		triggerBrowserDownload(
			json,
			ensureExtension(filename, ".json"),
			"application/json;charset=utf-8;",
		);
	}

	return json;
}

/* -------------------------------------------------------------------------- */
/* Pluggable Excel Export                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Extracts table data and delegates Excel file generation to a consumer-provided
 * `ExcelExportAdapter` (e.g. backed by `xlsx` or `exceljs`).
 */
export async function exportTableToExcel<
	TData extends object = Record<string, unknown>,
>(
	table: DataTableInstance<TData>,
	adapter: ExcelExportAdapter,
	options: ExportTableToExcelOptions = {},
): Promise<void> {
	const { filename = "table-export", sheetName } = options;
	const extracted = extractExportData(table, options);

	await adapter.export({
		...extracted,
		filename: ensureExtension(filename, ".xlsx"),
		sheetName,
	});
}
