// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
	DataTable,
	createDataTableColumnHelper,
	useDataTable,
	type DataTableInstance,
} from "@craftdotui/craftui/components/data-table";
import {
	DataTableExportMenu,
	buildCsvString,
	buildJsonString,
	escapeCsvCell,
	exportTableToCsv,
	exportTableToExcel,
	exportTableToJson,
	extractExportData,
	type ExcelExportAdapter,
	type ExcelExportPayload,
} from "../index";

interface ExportSampleRow {
	id: string;
	name: string;
	department: "Engineering" | "Design" | "Sales";
	salary: number;
	notes: string;
	tags?: string[];
	joinedAt?: Date;
}

const SAMPLE_DATA: ExportSampleRow[] = [
	{
		id: "1",
		name: "Alice, Jr.",
		department: "Engineering",
		salary: 140000,
		notes: 'Prefers "TypeScript"\nRemote',
		tags: ["lead", "core"],
		joinedAt: new Date("2025-01-15T00:00:00.000Z"),
	},
	{
		id: "2",
		name: "Bob",
		department: "Design",
		salary: 120000,
		notes: "=SUM(A1:A2)",
		tags: ["ui"],
	},
	{
		id: "3",
		name: "Charlie",
		department: "Engineering",
		salary: 155000,
		notes: "On-site",
	},
	{
		id: "4",
		name: "Diana",
		department: "Sales",
		salary: 110000,
		notes: "EMEA",
	},
];

const columnHelper = createDataTableColumnHelper<ExportSampleRow>();

const SAMPLE_COLUMNS = columnHelper.columns([
	columnHelper.accessor("name", {
		header: "Name",
		meta: { label: "Employee Name" },
	}),
	columnHelper.accessor("department", {
		header: "Department",
		meta: { filterVariant: "select" },
	}),
	columnHelper.accessor("salary", {
		header: "Salary",
	}),
	columnHelper.accessor("notes", {
		header: () => React.createElement("span", null, "Notes Header"),
	}),
	columnHelper.display({
		id: "internal_actions",
		header: "Actions",
		meta: { exportable: false },
		cell: () => null,
	}),
]);

function createCapturedTable(
	options: Partial<Parameters<typeof useDataTable<ExportSampleRow>>[0]> = {},
): DataTableInstance<ExportSampleRow> {
	let captured: DataTableInstance<ExportSampleRow> | null = null;

	function Harness() {
		captured = useDataTable({
			data: SAMPLE_DATA,
			columns: SAMPLE_COLUMNS,
			getRowId: (row) => row.id,
			enableRowSelection: true,
			enablePagination: { pageSize: 2 },
			...options,
		});
		return null;
	}

	renderToStaticMarkup(React.createElement(Harness));
	if (!captured) {
		throw new Error("Failed to capture table instance");
	}
	return captured;
}

/* -------------------------------------------------------------------------- */
/* 1. RFC 4180 CSV Escaping & Formula Sanitization                            */
/* -------------------------------------------------------------------------- */

