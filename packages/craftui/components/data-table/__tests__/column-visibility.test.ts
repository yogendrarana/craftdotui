// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
	DataTable,
	DataTableColumnVisibilityControl,
	createDataTableColumnHelper,
	useDataTable,
} from "../index";

interface SampleRow {
	id: string;
	email: string;
	status: string;
	amount: number;
}

const SAMPLE_ROWS: SampleRow[] = [
	{ id: "1", email: "alice@example.com", status: "paid", amount: 100 },
	{ id: "2", email: "bob@example.com", status: "pending", amount: 250 },
];

const columnHelper = createDataTableColumnHelper<SampleRow>();

const SAMPLE_COLUMNS = columnHelper.columns([
	columnHelper.accessor("email", {
		header: "Email",
		meta: { label: "Email" },
	}),
	columnHelper.accessor("status", {
		header: "Status",
		meta: { label: "Status" },
	}),
	columnHelper.accessor("amount", {
		header: "Amount",
		meta: { label: "Amount" },
	}),
]);

describe("DataTableColumnVisibilityControl", () => {
	it("renders automatically in DataTable toolbar by default", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleRow>, {
				data: SAMPLE_ROWS,
				columns: SAMPLE_COLUMNS,
			}),
		);

		expect(html).toContain(
			'data-slot="data-table-column-visibility-trigger"',
		);
		expect(html).toContain("Columns");
	});

	it("does not render when enableColumnVisibility is false", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleRow>, {
				data: SAMPLE_ROWS,
				columns: SAMPLE_COLUMNS,
				enableColumnVisibility: false,
			}),
		);

		expect(html).not.toContain(
			'data-slot="data-table-column-visibility-trigger"',
		);
	});

	it("does not render in toolbar when enableColumnVisibility.showControl is false", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleRow>, {
				data: SAMPLE_ROWS,
				columns: SAMPLE_COLUMNS,
				enableColumnVisibility: {
					defaultHidden: ["status"],
					showControl: false,
				},
			}),
		);

		expect(html).not.toContain(
			'data-slot="data-table-column-visibility-trigger"',
		);
		// Column visibility feature itself stays active
		expect(html).not.toContain("Status");
		expect(html).toContain("Email");
	});

	it("supports explicit table prop and custom label outside DataTableProvider", () => {
		function Harness() {
			const table = useDataTable({
				data: SAMPLE_ROWS,
				columns: SAMPLE_COLUMNS,
				enableColumnVisibility: { defaultHidden: ["status"] },
			});
			return React.createElement(DataTableColumnVisibilityControl, {
				table,
				label: "Toggle columns",
			});
		}

		const html = renderToStaticMarkup(React.createElement(Harness));
		expect(html).toContain(
			'data-slot="data-table-column-visibility-trigger"',
		);
		expect(html).toContain("Toggle columns");
	});

	it("returns null when no hideable columns exist", () => {
		const nonHideableColumns = columnHelper.columns([
			columnHelper.accessor("email", {
				header: "Email",
				enableHiding: false,
			}),
		]);

		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleRow>, {
				data: SAMPLE_ROWS,
				columns: nonHideableColumns,
			}),
		);

		expect(html).not.toContain(
			'data-slot="data-table-column-visibility-trigger"',
		);
	});

	it("throws when rendered outside DataTableProvider without table prop", () => {
		expect(() =>
			renderToStaticMarkup(
				React.createElement(DataTableColumnVisibilityControl),
			),
		).toThrow(
			"DataTableColumnVisibilityControl must be used within a <DataTableProvider> or given an explicit `table` prop.",
		);
	});
});
