// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
	DataTableCellGrid,
	createCellInteractiveColumnHelper,
	dataTableCellFeatures,
	formatCellGridToTsv,
	formatSelectedRangesToTsv,
	getSelectionBounds,
	isCellInRange,
	moveCellCoord,
	useCellInteractiveTable,
	type CellInteractiveTableInstance,
} from "../index";

interface QuarterlyRow {
	id: string;
	region: string;
	product: string;
	q1: number;
	q2: number;
	isSummary?: boolean;
}

const SAMPLE_ROWS: QuarterlyRow[] = [
	{ id: "r1", region: "North America", product: "Cloud", q1: 120, q2: 145 },
	{ id: "r2", region: "North America", product: "Edge", q1: 80, q2: 95 },
	{ id: "r3", region: "Europe", product: "Cloud", q1: 110, q2: 130 },
	{
		id: "r4",
		region: "Total",
		product: "",
		q1: 310,
		q2: 370,
		isSummary: true,
	},
];

const columnHelper = createCellInteractiveColumnHelper<QuarterlyRow>();

const SAMPLE_COLUMNS = columnHelper.columns([
	columnHelper.accessor("region", {
		header: "Region",
		spanRows: true,
		spanColumns: ({ row }) => (row.original.isSummary ? 2 : 1),
	}),
	columnHelper.accessor("product", {
		header: "Product",
	}),
	columnHelper.accessor("q1", {
		header: "Q1",
		meta: { align: "right" },
	}),
	columnHelper.accessor("q2", {
		header: "Q2",
		meta: { align: "right" },
	}),
]);

function createCapturedCellTable(
	options: Partial<
		Parameters<typeof useCellInteractiveTable<QuarterlyRow>>[0]
	> = {},
): CellInteractiveTableInstance<QuarterlyRow> {
	let captured: CellInteractiveTableInstance<QuarterlyRow> | null = null;

	function Harness() {
		captured = useCellInteractiveTable({
			data: SAMPLE_ROWS,
			columns: SAMPLE_COLUMNS,
			getRowId: (row) => row.id,
			...options,
		});
		return null;
	}

	renderToStaticMarkup(React.createElement(Harness));
	if (!captured) {
		throw new Error("Failed to capture cell interactive table instance");
	}
	return captured;
}

/* -------------------------------------------------------------------------- */
/* 1. Pure Utility Helpers                                                    */
/* -------------------------------------------------------------------------- */

describe("moveCellCoord", () => {
	it("moves in all directions and clamps cleanly at grid boundaries", () => {
		expect(
			moveCellCoord({ rowIndex: 1, columnIndex: 1 }, "ArrowUp", 4, 4),
		).toEqual({
			rowIndex: 0,
			columnIndex: 1,
		});
		expect(
			moveCellCoord({ rowIndex: 0, columnIndex: 1 }, "ArrowUp", 4, 4),
		).toEqual({
			rowIndex: 0,
			columnIndex: 1,
		});
		expect(
			moveCellCoord({ rowIndex: 1, columnIndex: 1 }, "ArrowDown", 4, 4),
		).toEqual({
			rowIndex: 2,
			columnIndex: 1,
		});
		expect(
			moveCellCoord({ rowIndex: 3, columnIndex: 1 }, "ArrowDown", 4, 4),
		).toEqual({
			rowIndex: 3,
			columnIndex: 1,
		});
		expect(
			moveCellCoord({ rowIndex: 1, columnIndex: 1 }, "ArrowLeft", 4, 4),
		).toEqual({
			rowIndex: 1,
			columnIndex: 0,
		});
		expect(
			moveCellCoord({ rowIndex: 1, columnIndex: 0 }, "ArrowLeft", 4, 4),
		).toEqual({
			rowIndex: 1,
			columnIndex: 0,
		});
		expect(
			moveCellCoord({ rowIndex: 1, columnIndex: 1 }, "ArrowRight", 4, 4),
		).toEqual({
			rowIndex: 1,
			columnIndex: 2,
		});
		expect(
			moveCellCoord({ rowIndex: 1, columnIndex: 3 }, "ArrowRight", 4, 4),
		).toEqual({
			rowIndex: 1,
			columnIndex: 3,
		});
		expect(
			moveCellCoord({ rowIndex: 2, columnIndex: 2 }, "Home", 4, 4),
		).toEqual({
			rowIndex: 2,
			columnIndex: 0,
		});
		expect(
			moveCellCoord({ rowIndex: 2, columnIndex: 1 }, "End", 4, 4),
		).toEqual({
			rowIndex: 2,
			columnIndex: 3,
		});
		expect(
			moveCellCoord({ rowIndex: 2, columnIndex: 2 }, "ArrowDown", 0, 0),
		).toEqual({
			rowIndex: 0,
			columnIndex: 0,
		});
	});
});

describe("formatCellGridToTsv & formatSelectedRangesToTsv", () => {
	it("formats 2D matrices into Excel/Sheets-compatible TSV with quoting for special chars", () => {
		expect(formatCellGridToTsv([])).toBe("");
		expect(
			formatCellGridToTsv([
				["North America", "Cloud", 120],
				["Europe", null, undefined],
			]),
		).toBe("North America\tCloud\t120\nEurope\t\t");

		expect(
			formatCellGridToTsv([
				['Say "hi"', "a\tb", "line1\nline2"],
				[new Date("2025-01-15T00:00:00.000Z"), ["x", "y"], { k: 1 }],
			]),
		).toBe(
			'"Say ""hi"""\t"a\tb"\t"line1\nline2"\n2025-01-15T00:00:00.000Z\tx, y\t"{""k"":1}"',
		);

		expect(
			formatSelectedRangesToTsv([
				[
					["A", 1],
					["B", 2],
				],
				[["C", 3]],
			]),
		).toBe("A\t1\nB\t2\n\nC\t3");
	});
});

