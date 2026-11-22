// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
	collapseAllGroups,
	computeColumnAggregation,
	expandAllGroups,
	formatAggregationResult,
	getGroupableColumns,
	mapMetaAggregationToTanStack,
	toggleColumnGrouping,
} from "../aggregations";
import { DataTableProvider } from "../context";
import { DataTableGroupingControl } from "../data-table-grouping";
import { createDataTableColumnHelper } from "../features";
import type { DataTableInstance, UseDataTableOptions } from "../types";
import { useDataTable } from "../use-data-table";

interface OrderRow {
	id: string;
	department: string;
	region: string;
	status: "open" | "closed";
	amount: number | null;
	quantity: number;
	metrics?: { score: number };
}

const ORDERS: OrderRow[] = [
	{
		id: "1",
		department: "Engineering",
		region: "US",
		status: "open",
		amount: 1000,
		quantity: 2,
		metrics: { score: 80 },
	},
	{
		id: "2",
		department: "Engineering",
		region: "US",
		status: "closed",
		amount: 2000,
		quantity: 4,
		metrics: { score: 90 },
	},
	{
		id: "3",
		department: "Engineering",
		region: "EU",
		status: "open",
		amount: 1500,
		quantity: 3,
		metrics: { score: 70 },
	},
	{
		id: "4",
		department: "Design",
		region: "US",
		status: "closed",
		amount: 500,
		quantity: 1,
		metrics: { score: 100 },
	},
	{
		id: "5",
		department: "Design",
		region: "EU",
		status: "open",
		amount: 1000,
		quantity: 5,
		metrics: { score: 60 },
	},
];

const columnHelper = createDataTableColumnHelper<OrderRow>();

const ORDER_COLUMNS = columnHelper.columns([
	columnHelper.display({
		id: "actions",
		header: "Actions",
		cell: () => null,
	}),
	columnHelper.accessor("department", {
		header: "Department",
		meta: { label: "Department" },
	}),
	columnHelper.accessor("region", {
		header: "Region",
		meta: { label: "Region" },
	}),
	columnHelper.accessor("status", {
		header: "Status",
		meta: { label: "Status" },
	}),
	columnHelper.accessor("amount", {
		header: "Amount",
		aggregationFn: "sum",
		enableGrouping: false,
		meta: { label: "Amount", align: "right", aggregation: "sum" },
	}),
	columnHelper.accessor("quantity", {
		header: "Quantity",
		aggregationFn: "mean",
		meta: { label: "Quantity", align: "right", aggregation: "avg" },
	}),
]);

function renderUseDataTable<TData extends object>(
	options: UseDataTableOptions<TData>,
): DataTableInstance<TData> {
	let captured: DataTableInstance<TData> | null = null;
	function Harness() {
		captured = useDataTable(options);
		return null;
	}
	renderToStaticMarkup(React.createElement(Harness));
	if (!captured) {
		throw new Error("Failed to initialize useDataTable in test harness.");
	}
	return captured;
}

/* -------------------------------------------------------------------------- */
/* 1. formatAggregationResult & mapMetaAggregationToTanStack                  */
/* -------------------------------------------------------------------------- */

describe("formatAggregationResult", () => {
	it("formats count values as integers with grouping separators", () => {
		expect(formatAggregationResult("count", 0)).toBe("0");
		expect(formatAggregationResult("count", 42)).toBe("42");
		expect(formatAggregationResult("count", 12500)).toBe("12,500");
		expect(formatAggregationResult("count", 7.9)).toBe("7");
	});

	it("formats sum, avg, min, max up to 2 decimal places", () => {
		expect(formatAggregationResult("sum", 1500)).toBe("1,500");
		expect(formatAggregationResult("avg", 12.3456)).toBe("12.35");
		expect(formatAggregationResult("min", -45.5)).toBe("-45.5");
		expect(formatAggregationResult("max", 0)).toBe("0");
	});

	it("returns em-dash for null or non-finite values", () => {
		expect(formatAggregationResult("sum", null)).toBe("—");
		expect(formatAggregationResult("avg", Number.NaN)).toBe("—");
		expect(formatAggregationResult("min", Number.POSITIVE_INFINITY)).toBe(
			"—",
		);
		expect(formatAggregationResult("max", Number.NEGATIVE_INFINITY)).toBe(
			"—",
		);
		expect(formatAggregationResult("count", null)).toBe("—");
	});
});

