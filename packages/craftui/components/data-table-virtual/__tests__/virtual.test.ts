// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
	DataTable,
	DataTableProvider,
	createDataTableColumnHelper,
	useDataTable,
} from "@craftdotui/craftui/components/data-table";
import {
	DEFAULT_VIRTUAL_ESTIMATE_ROW_HEIGHT,
	DEFAULT_VIRTUAL_MAX_HEIGHT,
	DEFAULT_VIRTUAL_OVERSCAN,
	DataTableVirtualBody,
	DataTableVirtualContent,
	createVirtualDataTableBody,
} from "../index";

interface SampleRow {
	id: string;
	name: string;
	department: string;
	status: "active" | "paused" | "archived";
	salary: number;
}

const DEPARTMENTS = [
	"Engineering",
	"Design",
	"Product",
	"Operations",
	"Security",
];
const STATUSES: SampleRow["status"][] = ["active", "paused", "archived"];

function generateRows(count: number): SampleRow[] {
	const rows = new Array<SampleRow>(count);
	for (let i = 0; i < count; i++) {
		rows[i] = {
			id: `ROW-${String(i + 1).padStart(5, "0")}`,
			name: `Employee ${i + 1}`,
			department: DEPARTMENTS[i % DEPARTMENTS.length] ?? "Engineering",
			status: STATUSES[i % STATUSES.length] ?? "active",
			salary: 70_000 + (i % 50) * 2_500,
		};
	}
	return rows;
}

const columnHelper = createDataTableColumnHelper<SampleRow>();

const SAMPLE_COLUMNS = columnHelper.columns([
	columnHelper.accessor("id", {
		header: "ID",
		size: 120,
	}),
	columnHelper.accessor("name", {
		header: "Name",
		size: 200,
	}),
	columnHelper.accessor("department", {
		header: "Department",
		size: 160,
	}),
	columnHelper.accessor("status", {
		header: "Status",
		size: 120,
	}),
	columnHelper.accessor("salary", {
		header: "Salary",
		size: 140,
		meta: { align: "right" },
	}),
]);

/* -------------------------------------------------------------------------- */
/* 1. Semantic Grid Structure, Sticky Header & Pinned Columns (ADR-010)       */
/* -------------------------------------------------------------------------- */