describe("escapeCsvCell & buildCsvString", () => {
	it("handles quotes, delimiters, CRLF/LF, dates, arrays, objects, and nullish values", () => {
		expect(escapeCsvCell(null)).toBe("");
		expect(escapeCsvCell(undefined)).toBe("");
		expect(escapeCsvCell("plain")).toBe("plain");
		expect(escapeCsvCell("Alice, Jr.")).toBe('"Alice, Jr."');
		expect(escapeCsvCell('Say "hi"')).toBe('"Say ""hi"""');
		expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
		expect(escapeCsvCell("line1\r\nline2")).toBe('"line1\r\nline2"');
		expect(escapeCsvCell(new Date("2025-01-15T00:00:00.000Z"))).toBe(
			"2025-01-15T00:00:00.000Z",
		);
		expect(escapeCsvCell(["lead", "core"])).toBe('"lead, core"');
		expect(escapeCsvCell({ a: 1 })).toBe('"{""a"":1}"');
		expect(escapeCsvCell(-42)).toBe("-42");
	});

	it("respects custom delimiters", () => {
		expect(escapeCsvCell("a;b", { delimiter: ";" })).toBe('"a;b"');
		expect(escapeCsvCell("a,b", { delimiter: ";" })).toBe("a,b");

		const csv = buildCsvString(["A", "B"], [["x;y", "z"]], {
			delimiter: ";",
		});
		expect(csv).toBe('A;B\r\n"x;y";z');
	});

	it("neutralizes leading CSV formula characters by default and allows opting out", () => {
		expect(escapeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
		expect(escapeCsvCell("+1+1")).toBe("'+1+1");
		expect(escapeCsvCell("-2+3")).toBe("'-2+3");
		expect(escapeCsvCell("@cmd")).toBe("'@cmd");
		expect(escapeCsvCell("=A1,B1")).toBe('"\'=A1,B1"');

		expect(escapeCsvCell("=SUM(A1:A2)", { sanitizeFormulas: false })).toBe(
			"=SUM(A1:A2)",
		);
	});
});

/* -------------------------------------------------------------------------- */
/* 2. Extraction: Visibility, Ordering, Exclusions & Scopes                   */
/* -------------------------------------------------------------------------- */

describe("extractExportData", () => {
	it("respects meta.exportable === false, excludeColumns, columnVisibility, and columnOrder", () => {
		const table = createCapturedTable({
			initialState: {
				columnVisibility: { salary: false },
				columnOrder: [
					"department",
					"name",
					"salary",
					"notes",
					"internal_actions",
				],
			},
		});

		const extracted = extractExportData(table, {
			scope: "all",
			excludeColumns: ["notes"],
		});

		// `_select` (system column with exportable: false), `internal_actions` (exportable: false),
		// `salary` (hidden), and `notes` (excluded) are all omitted.
		// Order follows `columnOrder`: department -> name.
		expect(extracted.columnIds).toEqual(["department", "name"]);
		expect(extracted.headers).toEqual(["Department", "Employee Name"]);
		expect(extracted.rows).toHaveLength(4);
		expect(extracted.rows[0]).toEqual(["Engineering", "Alice, Jr."]);
		expect(extracted.records[0]).toEqual({
			department: "Engineering",
			name: "Alice, Jr.",
		});

		// Including hidden columns brings `salary` back in columnOrder position
		const withHidden = extractExportData(table, {
			scope: "all",
			includeHiddenColumns: true,
		});
		expect(withHidden.columnIds).toEqual([
			"department",
			"name",
			"salary",
			"notes",
		]);
		// Header resolution: meta.label -> string header -> column.id
		expect(withHidden.headers).toEqual([
			"Department",
			"Employee Name",
			"Salary",
			"notes",
		]);
	});

	it("supports all, filtered, selected, and page scopes", () => {
		const table = createCapturedTable({
			initialState: {
				globalFilter: "Engineering",
				rowSelection: { "3": true },
				pagination: { pageIndex: 0, pageSize: 1 },
			},
		});

		const all = extractExportData(table, { scope: "all" });
		expect(all.rows).toHaveLength(4);

		const filtered = extractExportData(table, { scope: "filtered" });
		expect(filtered.rows).toHaveLength(2);
		expect(filtered.records.map((r) => r.name)).toEqual([
			"Alice, Jr.",
			"Charlie",
		]);

		const page = extractExportData(table, { scope: "page" });
		expect(page.rows).toHaveLength(1);
		expect(page.records[0]?.name).toBe("Alice, Jr.");

		const selected = extractExportData(table, { scope: "selected" });
		expect(selected.rows).toHaveLength(1);
		expect(selected.records[0]?.name).toBe("Charlie");
	});
});

/* -------------------------------------------------------------------------- */
/* 3. CSV, JSON, and Pluggable Excel Exporters                                */
/* -------------------------------------------------------------------------- */

describe("exportTableToCsv, exportTableToJson & exportTableToExcel", () => {
	it("builds RFC 4180 CSV with sanitized formulas", () => {
		const table = createCapturedTable();
		const csv = exportTableToCsv(table, {
			scope: "all",
			download: false,
			excludeColumns: ["salary"],
		});

		const lines = csv.split("\r\n");
		expect(lines[0]).toBe("Employee Name,Department,notes");
		expect(lines[1]).toBe(
			'"Alice, Jr.",Engineering,"Prefers ""TypeScript""\nRemote"',
		);
		expect(csv).toContain("'=SUM(A1:A2)");
	});

	it("builds pretty and compact JSON output", () => {
		const table = createCapturedTable();
		const pretty = exportTableToJson(table, {
			scope: "all",
			download: false,
			prettyJson: true,
		});
		const compact = exportTableToJson(table, {
			scope: "all",
			download: false,
			prettyJson: false,
		});

		expect(pretty).toContain("\n  {");
		expect(compact).not.toContain("\n");
		const parsed = JSON.parse(compact) as Array<Record<string, unknown>>;
		expect(parsed).toHaveLength(4);
		expect(parsed[0]?.name).toBe("Alice, Jr.");
		expect(parsed[0]).not.toHaveProperty("internal_actions");

		expect(buildJsonString([{ a: 1 }], false)).toBe('[{"a":1}]');
	});

	it("delegates extracted data to a pluggable ExcelExportAdapter", async () => {
		const table = createCapturedTable({
			initialState: {
				rowSelection: { "1": true, "2": true },
			},
		});

		let received: ExcelExportPayload | null = null;
		const adapter: ExcelExportAdapter = {
			export: async (payload) => {
				received = payload;
			},
		};

		await exportTableToExcel(table, adapter, {
			filename: "employees",
			sheetName: "Selected",
			scope: "selected",
		});

		expect(received).not.toBeNull();
		const payload = received as unknown as ExcelExportPayload;
		expect(payload.filename).toBe("employees.xlsx");
		expect(payload.sheetName).toBe("Selected");
		expect(payload.columnIds).toEqual([
			"name",
			"department",
			"salary",
			"notes",
		]);
		expect(payload.rows).toHaveLength(2);
		expect(payload.records.map((r) => r.name)).toEqual([
			"Alice, Jr.",
			"Bob",
		]);
	});
});

/* -------------------------------------------------------------------------- */
/* 4. DataTableExportMenu SSR Integration                                     */
/* -------------------------------------------------------------------------- */

describe("DataTableExportMenu SSR", () => {
	it("renders inside <DataTable slots={{ toolbarEnd }} />", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTable<ExportSampleRow>, {
				data: SAMPLE_DATA,
				columns: SAMPLE_COLUMNS,
				slots: {
					toolbarEnd: React.createElement(DataTableExportMenu),
				},
			}),
		);

		expect(html).toContain('data-slot="data-table-export-trigger"');
		expect(html).toContain("Export");
	});

	it("supports an explicit `table` prop outside <DataTableProvider>", () => {
		function ExplicitHarness() {
			const table = useDataTable({
				data: SAMPLE_DATA,
				columns: SAMPLE_COLUMNS,
			});
			return React.createElement(DataTableExportMenu<ExportSampleRow>, {
				table,
				label: "Download",
			});
		}

		const html = renderToStaticMarkup(React.createElement(ExplicitHarness));
		expect(html).toContain('data-slot="data-table-export-trigger"');
		expect(html).toContain("Download");
	});

	it("throws when rendered outside <DataTableProvider> without an explicit table prop", () => {
		expect(() =>
			renderToStaticMarkup(React.createElement(DataTableExportMenu)),
		).toThrow(
			"DataTableExportMenu must be used within a <DataTableProvider> or <DataTable>, or given an explicit `table` prop.",
		);
	});
});