describe("mapMetaAggregationToTanStack", () => {
	it("maps avg to mean and preserves other built-in aggregation names", () => {
		expect(mapMetaAggregationToTanStack("avg")).toBe("mean");
		expect(mapMetaAggregationToTanStack("sum")).toBe("sum");
		expect(mapMetaAggregationToTanStack("min")).toBe("min");
		expect(mapMetaAggregationToTanStack("max")).toBe("max");
		expect(mapMetaAggregationToTanStack("count")).toBe("count");
	});
});

/* -------------------------------------------------------------------------- */
/* 2. computeColumnAggregation                                                */
/* -------------------------------------------------------------------------- */

describe("computeColumnAggregation", () => {
	it("computes count, sum, avg, min, max accurately", () => {
		expect(computeColumnAggregation(ORDERS, "id", "count")).toBe("5");
		expect(computeColumnAggregation(ORDERS, "amount", "sum")).toBe("6,000");
		expect(computeColumnAggregation(ORDERS, "amount", "avg")).toBe("1,200");
		expect(computeColumnAggregation(ORDERS, "amount", "min")).toBe("500");
		expect(computeColumnAggregation(ORDERS, "amount", "max")).toBe("2,000");
	});

	it("supports dot-path column ids and custom getValue extractor", () => {
		expect(computeColumnAggregation(ORDERS, "metrics.score", "avg")).toBe(
			"80",
		);
		expect(
			computeColumnAggregation(
				ORDERS,
				"totalValue",
				"sum",
				(row) => (row.amount ?? 0) * row.quantity,
			),
		).toBe("20,000");
	});

	it("handles null, undefined, non-numeric, and empty datasets gracefully", () => {
		const sparse = [
			{ id: "1", value: null as number | string | null | undefined },
			{ id: "2", value: undefined },
			{ id: "3", value: "" },
			{ id: "4", value: "not-a-number" },
			{ id: "5", value: Number.NaN },
			{ id: "6", value: "25.5" },
			{ id: "7", value: 14.5 },
		];

		expect(computeColumnAggregation(sparse, "value", "count")).toBe("7");
		expect(computeColumnAggregation(sparse, "value", "sum")).toBe("40");
		expect(computeColumnAggregation(sparse, "value", "avg")).toBe("20");
		expect(computeColumnAggregation(sparse, "value", "min")).toBe("14.5");
		expect(computeColumnAggregation(sparse, "value", "max")).toBe("25.5");

		const allNull = [{ value: null }, { value: undefined }];
		expect(computeColumnAggregation(allNull, "value", "sum")).toBe("—");
		expect(computeColumnAggregation(allNull, "value", "avg")).toBe("—");
		expect(computeColumnAggregation(allNull, "value", "min")).toBe("—");
		expect(computeColumnAggregation(allNull, "value", "max")).toBe("—");

		expect(computeColumnAggregation([], "amount", "count")).toBe("0");
		expect(computeColumnAggregation([], "amount", "sum")).toBe("—");
		expect(computeColumnAggregation([], "amount", "avg")).toBe("—");
		expect(computeColumnAggregation([], "amount", "min")).toBe("—");
		expect(computeColumnAggregation([], "amount", "max")).toBe("—");
	});

	it("supports custom aggregation functions returning ReactNode", () => {
		const result = computeColumnAggregation(ORDERS, "status", (rows) => {
			const openCount = rows.filter((r) => r.status === "open").length;
			return `${openCount}/${rows.length} open`;
		});
		expect(result).toBe("3/5 open");

		const elementResult = computeColumnAggregation(
			ORDERS,
			"amount",
			(rows) =>
				React.createElement("strong", null, `Rows: ${rows.length}`),
		);
		expect(renderToStaticMarkup(elementResult as React.ReactElement)).toBe(
			"<strong>Rows: 5</strong>",
		);
	});
});

