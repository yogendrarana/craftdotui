// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ContextMenu } from "@craftdotui/baseui/components/context-menu";
import { Menu } from "@craftdotui/baseui/components/menu";
import { DataTable } from "../data-table";
import { DataTableBulkActions } from "../data-table-bulk-actions";
import { DataTableRowActions } from "../data-table-row-actions";
import { createDataTableColumnHelper } from "../features";
import {
	injectSystemColumns,
	resolveSystemColumnConfig,
	SYSTEM_COLUMN_IDS,
} from "../system-columns";
import type { DataTableInstance, UseDataTableOptions } from "../types";
import { useDataTable } from "../use-data-table";

interface TaskRow {
	id: string;
	title: string;
	category: string;
	hours: number;
	subRows?: TaskRow[];
}

const TASKS: TaskRow[] = [
	{ id: "t1", title: "Design API", category: "Core", hours: 4 },
	{ id: "t2", title: "Build UI", category: "UI", hours: 6 },
	{ id: "t3", title: "Write Tests", category: "Core", hours: 3 },
	{ id: "t4", title: "Ship Docs", category: "Docs", hours: 2 },
];

const TREE_TASKS: TaskRow[] = [
	{
		id: "p1",
		title: "Phase 4",
		category: "Core",
		hours: 10,
		subRows: [
			{ id: "p1.1", title: "Row Selection", category: "Core", hours: 4 },
			{ id: "p1.2", title: "Row Pinning", category: "Core", hours: 6 },
		],
	},
	{
		id: "p2",
		title: "Phase 5",
		category: "Add-ons",
		hours: 8,
	},
];

const columnHelper = createDataTableColumnHelper<TaskRow>();