describe("DataTableVirtualContent semantic grid & a11y", () => {
	it("preserves semantic table elements with explicit ARIA roles, sticky header, and CSS-var column sizing", () => {
		const data = generateRows(25);

		const html = renderToStaticMarkup(
			React.createElement(
				DataTable<SampleRow>,
				{
					data,
					columns: SAMPLE_COLUMNS,
					enablePagination: false,
					initialState: {
						density: "compact",
						columnPinning: { start: ["id"], end: ["salary"] },
					},
				},
				React.createElement(DataTableVirtualContent<SampleRow>, {
					maxHeight: 400,
					estimateRowHeight: 40,
					overscan: 5,
				}),
			),
		);

		// Semantic elements + explicit ARIA roles for Safari/VoiceOver (ADR-010)
		expect(html).toContain("<table");
		expect(html).toContain('role="table"');
		expect(html).toContain("<thead");
		expect(html).toContain('role="rowgroup"');
		expect(html).toContain("<tbody");
		expect(html).toContain("<tr");
		expect(html).toContain('role="row"');
		expect(html).toContain("<th");
		expect(html).toContain('role="columnheader"');
		expect(html).toContain("<td");
		expect(html).toContain('role="cell"');

		// Display grid & sticky header
		expect(html).toContain("display:grid");
		expect(html).toContain("position:sticky");
		expect(html).toContain("top:0");
		expect(html).toContain("z-index:20");

		// Density & CSS-variable column sizing
		expect(html).toContain('data-density="compact"');
		expect(html).toContain("--header-id-size:120px");
		expect(html).toContain("--col-id-size:120px");
		expect(html).toContain("width:var(--col-id-size)");

		// Pinned column styles (start + end)
		expect(html).toContain('data-pinned="start"');
		expect(html).toContain('data-pinned="end"');
		expect(html).toContain("inset-inline-start:0px");
		expect(html).toContain("inset-inline-end:0px");

		// Viewport height
		expect(html).toContain("max-height:400px");
		expect(html).toContain('data-virtual-count="25"');
	});

	it("renders expanded sub-component inside the measured row", () => {
		const data = generateRows(5);

		const html = renderToStaticMarkup(
			React.createElement(
				DataTable<SampleRow>,
				{
					data,
					columns: SAMPLE_COLUMNS,
					enablePagination: false,
					enableRowExpansion: true,
					initialState: {
						expanded: { "0": true },
					},
				},
				React.createElement(DataTableVirtualContent<SampleRow>, {
					slots: {
						renderSubComponent: ({ row }) =>
							React.createElement(
								"div",
								{ "data-testid": "sub-detail" },
								`Expanded detail for ${row.original.name}`,
							),
					},
				}),
			),
		);

		expect(html).toContain('data-slot="data-table-expanded-row"');
		expect(html).toContain("Expanded detail for Employee 1");
	});

	it("renders loading, error, and empty states cleanly", () => {
		const loadingHtml = renderToStaticMarkup(
			React.createElement(
				DataTable<SampleRow>,
				{ data: [], columns: SAMPLE_COLUMNS, enablePagination: false },
				React.createElement(DataTableVirtualContent<SampleRow>, {
					loading: true,
				}),
			),
		);
		expect(loadingHtml).toContain("Loading table data");

		const errorHtml = renderToStaticMarkup(
			React.createElement(
				DataTable<SampleRow>,
				{ data: [], columns: SAMPLE_COLUMNS, enablePagination: false },
				React.createElement(DataTableVirtualContent<SampleRow>, {
					error: new Error("Failed to fetch rows"),
				}),
			),
		);
		expect(errorHtml).toContain("Failed to fetch rows");

		const emptyHtml = renderToStaticMarkup(
			React.createElement(
				DataTable<SampleRow>,
				{ data: [], columns: SAMPLE_COLUMNS, enablePagination: false },
				React.createElement(DataTableVirtualContent<SampleRow>, {
					emptyMessage: "No employees match your filter.",
				}),
			),
		);
		expect(emptyHtml).toContain("No employees match your filter.");
	});
});

/* -------------------------------------------------------------------------- */
/* 2. DataTableVirtualBody Override & Explicit Table Prop Compatibility       */
/* -------------------------------------------------------------------------- */