/* -------------------------------------------------------------------------- */
/* 3. TanStack Table v9.3.1 Grouping & Group Aggregations                     */
/* -------------------------------------------------------------------------- */

describe("grouping helpers & TanStack Table v9.3.1 grouped row model", () => {
	it("returns only groupable leaf columns via getGroupableColumns", () => {
		const enabledTable = renderUseDataTable({
			data: ORDERS,
			columns: ORDER_COLUMNS,
			enableGrouping: true,
		});
		const groupableIds = getGroupableColumns(enabledTable).map((c) => c.id);
		expect(groupableIds).toEqual([
			"department",
			"region",
			"status",
			"quantity",
		]);
		expect(groupableIds).not.toContain("actions");
		expect(groupableIds).not.toContain("amount");

		const disabledTable = renderUseDataTable({
			data: ORDERS,
			columns: ORDER_COLUMNS,
			enableGrouping: false,
		});
		expect(getGroupableColumns(disabledTable)).toEqual([]);
	});

	it("toggles grouping state in order and ignores non-groupable columns", () => {
		const table = renderUseDataTable({
			data: ORDERS,
			columns: ORDER_COLUMNS,
			enableGrouping: true,
		});

		toggleColumnGrouping(table, "department");
		expect(table.dataTableStore.get().grouping).toEqual(["department"]);

		toggleColumnGrouping(table, "region");
		expect(table.dataTableStore.get().grouping).toEqual([
			"department",
			"region",
		]);

		// Non-groupable column (enableGrouping: false) is ignored
		toggleColumnGrouping(table, "amount");
		expect(table.dataTableStore.get().grouping).toEqual([
			"department",
			"region",
		]);

		// Removing first column preserves remaining order
		toggleColumnGrouping(table, "department");
		expect(table.dataTableStore.get().grouping).toEqual(["region"]);
	});

	it("works identically in server mode (mutates grouping state)", () => {
		const table = renderUseDataTable({
			data: ORDERS,
			columns: ORDER_COLUMNS,
			mode: "server",
			enableGrouping: true,
		});

		toggleColumnGrouping(table, "department");
		toggleColumnGrouping(table, "status");
		expect(table.dataTableStore.get().grouping).toEqual([
			"department",
			"status",
		]);
	});

	it("produces single-column grouped rows with TanStack v9.3.1 aggregationFn values", () => {
		const table = renderUseDataTable({
			data: ORDERS,
			columns: ORDER_COLUMNS,
			enableGrouping: { defaultGrouped: ["department"] },
			enableRowExpansion: true,
		});

		const groupedRows = table.getGroupedRowModel().rows;
		expect(groupedRows.length).toBe(2);
		expect(groupedRows.every((r) => r.getIsGrouped())).toBe(true);

		const engRow = groupedRows.find(
			(r) => r.groupingValue === "Engineering",
		);
		const designRow = groupedRows.find((r) => r.groupingValue === "Design");

		expect(engRow).toBeDefined();
		expect(designRow).toBeDefined();
		expect(engRow?.groupingColumnId).toBe("department");
		expect(engRow?.subRows.length).toBe(3);
		expect(engRow?.getValue("amount")).toBe(4500);
		expect(engRow?.getValue("quantity")).toBe(3);

		expect(designRow?.subRows.length).toBe(2);
		expect(designRow?.getValue("amount")).toBe(1500);
		expect(designRow?.getValue("quantity")).toBe(3);
	});

	it("supports multi-column nested grouping and expand/collapse helpers", () => {
		const table = renderUseDataTable({
			data: ORDERS,
			columns: ORDER_COLUMNS,
			enableGrouping: { defaultGrouped: ["department", "region"] },
			enableRowExpansion: true,
			enablePagination: false,
		});

		// Collapsed by default: only 2 top-level department groups visible
		expect(table.getRowModel().rows.length).toBe(2);

		const engGroup = table
			.getGroupedRowModel()
			.rows.find((r) => r.groupingValue === "Engineering");
		expect(engGroup?.subRows.length).toBe(2); // US and EU sub-groups
		const engUsGroup = engGroup?.subRows.find(
			(r) => r.groupingValue === "US",
		);
		expect(engUsGroup?.getIsGrouped()).toBe(true);
		expect(engUsGroup?.groupingColumnId).toBe("region");
		expect(engUsGroup?.subRows.length).toBe(2);
		expect(engUsGroup?.getValue("amount")).toBe(3000);

		// Expand all groups -> 2 dept + 4 region sub-groups + 5 leaf rows = 11 rows
		expandAllGroups(table);
		expect(table.dataTableStore.get().expanded).toBe(true);
		expect(table.getRowModel().rows.length).toBe(11);

		// Collapse all groups -> back to 2 top-level rows
		collapseAllGroups(table);
		expect(table.dataTableStore.get().expanded).toEqual({});
		expect(table.getRowModel().rows.length).toBe(2);
	});

	it("supports group-level sorting on aggregated columns", () => {
		const table = renderUseDataTable({
			data: ORDERS,
			columns: ORDER_COLUMNS,
			enableGrouping: { defaultGrouped: ["department"] },
			initialState: {
				sorting: [{ id: "amount", desc: false }],
			},
		});

		const values = table
			.getRowModel()
			.rows.map((r) => r.groupingValue as string);
		// Design (1500) < Engineering (4500)
		expect(values).toEqual(["Design", "Engineering"]);
	});
});