const COLUMNS = columnHelper.columns([
	columnHelper.accessor("title", {
		header: "Title",
		size: 200,
		meta: { label: "Title" },
	}),
	columnHelper.accessor("category", {
		header: "Category",
		size: 120,
		meta: { label: "Category" },
	}),
	columnHelper.accessor("hours", {
		header: "Hours",
		size: 100,
		meta: { label: "Hours", align: "right" },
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
/* 1. System Column Injection                                                 */
/* -------------------------------------------------------------------------- */

describe("injectSystemColumns", () => {
	it("returns original columns when no row features or action slots are enabled", () => {
		const config = resolveSystemColumnConfig(false, false);
		const result = injectSystemColumns(COLUMNS, config);
		expect(result).toBe(COLUMNS);
	});

	it("prepends _select and _expand and appends _actions with exportable: false", () => {
		const config = resolveSystemColumnConfig(
			{ mode: "multi", enableSelectAll: true },
			true,
		);
		const result = injectSystemColumns(COLUMNS, config, {
			renderRowActions: () => React.createElement("span", null, "Act"),
		});

		const ids = result.map((col) => col.id);
		expect(ids[0]).toBe(SYSTEM_COLUMN_IDS.SELECT);
		expect(ids[1]).toBe(SYSTEM_COLUMN_IDS.EXPAND);
		expect(ids[ids.length - 1]).toBe(SYSTEM_COLUMN_IDS.ACTIONS);

		expect(result[0]?.meta?.exportable).toBe(false);
		expect(result[1]?.meta?.exportable).toBe(false);
		expect(result[result.length - 1]?.meta?.exportable).toBe(false);
	});

	it("does not duplicate system columns if already provided by consumer", () => {
		const customCols = [
			{ id: "_select", header: "Custom Select", cell: () => null },
			{ id: "_expand", header: "Custom Expand", cell: () => null },
			...COLUMNS,
			{ id: "_actions", header: "Custom Actions", cell: () => null },
		];
		const config = resolveSystemColumnConfig(true, true);
		const result = injectSystemColumns(customCols, config, {
			renderRowActions: () => React.createElement("span", null, "Act"),
		});
		expect(result.length).toBe(customCols.length);
	});
});

/* -------------------------------------------------------------------------- */
/* 2. Row Selection (Single, Multi, Select Page / All) & Bulk Actions         */
/* -------------------------------------------------------------------------- */

describe("row selection & DataTableBulkActions", () => {
	it("supports single-row selection mode where selecting a new row replaces the previous one", () => {
		const table = renderUseDataTable({
			data: TASKS,
			columns: COLUMNS,
			getRowId: (row) => row.id,
			enableRowSelection: { mode: "single" },
		});

		expect(table.config.rowSelection.enabled).toBe(true);
		expect(table.config.rowSelection.mode).toBe("single");
		expect(table.config.rowSelection.enableSelectAll).toBe(false);

		const [first, second] = table.getRowModel().rows;
		first?.toggleSelected(true);
		expect(table.getSelectedRowIds()).toEqual(["t1"]);

		second?.toggleSelected(true);
		expect(table.getSelectedRowIds()).toEqual(["t2"]);
	});

	it("supports multi-row selection with select page, select all, and clear", () => {
		const table = renderUseDataTable({
			data: TASKS,
			columns: COLUMNS,
			getRowId: (row) => row.id,
			enableRowSelection: { mode: "multi", enableSelectAll: true },
			enablePagination: { pageSize: 2 },
		});

		table.toggleAllPageRowsSelected(true);
		expect(table.getSelectedRowIds()).toEqual(["t1", "t2"]);
		expect(table.getIsAllPageRowsSelected()).toBe(true);
		expect(table.getIsAllRowsSelected()).toBe(false);

		table.toggleAllRowsSelected(true);
		expect(table.getSelectedRowIds()).toEqual(["t1", "t2", "t3", "t4"]);
		expect(table.getIsAllRowsSelected()).toBe(true);

		table.resetRowSelection(true);
		expect(table.getSelectedRowIds()).toEqual([]);
	});

	it("renders nothing in DataTableBulkActions when 0 rows are selected and renders bar when selected", () => {
		const emptyMarkup = renderToStaticMarkup(
			React.createElement(DataTable<TaskRow>, {
				data: TASKS,
				columns: COLUMNS,
				getRowId: (row) => row.id,
				enableRowSelection: { mode: "multi", enableSelectAll: true },
			}),
		);
		expect(emptyMarkup).not.toContain(
			'data-slot="data-table-bulk-actions"',
		);

		const selectedMarkup = renderToStaticMarkup(
			React.createElement(DataTable<TaskRow>, {
				data: TASKS,
				columns: COLUMNS,
				getRowId: (row) => row.id,
				enableRowSelection: { mode: "multi", enableSelectAll: true },
				enablePagination: { pageSize: 2 },
				initialState: { rowSelection: { t1: true } },
				slots: {
					renderBulkActions: ({ selectedRows }) =>
						React.createElement(
							"button",
							{ type: "button" },
							`Archive (${selectedRows.length})`,
						),
				},
			}),
		);
		expect(selectedMarkup).toContain('data-slot="data-table-bulk-actions"');
		expect(selectedMarkup).toContain("1 selected");
		expect(selectedMarkup).toContain("Select page");
		expect(selectedMarkup).toContain("Select all (4)");
		expect(selectedMarkup).toContain("Archive (1)");
		expect(selectedMarkup).toContain("Clear");
	});

	it("supports DataTableBulkActions with explicit table prop and children", () => {
		const table = renderUseDataTable({
			data: TASKS,
			columns: COLUMNS,
			getRowId: (row) => row.id,
			enableRowSelection: true,
			initialState: { rowSelection: { t1: true, t2: true } },
		});

		const markup = renderToStaticMarkup(
			React.createElement(
				DataTableBulkActions<TaskRow>,
				{ table },
				React.createElement("span", null, "Custom child action"),
			),
		);
		expect(markup).toContain("2 selected");
		expect(markup).toContain("Custom child action");
	});
});

/* -------------------------------------------------------------------------- */
/* 3. Row Expansion (Sub-Component & Nested getSubRows)                       */
/* -------------------------------------------------------------------------- */

describe("row expansion", () => {
	it("renders expand toggle and sub-component content when row is expanded", () => {
		const markup = renderToStaticMarkup(
			React.createElement(DataTable<TaskRow>, {
				data: TASKS,
				columns: COLUMNS,
				getRowId: (row) => row.id,
				enableRowExpansion: true,
				initialState: { expanded: { t1: true } },
				slots: {
					renderSubComponent: ({ row }) =>
						React.createElement(
							"div",
							{ "data-test": "detail-panel" },
							`Details for ${row.original.title}`,
						),
				},
			}),
		);

		expect(markup).toContain('data-slot="data-table-expand-toggle"');
		expect(markup).toContain('data-slot="data-table-expanded-row"');
		expect(markup).toContain("Details for Design API");
	});

	it("expands nested sub-rows when getSubRows is configured", () => {
		const table = renderUseDataTable({
			data: TREE_TASKS,
			columns: COLUMNS,
			getRowId: (row) => row.id,
			enableRowExpansion: {
				getSubRows: (row) => row.subRows,
			},
		});

		expect(table.getRowModel().rows.length).toBe(2);
		const parentRow = table.getRowModel().rows[0];
		expect(parentRow?.getCanExpand()).toBe(true);
		expect(table.getRowModel().rows[1]?.getCanExpand()).toBe(false);

		parentRow?.toggleExpanded(true);
		expect(table.getRowModel().rows.length).toBe(4);
		expect(table.getRowModel().rows[1]?.depth).toBe(1);
		expect(table.getRowModel().rows[1]?.original.title).toBe(
			"Row Selection",
		);
	});
});

/* -------------------------------------------------------------------------- */
/* 4. Row Pinning (Top & Bottom)                                              */
/* -------------------------------------------------------------------------- */

describe("row pinning", () => {
	it("partitions rows into top, center, and bottom regions and renders data-pinned attributes", () => {
		const table = renderUseDataTable({
			data: TASKS,
			columns: COLUMNS,
			getRowId: (row) => row.id,
			enableRowPinning: true,
		});

		const rows = table.getRowModel().rows;
		rows[0]?.pin("top");
		rows[3]?.pin("bottom");

		expect(table.getTopRows().map((r) => r.id)).toEqual(["t1"]);
		expect(table.getCenterRows().map((r) => r.id)).toEqual(["t2", "t3"]);
		expect(table.getBottomRows().map((r) => r.id)).toEqual(["t4"]);

		rows[0]?.pin(false);
		expect(table.getTopRows().length).toBe(0);

		const markup = renderToStaticMarkup(
			React.createElement(DataTable<TaskRow>, {
				data: TASKS,
				columns: COLUMNS,
				getRowId: (row) => row.id,
				enableRowPinning: true,
				initialState: {
					rowPinning: { top: ["t1"], bottom: ["t4"] },
				},
			}),
		);

		expect(markup).toContain('data-pinned="top"');
		expect(markup).toContain('data-pinned="bottom"');
	});
});

/* -------------------------------------------------------------------------- */
/* 5. Row Actions, Context Menu & Density                                     */
/* -------------------------------------------------------------------------- */

describe("row actions, context menu, and density", () => {
	it("renders DataTableRowActions trigger inside injected _actions column", () => {
		const markup = renderToStaticMarkup(
			React.createElement(DataTable<TaskRow>, {
				data: TASKS,
				columns: COLUMNS,
				getRowId: (row) => row.id,
				enableRowPinning: true,
				slots: {
					renderRowActions: ({ row }) =>
						React.createElement(
							DataTableRowActions<TaskRow>,
							{ row },
							React.createElement(Menu.Item, null, "Inspect"),
						),
				},
			}),
		);

		expect(markup).toContain('data-slot="data-table-row-actions-trigger"');
		expect(markup).toContain('aria-label="Open row actions"');
	});

	it("wraps rows with ContextMenu when slots.renderRowContextMenu is provided", () => {
		const markup = renderToStaticMarkup(
			React.createElement(DataTable<TaskRow>, {
				data: TASKS,
				columns: COLUMNS,
				getRowId: (row) => row.id,
				slots: {
					renderRowContextMenu: ({ row }) =>
						React.createElement(
							ContextMenu.Item,
							null,
							`Copy ${row.original.id}`,
						),
				},
			}),
		);

		expect(markup).toContain('data-slot="context-menu-trigger"');
	});

	it("applies data-density attribute for compact, default, and comfortable densities", () => {
		for (const density of ["compact", "default", "comfortable"] as const) {
			const markup = renderToStaticMarkup(
				React.createElement(DataTable<TaskRow>, {
					data: TASKS,
					columns: COLUMNS,
					initialState: { density },
				}),
			);
			expect(markup).toContain(`data-density="${density}"`);
		}
	});

	it("renders DataTableRowDensityControl in toolbar by default and hides it when enableRowDensity is false", () => {
		const defaultMarkup = renderToStaticMarkup(
			React.createElement(DataTable<TaskRow>, {
				data: TASKS,
				columns: COLUMNS,
			}),
		);
		expect(defaultMarkup).toContain(
			'data-slot="data-table-row-density-control-trigger"',
		);

		const hiddenMarkup = renderToStaticMarkup(
			React.createElement(DataTable<TaskRow>, {
				data: TASKS,
				columns: COLUMNS,
				enableRowDensity: false,
			}),
		);
		expect(hiddenMarkup).not.toContain(
			'data-slot="data-table-row-density-control-trigger"',
		);
	});
});
