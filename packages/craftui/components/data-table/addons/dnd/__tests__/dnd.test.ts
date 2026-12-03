// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
	DataTable,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";
import {
	DataTableDraggableHeader,
	ROW_DRAG_COLUMN_ID,
	createDraggableDataTableBody,
	createRowDragColumn,
	reorderColumnOrder,
	reorderRowsById,
} from "../index";

interface SampleItem {
	id: string;
	name: string;
	category: string;
	priority: number;
}

const SAMPLE_ITEMS: SampleItem[] = [
	{ id: "row-1", name: "Alpha", category: "Core", priority: 1 },
	{ id: "row-2", name: "Beta", category: "Add-on", priority: 2 },
	{ id: "row-3", name: "Gamma", category: "Docs", priority: 3 },
	{ id: "row-4", name: "Delta", category: "Core", priority: 4 },
];

const columnHelper = createDataTableColumnHelper<SampleItem>();

const SAMPLE_COLUMNS = columnHelper.columns([
	createRowDragColumn<SampleItem>(),
	columnHelper.accessor("name", {
		header: "Name",
		meta: { label: "Name" },
	}),
	columnHelper.accessor("category", {
		header: "Category",
		meta: { label: "Category" },
	}),
	columnHelper.accessor("priority", {
		header: "Priority",
		meta: { label: "Priority", align: "right" },
	}),
]);

/* -------------------------------------------------------------------------- */
/* 1. Pure Reordering Utilities                                               */
/* -------------------------------------------------------------------------- */

describe("reorderColumnOrder", () => {
	const allColumns = ["_drag", "name", "category", "priority"];

	it("populates from allColumnIds when currentOrder is empty", () => {
		const next = reorderColumnOrder([], allColumns, "name", "priority");
		expect(next).toEqual(["_drag", "category", "priority", "name"]);
	});

	it("reorders an existing columnOrder array without mutating input", () => {
		const current = ["_drag", "name", "category", "priority"];
		const next = reorderColumnOrder(
			current,
			allColumns,
			"priority",
			"name",
		);

		expect(next).toEqual(["_drag", "priority", "name", "category"]);
		expect(current).toEqual(["_drag", "name", "category", "priority"]);
	});

	it("appends missing columns from allColumnIds when reordering partial order", () => {
		const current = ["_drag", "name"];
		const next = reorderColumnOrder(
			current,
			allColumns,
			"name",
			"priority",
		);

		expect(next).toEqual(["_drag", "category", "priority", "name"]);
	});

	it("returns currentOrder unchanged when activeId equals overId or IDs are invalid", () => {
		const empty: string[] = [];
		expect(reorderColumnOrder(empty, allColumns, "name", "name")).toBe(
			empty,
		);
		expect(reorderColumnOrder(empty, allColumns, "missing", "name")).toBe(
			empty,
		);
		expect(reorderColumnOrder(empty, allColumns, "name", "missing")).toBe(
			empty,
		);

		const current = ["_drag", "name", "category", "priority"];
		expect(reorderColumnOrder(current, allColumns, "name", "name")).toBe(
			current,
		);
		expect(reorderColumnOrder(current, allColumns, "unknown", "name")).toBe(
			current,
		);
		expect(reorderColumnOrder(current, allColumns, "name", "unknown")).toBe(
			current,
		);
	});
});

describe("reorderRowsById", () => {
	const getId = (item: SampleItem) => item.id;

	it("reorders rows forward and backward without mutating the source array", () => {
		const movedDown = reorderRowsById(
			SAMPLE_ITEMS,
			getId,
			"row-1",
			"row-3",
		);
		expect(movedDown.map(getId)).toEqual([
			"row-2",
			"row-3",
			"row-1",
			"row-4",
		]);
		expect(SAMPLE_ITEMS.map(getId)).toEqual([
			"row-1",
			"row-2",
			"row-3",
			"row-4",
		]);

		const movedUp = reorderRowsById(movedDown, getId, "row-4", "row-2");
		expect(movedUp.map(getId)).toEqual([
			"row-4",
			"row-2",
			"row-3",
			"row-1",
		]);
	});

	it("supports index-based fallback IDs", () => {
		const moved = reorderRowsById(
			SAMPLE_ITEMS,
			(_row, index) => String(index),
			"0",
			"2",
		);
		expect(moved.map(getId)).toEqual(["row-2", "row-3", "row-1", "row-4"]);
	});

	it("returns original array unchanged when activeId === overId or IDs are missing", () => {
		expect(reorderRowsById(SAMPLE_ITEMS, getId, "row-1", "row-1")).toBe(
			SAMPLE_ITEMS,
		);
		expect(reorderRowsById(SAMPLE_ITEMS, getId, "missing", "row-2")).toBe(
			SAMPLE_ITEMS,
		);
		expect(reorderRowsById(SAMPLE_ITEMS, getId, "row-1", "missing")).toBe(
			SAMPLE_ITEMS,
		);
	});
});

