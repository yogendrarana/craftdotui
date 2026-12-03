// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { SortingState } from "@tanstack/react-table";
import {
	DataTable,
	createDataTableColumnHelper,
	useDataTable,
	type DataTableQueryState,
	type QueryChangeTrigger,
} from "@craftdotui/craftui/components/data-table";
import {
	DataTableSortBuilder,
	addSortColumn,
	removeSortColumn,
	reorderSortingState,
	updateSortColumn,
} from "../index";

interface SampleRow {
	id: string;
	name: string;
	status: "active" | "paused";
	amount: number;
}

const SAMPLE_DATA: SampleRow[] = [
	{ id: "1", name: "Charlie", status: "active", amount: 300 },
	{ id: "2", name: "Alice", status: "paused", amount: 100 },
	{ id: "3", name: "Bob", status: "active", amount: 500 },
	{ id: "4", name: "Diana", status: "paused", amount: 400 },
];

const columnHelper = createDataTableColumnHelper<SampleRow>();

const SAMPLE_COLUMNS = columnHelper.columns([
	columnHelper.accessor("name", {
		header: "Name",
		meta: { label: "Customer Name" },
	}),
	columnHelper.accessor("status", {
		header: "Status",
	}),
	columnHelper.accessor("amount", {
		header: "Amount",
		meta: { label: "Total Amount", align: "right" },
	}),
]);

/* -------------------------------------------------------------------------- */
/* 1. Pure Sorting State Helpers                                              */
/* -------------------------------------------------------------------------- */

describe("DataTableSortBuilder pure helpers", () => {
	it("addSortColumn appends a new sort rule and prevents duplicates", () => {
		const initial: SortingState = [{ id: "status", desc: false }];

		const added = addSortColumn(initial, "amount", true);
		expect(added).toEqual([
			{ id: "status", desc: false },
			{ id: "amount", desc: true },
		]);
		// Does not mutate input
		expect(initial).toEqual([{ id: "status", desc: false }]);

		// Default direction is ascending (desc: false)
		const addedDefault = addSortColumn(added, "name");
		expect(addedDefault).toEqual([
			{ id: "status", desc: false },
			{ id: "amount", desc: true },
			{ id: "name", desc: false },
		]);

		// Duplicate column ID is a no-op returning same reference
		const duplicate = addSortColumn(added, "status", true);
		expect(duplicate).toBe(added);
	});

	it("updateSortColumn updates direction and column ID while preventing duplicates", () => {
		const initial: SortingState = [
			{ id: "status", desc: false },
			{ id: "amount", desc: true },
		];

		// Toggle direction
		const toggled = updateSortColumn(initial, "status", { desc: true });
		expect(toggled).toEqual([
			{ id: "status", desc: true },
			{ id: "amount", desc: true },
		]);
		expect(initial[0]?.desc).toBe(false);

		// Change column ID to unused column
		const renamed = updateSortColumn(toggled, "amount", { id: "name" });
		expect(renamed).toEqual([
			{ id: "status", desc: true },
			{ id: "name", desc: true },
		]);

		// Prevent changing to a column ID already present in sorting
		const conflict = updateSortColumn(toggled, "amount", { id: "status" });
		expect(conflict).toBe(toggled);

		// Unknown column ID is a no-op
		const unknown = updateSortColumn(toggled, "nonexistent", {
			desc: false,
		});
		expect(unknown).toBe(toggled);
	});

	it("removeSortColumn removes an existing sort rule and ignores missing IDs", () => {
		const initial: SortingState = [
			{ id: "status", desc: false },
			{ id: "amount", desc: true },
		];

		const removed = removeSortColumn(initial, "status");
		expect(removed).toEqual([{ id: "amount", desc: true }]);
		expect(initial).toHaveLength(2);

		const missing = removeSortColumn(initial, "missing");
		expect(missing).toBe(initial);
	});

	it("reorderSortingState reorders sort priority cleanly", () => {
		const initial: SortingState = [
			{ id: "status", desc: false },
			{ id: "amount", desc: true },
			{ id: "name", desc: false },
		];

		const movedDown = reorderSortingState(initial, "status", "name");
		expect(movedDown).toEqual([
			{ id: "amount", desc: true },
			{ id: "name", desc: false },
			{ id: "status", desc: false },
		]);

		const movedUp = reorderSortingState(movedDown, "status", "amount");
		expect(movedUp).toEqual([
			{ id: "status", desc: false },
			{ id: "amount", desc: true },
			{ id: "name", desc: false },
		]);

		// Same ID or missing ID returns original reference
		expect(reorderSortingState(initial, "status", "status")).toBe(initial);
		expect(reorderSortingState(initial, "missing", "name")).toBe(initial);
		expect(reorderSortingState(initial, "status", "missing")).toBe(initial);
	});
});