describe("getSelectionBounds & isCellInRange", () => {
	it("computes bounding rectangle and handles empty input", () => {
		expect(getSelectionBounds([])).toBeNull();
		expect(
			getSelectionBounds([
				{ rowIndex: 3, columnIndex: 2 },
				{ rowIndex: 1, columnIndex: 4 },
				{ rowIndex: 2, columnIndex: 0 },
			]),
		).toEqual({
			minRow: 1,
			maxRow: 3,
			minCol: 0,
			maxCol: 4,
		});
	});

	it("evaluates rectangular inclusion regardless of corner orientation", () => {
		const start = { rowIndex: 3, columnIndex: 2 };
		const end = { rowIndex: 1, columnIndex: 0 };

		expect(isCellInRange(2, 1, start, end)).toBe(true);
		expect(isCellInRange(1, 0, start, end)).toBe(true);
		expect(isCellInRange(3, 2, start, end)).toBe(true);
		expect(isCellInRange(0, 1, start, end)).toBe(false);
		expect(isCellInRange(2, 3, start, end)).toBe(false);
	});
});

/* -------------------------------------------------------------------------- */
/* 2. TanStack Table v9.3.1 Cell Selection & Cell Spanning Integration        */
/* -------------------------------------------------------------------------- */

describe("useCellInteractiveTable (TanStack Table v9.3.1)", () => {
	it("registers cellSelectionFeature and cellSpanningFeature on dataTableCellFeatures", () => {
		expect(dataTableCellFeatures.cellSelectionFeature).toBeDefined();
		expect(dataTableCellFeatures.cellSpanningFeature).toBeDefined();
	});

	it("computes rowSpan, colSpan, and covered cells accurately", () => {
		const table = createCapturedCellTable();
		const rows = table.getRowModel().rows;

		// Row 0 ("North America") spans 2 rows vertically in the region column
		const r0Region = rows[0]?.getVisibleCells()[0];
		const r1Region = rows[1]?.getVisibleCells()[0];
		expect(r0Region?.getRowSpan()).toBe(2);
		expect(r0Region?.getIsCovered()).toBe(false);
		expect(r1Region?.getRowSpan()).toBe(0);
		expect(r1Region?.getIsCovered()).toBe(true);

		// Row 3 ("Total" summary row) spans 2 columns horizontally (region + product)
		const r3Region = rows[3]?.getVisibleCells()[0];
		const r3Product = rows[3]?.getVisibleCells()[1];
		expect(r3Region?.getColSpan()).toBe(2);
		expect(r3Region?.getIsCovered()).toBe(false);
		expect(r3Product?.getColSpan()).toBe(0);
		expect(r3Product?.getIsCovered()).toBe(true);
	});

	it("supports single-cell, range selection, TSV extraction, and reset via cellSelectionFeature", () => {
		const table = createCapturedCellTable({
			initialState: {
				cellSelection: [
					{
						anchorRowId: "r1",
						anchorColumnId: "q1",
						focusRowId: "r2",
						focusColumnId: "q2",
					},
				],
			},
		});

		expect(table.getSelectedCellCount()).toBe(4);
		expect(table.getFocusedCell()?.column.id).toBe("q1");
		expect(table.getFocusedCell()?.row.id).toBe("r1");

		const rangesData = table.getSelectedCellRangesData();
		expect(formatSelectedRangesToTsv(rangesData)).toBe("120\t145\n80\t95");

		table.resetCellSelection(true);
		expect(table.getSelectedCellCount()).toBe(0);
	});
});

/* -------------------------------------------------------------------------- */
/* 3. DataTableCellGrid SSR Rendering                                         */
/* -------------------------------------------------------------------------- */

describe("DataTableCellGrid SSR", () => {
	it("renders role=grid, rowSpan/colSpan attributes, skips covered cells, and shows selection footer", () => {
		function GridHarness() {
			const table = useCellInteractiveTable({
				data: SAMPLE_ROWS,
				columns: SAMPLE_COLUMNS,
				getRowId: (row) => row.id,
				initialState: {
					cellSelection: [
						{
							anchorRowId: "r1",
							anchorColumnId: "q1",
							focusRowId: "r2",
							focusColumnId: "q2",
						},
					],
				},
			});

			return React.createElement(DataTableCellGrid<QuarterlyRow>, {
				table,
			});
		}

		const html = renderToStaticMarkup(React.createElement(GridHarness));

		expect(html).toContain('role="grid"');
		expect(html).toContain('role="gridcell"');
		expect(html).toContain('rowSpan="2"');
		expect(html).toContain('colSpan="2"');
		expect(html).not.toContain('rowSpan="0"');
		expect(html).not.toContain('colSpan="0"');
		expect(html).toContain('data-cell-selected=""');
		expect(html).toContain('data-cell-focused=""');
		expect(html).toContain('aria-selected="true"');
		expect(html).toContain("4 cells selected");
		expect(html).toContain('data-slot="data-table-cell-copy-button"');
	});
});