/* -------------------------------------------------------------------------- */
/* 2. createRowDragColumn                                                     */
/* -------------------------------------------------------------------------- */

describe("createRowDragColumn", () => {
	it("returns a display column with expected id, sizing, feature flags, and meta", () => {
		const col = createRowDragColumn<SampleItem>();

		expect(col.id).toBe(ROW_DRAG_COLUMN_ID);
		expect(col.id).toBe("_drag");
		expect(col.size).toBe(40);
		expect(col.enableSorting).toBe(false);
		expect(col.enableHiding).toBe(false);
		expect(col.enableResizing).toBe(false);
		expect(col.enableGrouping).toBe(false);
		expect(col.meta?.exportable).toBe(false);
	});

	it("accepts custom size and label options", () => {
		const col = createRowDragColumn<SampleItem>({
			size: 48,
			label: "Move item",
		});

		expect(col.size).toBe(48);
		expect(col.id).toBe("_drag");
	});
});

/* -------------------------------------------------------------------------- */
/* 3. SSR Integration with <DataTable components={{ header, body }} />        */
/* -------------------------------------------------------------------------- */

describe("DataTable DnD SSR integration", () => {
	it("renders DataTable with DataTableDraggableHeader and createDraggableDataTableBody", () => {
		const DraggableBody = createDraggableDataTableBody<SampleItem>({
			getRowId: (row) => row.id,
			onRowOrderChange: () => {},
		});

		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleItem>, {
				data: SAMPLE_ITEMS,
				columns: SAMPLE_COLUMNS,
				getRowId: (row) => row.id,
				components: {
					header: DataTableDraggableHeader,
					body: DraggableBody,
				},
			}),
		);

		// Draggable header markers & column drag handles
		expect(html).toContain('data-slot="data-table-draggable-header"');
		expect(html).toContain('data-slot="data-table-draggable-head"');
		expect(html).toContain('data-slot="data-table-column-drag-handle"');
		expect(html).toContain('aria-label="Drag to reorder Name column"');
		expect(html).toContain('aria-label="Drag to reorder Category column"');
		expect(html).toContain('aria-label="Drag to reorder Priority column"');

		// _drag system column itself should NOT have a column reorder drag handle
		expect(html).not.toContain(
			'aria-label="Drag to reorder Reorder column"',
		);

		// Preserves aria-sort and resize handles on sortable/resizable columns
		expect(html).toContain('aria-sort="none"');
		expect(html).toContain('data-slot="data-table-column-resizer"');

		// Draggable body & row drag handles with data-row-click-ignore
		expect(html).toContain('data-slot="data-table-draggable-body"');
		expect(html).toContain('data-slot="data-table-draggable-row"');
		expect(html).toContain('data-slot="data-table-row-drag-handle"');
		expect(html).toContain('data-row-click-ignore=""');

		// Row data rendered in order
		expect(html).toContain("Alpha");
		expect(html).toContain("Beta");
		expect(html).toContain("Gamma");
		expect(html).toContain("Delta");
	});

	it("omits column drag handles on pinned columns", () => {
		const DraggableBody = createDraggableDataTableBody<SampleItem>({
			getRowId: (row) => row.id,
			onRowOrderChange: () => {},
		});

		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleItem>, {
				data: SAMPLE_ITEMS,
				columns: SAMPLE_COLUMNS,
				getRowId: (row) => row.id,
				enableColumnPinning: { defaultStart: ["name"] },
				components: {
					header: DataTableDraggableHeader,
					body: DraggableBody,
				},
			}),
		);

		expect(html).not.toContain('aria-label="Drag to reorder Name column"');
		expect(html).toContain('aria-label="Drag to reorder Category column"');
		expect(html).toContain('data-pinned="start"');
	});

	it("renders empty state cleanly inside DraggableBody when data is empty", () => {
		const DraggableBody = createDraggableDataTableBody<SampleItem>({
			getRowId: (row) => row.id,
			onRowOrderChange: () => {},
		});

		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleItem>, {
				data: [],
				columns: SAMPLE_COLUMNS,
				getRowId: (row) => row.id,
				components: {
					header: DataTableDraggableHeader,
					body: DraggableBody,
				},
			}),
		);

		expect(html).toContain('data-slot="data-table-draggable-body"');
		expect(html).not.toContain('data-slot="data-table-draggable-row"');
	});
});