/* -------------------------------------------------------------------------- */
/* 2. SSR Integration & Explicit Table Prop                                   */
/* -------------------------------------------------------------------------- */

describe("DataTableSortBuilder SSR & integration", () => {
	it("renders inside <DataTable slots={{ toolbarEnd }} /> without badge when unsorted", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleRow>, {
				data: SAMPLE_DATA,
				columns: SAMPLE_COLUMNS,
				slots: {
					toolbarEnd: React.createElement(DataTableSortBuilder),
				},
			}),
		);

		expect(html).toContain('data-slot="data-table-sort-builder-trigger"');
		expect(html).toContain("Sort");
		expect(html).not.toContain('data-slot="data-table-sort-builder-count"');
	});

	it("renders active sort count badge and multi-sorted rows when sorting state is present", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleRow>, {
				data: SAMPLE_DATA,
				columns: SAMPLE_COLUMNS,
				initialState: {
					sorting: [
						{ id: "status", desc: false },
						{ id: "amount", desc: true },
					],
				},
				slots: {
					toolbarEnd: React.createElement(DataTableSortBuilder),
				},
			}),
		);

		expect(html).toContain('data-slot="data-table-sort-builder-trigger"');
		expect(html).toContain('data-slot="data-table-sort-builder-count"');
		expect(html).toContain(">2<");

		// Multi-sort order: status asc ("active" before "paused"), then amount desc
		// active: Bob (500) before Charlie (300)
		// paused: Diana (400) before Alice (100)
		const bobIdx = html.indexOf("Bob");
		const charlieIdx = html.indexOf("Charlie");
		const dianaIdx = html.indexOf("Diana");
		const aliceIdx = html.indexOf("Alice");

		expect(bobIdx).toBeGreaterThan(-1);
		expect(bobIdx).toBeLessThan(charlieIdx);
		expect(charlieIdx).toBeLessThan(dianaIdx);
		expect(dianaIdx).toBeLessThan(aliceIdx);
	});

	it("supports an explicit `table` prop outside <DataTableProvider>", () => {
		function ExplicitHarness() {
			const table = useDataTable({
				data: SAMPLE_DATA,
				columns: SAMPLE_COLUMNS,
				initialState: {
					sorting: [{ id: "amount", desc: true }],
				},
			});
			return React.createElement(DataTableSortBuilder<SampleRow>, {
				table,
				label: "Order",
			});
		}

		const html = renderToStaticMarkup(React.createElement(ExplicitHarness));
		expect(html).toContain("Order");
		expect(html).toContain('data-slot="data-table-sort-builder-count"');
		expect(html).toContain(">1<");
	});

	it("emits onQueryChange with trigger 'sorting' when mutating via table.setSorting", () => {
		const calls: Array<{
			query: DataTableQueryState;
			trigger: QueryChangeTrigger;
		}> = [];

		let capturedTable: ReturnType<typeof useDataTable<SampleRow>> | null =
			null;

		function ServerHarness() {
			capturedTable = useDataTable({
				data: SAMPLE_DATA,
				columns: SAMPLE_COLUMNS,
				mode: "server",
				rowCount: 100,
				onQueryChange: (query, meta) => {
					calls.push({ query, trigger: meta.trigger });
				},
			});
			return React.createElement(DataTableSortBuilder<SampleRow>, {
				table: capturedTable,
			});
		}

		renderToStaticMarkup(React.createElement(ServerHarness));
		expect(capturedTable).not.toBeNull();

		const table = capturedTable as unknown as ReturnType<
			typeof useDataTable<SampleRow>
		>;
		table.setSorting((prev) => addSortColumn(prev, "amount", true));
		table.setSorting((prev) => addSortColumn(prev, "name", false));
		table.setSorting((prev) => reorderSortingState(prev, "name", "amount"));

		expect(calls).toHaveLength(3);
		expect(calls[0]?.trigger).toBe("sorting");
		expect(calls[2]?.query.sorting).toEqual([
			{ id: "name", desc: false },
			{ id: "amount", desc: true },
		]);
	});

	it("throws when rendered outside <DataTableProvider> without an explicit table prop", () => {
		expect(() =>
			renderToStaticMarkup(React.createElement(DataTableSortBuilder)),
		).toThrow(
			"DataTableSortBuilder must be used within a <DataTableProvider> or <DataTable>, or given an explicit `table` prop.",
		);
	});
});