/* -------------------------------------------------------------------------- */
/* 4. DataTableGroupingControl SSR Rendering                                  */
/* -------------------------------------------------------------------------- */

describe("DataTableGroupingControl", () => {
	it("renders default trigger label via DataTableProvider", () => {
		function Harness() {
			const table = useDataTable({
				data: ORDERS,
				columns: ORDER_COLUMNS,
				enableGrouping: true,
			});
			return React.createElement(
				DataTableProvider as React.ComponentType<{
					table: DataTableInstance<OrderRow>;
					children?: React.ReactNode;
				}>,
				{ table },
				React.createElement(DataTableGroupingControl),
			);
		}

		const html = renderToStaticMarkup(React.createElement(Harness));
		expect(html).toContain("Group by");
		expect(html).toContain('data-slot="data-table-grouping-trigger"');
	});

	it("renders active column badges for 1-2 grouped columns and count badge for 3+", () => {
		function TwoGroupsHarness() {
			const table = useDataTable({
				data: ORDERS,
				columns: ORDER_COLUMNS,
				enableGrouping: { defaultGrouped: ["department", "region"] },
			});
			return React.createElement(DataTableGroupingControl<OrderRow>, {
				table,
			});
		}

		const twoHtml = renderToStaticMarkup(
			React.createElement(TwoGroupsHarness),
		);
		expect(twoHtml).toContain("Department");
		expect(twoHtml).toContain("Region");

		function ThreeGroupsHarness() {
			const table = useDataTable({
				data: ORDERS,
				columns: ORDER_COLUMNS,
				enableGrouping: {
					defaultGrouped: ["department", "region", "status"],
				},
			});
			return React.createElement(DataTableGroupingControl<OrderRow>, {
				table,
			});
		}

		const threeHtml = renderToStaticMarkup(
			React.createElement(ThreeGroupsHarness),
		);
		expect(threeHtml).toContain("3 levels");
	});

	it("throws when rendered without DataTableProvider or explicit table", () => {
		expect(() =>
			renderToStaticMarkup(React.createElement(DataTableGroupingControl)),
		).toThrow(
			"DataTableGroupingControl must be used within a <DataTableProvider> or given an explicit `table`.",
		);
	});
});