describe("DataTableVirtualBody & createVirtualDataTableBody", () => {
	it("works as a drop-in <DataTable components={{ body }} /> override", () => {
		const data = generateRows(40);
		const CustomVirtualBody = createVirtualDataTableBody<SampleRow>({
			estimateRowHeight: 48,
			overscan: 6,
			maxHeight: 360,
		});

		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleRow>, {
				data,
				columns: SAMPLE_COLUMNS,
				enablePagination: false,
				components: {
					body: CustomVirtualBody,
				},
			}),
		);

		expect(html).toContain('data-slot="data-table-virtual-body"');
		expect(html).toContain('data-virtual-count="40"');
		// Total virtual height = 40 * 48 = 1920px
		expect(html).toContain("height:1920px");
		// Windowed: Employee 1 is rendered, Employee 40 is outside initial viewport + overscan
		expect(html).toContain("Employee 1");
		expect(html).not.toContain("Employee 40");
	});

	it("supports direct DataTableVirtualBody in <DataTable components={{ body }} />", () => {
		const data = generateRows(10);

		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleRow>, {
				data,
				columns: SAMPLE_COLUMNS,
				enablePagination: false,
				components: {
					body: DataTableVirtualBody,
				},
			}),
		);

		expect(html).toContain('data-slot="data-table-virtual-body"');
		expect(html).toContain(
			`height:${10 * DEFAULT_VIRTUAL_ESTIMATE_ROW_HEIGHT}px`,
		);
	});

	it("supports an explicit `table` prop outside <DataTableProvider>", () => {
		const data = generateRows(5);

		function ExplicitHarness() {
			const table = useDataTable({
				data,
				columns: SAMPLE_COLUMNS,
				enablePagination: false,
			});
			return React.createElement(DataTableVirtualContent<SampleRow>, {
				table,
			});
		}

		const html = renderToStaticMarkup(React.createElement(ExplicitHarness));
		expect(html).toContain('data-slot="data-table-virtual-content"');
		expect(html).toContain("Employee 1");
	});

	it("supports context from <DataTableProvider>", () => {
		const data = generateRows(5);

		function ProviderHarness() {
			const table = useDataTable({
				data,
				columns: SAMPLE_COLUMNS,
				enablePagination: false,
			});
			return React.createElement(
				DataTableProvider as React.ComponentType<{
					table: typeof table;
					children?: React.ReactNode;
				}>,
				{ table },
				React.createElement(DataTableVirtualContent<SampleRow>),
			);
		}

		const html = renderToStaticMarkup(React.createElement(ProviderHarness));
		expect(html).toContain('data-slot="data-table-virtual-content"');
		expect(html).toContain("Employee 5");
	});

	it("throws when rendered outside <DataTableProvider> without an explicit table prop", () => {
		expect(() =>
			renderToStaticMarkup(React.createElement(DataTableVirtualContent)),
		).toThrow(
			"DataTableVirtualContent must be used within a <DataTableProvider> or <DataTable>, or given an explicit `table` prop.",
		);

		expect(() =>
			renderToStaticMarkup(React.createElement(DataTableVirtualBody)),
		).toThrow(
			"DataTableVirtualBody must be used within a <DataTableProvider> or <DataTable>, or given an explicit `table` prop.",
		);
	});
});

/* -------------------------------------------------------------------------- */
/* 3. 10,000-Row Virtualization Benchmark                                     */
/* -------------------------------------------------------------------------- */

describe("DataTableVirtualContent 10,000-row benchmark", () => {
	it("builds TanStack Table v9 row model and renders windowed 10,000-row virtual table quickly", () => {
		const ROW_COUNT = 10_000;
		const data = generateRows(ROW_COUNT);

		const start = performance.now();
		const html = renderToStaticMarkup(
			React.createElement(
				DataTable<SampleRow>,
				{
					data,
					columns: SAMPLE_COLUMNS,
					enablePagination: false,
					initialState: {
						columnPinning: { start: ["id"], end: ["salary"] },
					},
				},
				React.createElement(DataTableVirtualContent<SampleRow>, {
					estimateRowHeight: DEFAULT_VIRTUAL_ESTIMATE_ROW_HEIGHT,
					overscan: DEFAULT_VIRTUAL_OVERSCAN,
					maxHeight: DEFAULT_VIRTUAL_MAX_HEIGHT,
				}),
			),
		);
		const elapsedMs = performance.now() - start;

		// Log benchmark timing for Phase 5 verification report
		console.info(
			`[virtual-benchmark] 10,000 rows SSR + TanStack v9 row model + windowing: ${elapsedMs.toFixed(2)}ms`,
		);

		// Verify total virtual height = 10,000 * 44 = 440,000px
		expect(html).toContain(
			`height:${ROW_COUNT * DEFAULT_VIRTUAL_ESTIMATE_ROW_HEIGHT}px`,
		);
		expect(html).toContain(`data-virtual-count="${ROW_COUNT}"`);

		// Verify windowing actually limited DOM nodes (only viewport + overscan rows rendered)
		const renderedRowMatches = html.match(/data-index="/g) ?? [];
		expect(renderedRowMatches.length).toBeGreaterThan(0);
		expect(renderedRowMatches.length).toBeLessThan(50);

		// First row rendered; last row virtualized away
		expect(html).toContain("ROW-00001");
		expect(html).not.toContain("ROW-10000");

		// Assert reasonable upper bound (generous for CI / cold JIT, typically < 150ms)
		expect(elapsedMs).toBeLessThan(2_000);
	});
});
