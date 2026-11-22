// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
	DataTable,
	createDataTableColumnHelper,
	useDataTable,
} from "@craftdotui/craftui/components/data-table";
import { DataTableEditableCell, commitCellEdit } from "../index";

interface ProductRow {
	id: string;
	name: string;
	price: number;
	category: "Hardware" | "Software" | "Services";
	sku: string;
}

const SAMPLE_PRODUCTS: ProductRow[] = [
	{
		id: "p-1",
		name: "Mechanical Keyboard",
		price: 149,
		category: "Hardware",
		sku: "HW-001",
	},
	{
		id: "p-2",
		name: "Analytics Pro",
		price: 49,
		category: "Software",
		sku: "SW-002",
	},
];

/* -------------------------------------------------------------------------- */
/* 1. Pure commitCellEdit Helper                                              */
/* -------------------------------------------------------------------------- */

describe("commitCellEdit", () => {
	it("rejects when validation returns an error message without calling updateCell", async () => {
		let updateCalls = 0;
		let optimisticCalls = 0;

		const result = await commitCellEdit<ProductRow, string>({
			currentValue: "Mechanical Keyboard",
			nextValue: "   ",
			row: SAMPLE_PRODUCTS[0] as ProductRow,
			rowId: "p-1",
			columnId: "name",
			validate: (val) =>
				val.trim().length === 0 ? "Name is required" : null,
			onOptimisticUpdate: () => {
				optimisticCalls += 1;
			},
			updateCell: () => {
				updateCalls += 1;
			},
		});

		expect(result).toEqual({ ok: false, error: "Name is required" });
		expect(optimisticCalls).toBe(0);
		expect(updateCalls).toBe(0);
	});

	it("parses raw string values and catches parse errors cleanly", async () => {
		const parseNumber = (raw: string): number => {
			const trimmed = raw.trim();
			if (trimmed.length === 0) {
				throw new Error("Price cannot be empty");
			}
			const parsed = Number(trimmed);
			if (Number.isNaN(parsed)) {
				throw new Error("Price must be a valid number");
			}
			return parsed;
		};

		const invalidResult = await commitCellEdit<ProductRow, number>({
			currentValue: 149,
			nextValue: "not-a-number",
			row: SAMPLE_PRODUCTS[0] as ProductRow,
			rowId: "p-1",
			columnId: "price",
			parse: parseNumber,
		});

		expect(invalidResult).toEqual({
			ok: false,
			error: "Price must be a valid number",
		});

		let committed: {
			rowId: string;
			columnId: string;
			value: number;
		} | null = null;

		const validResult = await commitCellEdit<ProductRow, number>({
			currentValue: 149,
			nextValue: "199.5",
			row: SAMPLE_PRODUCTS[0] as ProductRow,
			rowId: "p-1",
			columnId: "price",
			parse: parseNumber,
			validate: (val) => (val <= 0 ? "Price must be positive" : null),
			updateCell: (rowId, columnId, value) => {
				committed = { rowId, columnId, value };
			},
		});

		expect(validResult).toEqual({ ok: true, value: 199.5 });
		expect(committed).toEqual({
			rowId: "p-1",
			columnId: "price",
			value: 199.5,
		});
	});

	it("supports synchronous meta.updateCell updates and skips unchanged values", async () => {
		const calls: Array<[string, string, string]> = [];

		const unchanged = await commitCellEdit<ProductRow, string>({
			currentValue: "Analytics Pro",
			nextValue: "Analytics Pro",
			row: SAMPLE_PRODUCTS[1] as ProductRow,
			rowId: "p-2",
			columnId: "name",
			updateCell: (rowId, columnId, value) => {
				calls.push([rowId, columnId, value]);
			},
		});

		expect(unchanged).toEqual({ ok: true, value: "Analytics Pro" });
		expect(calls).toHaveLength(0);

		const changed = await commitCellEdit<ProductRow, string>({
			currentValue: "Analytics Pro",
			nextValue: "Analytics Enterprise",
			row: SAMPLE_PRODUCTS[1] as ProductRow,
			rowId: "p-2",
			columnId: "name",
			updateCell: (rowId, columnId, value) => {
				calls.push([rowId, columnId, value]);
			},
		});

		expect(changed).toEqual({ ok: true, value: "Analytics Enterprise" });
		expect(calls).toEqual([["p-2", "name", "Analytics Enterprise"]]);
	});

	it("handles async server updates with optimistic notification on success", async () => {
		const events: string[] = [];

		const result = await commitCellEdit<ProductRow, string>({
			currentValue: "Mechanical Keyboard",
			nextValue: "Split Ergonomic Keyboard",
			row: SAMPLE_PRODUCTS[0] as ProductRow,
			rowId: "p-1",
			columnId: "name",
			onOptimisticUpdate: (val) => {
				events.push(`optimistic:${val}`);
			},
			updateCell: async (_rowId, _columnId, value) => {
				events.push("server:start");
				await Promise.resolve();
				events.push(`server:done:${value}`);
			},
		});

		expect(result).toEqual({ ok: true, value: "Split Ergonomic Keyboard" });
		expect(events).toEqual([
			"optimistic:Split Ergonomic Keyboard",
			"server:start",
			"server:done:Split Ergonomic Keyboard",
		]);
	});

	it("returns error result for rollback when async updateCell rejects", async () => {
		let displayedValue = "Mechanical Keyboard";

		const result = await commitCellEdit<ProductRow, string>({
			currentValue: displayedValue,
			nextValue: "Broken Update",
			row: SAMPLE_PRODUCTS[0] as ProductRow,
			rowId: "p-1",
			columnId: "name",
			onOptimisticUpdate: (nextVal) => {
				displayedValue = nextVal;
			},
			updateCell: async () => {
				await Promise.resolve();
				throw new Error("Server rejected change (409 Conflict)");
			},
		});

		expect(displayedValue).toBe("Broken Update");
		expect(result).toEqual({
			ok: false,
			error: "Server rejected change (409 Conflict)",
		});

		// Caller rolls back on `!result.ok`
		if (!result.ok) {
			displayedValue = "Mechanical Keyboard";
		}
		expect(displayedValue).toBe("Mechanical Keyboard");
	});
});

/* -------------------------------------------------------------------------- */
/* 2. DataTableEditableCell SSR & Integration                                 */
/* -------------------------------------------------------------------------- */

describe("DataTableEditableCell SSR & integration", () => {
	it("renders inside <DataTable /> with data-row-click-ignore, formatting, and read-only meta support", () => {
		const columnHelper = createDataTableColumnHelper<ProductRow>();

		const columns = columnHelper.columns([
			columnHelper.accessor("name", {
				header: "Product",
				meta: { label: "Product Name", editable: true },
				cell: (info) =>
					React.createElement(
						DataTableEditableCell<ProductRow, string>,
						{
							cell: info.cell,
							placeholder: "Enter product name",
						},
					),
			}),
			columnHelper.accessor("price", {
				header: "Price",
				meta: { label: "Price", align: "right" },
				cell: (info) =>
					React.createElement(
						DataTableEditableCell<ProductRow, number>,
						{
							cell: info.cell,
							format: (val) => `$${val.toFixed(2)}`,
							parse: (raw) => Number(raw),
						},
					),
			}),
			columnHelper.accessor("sku", {
				header: "SKU",
				meta: { label: "SKU", editable: false },
				cell: (info) =>
					React.createElement(
						DataTableEditableCell<ProductRow, string>,
						{
							cell: info.cell,
						},
					),
			}),
		]);

		const html = renderToStaticMarkup(
			React.createElement(DataTable<ProductRow>, {
				data: SAMPLE_PRODUCTS,
				columns,
				meta: {
					updateCell: () => {},
				},
			}),
		);

		// Editable cells carry `data-row-click-ignore="true"` (ADR-009)
		expect(html).toContain('data-slot="data-table-editable-cell"');
		expect(html).toContain('data-row-click-ignore="true"');
		// Uses craftui-editable primitives
		expect(html).toContain('data-slot="editable"');
		expect(html).toContain('data-slot="editable-preview"');
		expect(html).toContain('data-slot="editable-input"');
		// Formatted currency value is rendered in preview
		expect(html).toContain("$149.00");
		expect(html).toContain("$49.00");
		// Read-only column renders read-only preview (`data-readonly=""`)
		expect(html).toContain('data-readonly=""');
		expect(html).toContain("HW-001");
		expect(html).toContain("SW-002");
	});

	it("renders custom renderEditor preview with accessible button semantics and explicit table prop", () => {
		const columnHelper = createDataTableColumnHelper<ProductRow>();

		const columns = columnHelper.columns([
			columnHelper.accessor("category", {
				header: "Category",
				meta: { label: "Category" },
				cell: (info) =>
					React.createElement(
						DataTableEditableCell<
							ProductRow,
							ProductRow["category"]
						>,
						{
							cell: info.cell,
							activationMode: "dblclick",
							renderEditor: ({ value, commit, cancel }) =>
								React.createElement(
									"select",
									{
										"aria-label": "Select category",
										value,
										onChange: (
											e: React.ChangeEvent<HTMLSelectElement>,
										) =>
											void commit(
												e.target
													.value as ProductRow["category"],
											),
										onBlur: cancel,
									},
									React.createElement(
										"option",
										{ value: "Hardware" },
										"Hardware",
									),
									React.createElement(
										"option",
										{ value: "Software" },
										"Software",
									),
									React.createElement(
										"option",
										{ value: "Services" },
										"Services",
									),
								),
						},
					),
			}),
		]);

		function ExplicitTableHarness() {
			const table = useDataTable({
				data: SAMPLE_PRODUCTS,
				columns,
				meta: { updateCell: () => {} },
			});
			const firstCell = table.getRowModel().rows[0]?.getVisibleCells()[0];
			if (!firstCell) return null;

			return React.createElement(
				DataTableEditableCell<ProductRow, ProductRow["category"]>,
				{
					cell: firstCell as unknown as Parameters<
						typeof DataTableEditableCell<
							ProductRow,
							ProductRow["category"]
						>
					>[0]["cell"],
					table,
					renderEditor: ({ value }) =>
						React.createElement("span", null, value),
				},
			);
		}

		const html = renderToStaticMarkup(
			React.createElement(ExplicitTableHarness),
		);

		expect(html).toContain('data-slot="data-table-editable-cell"');
		expect(html).toContain('data-row-click-ignore="true"');
		expect(html).toContain('data-slot="data-table-editable-preview"');
		expect(html).toContain('aria-label="Edit Category"');
		expect(html).toContain("Hardware");
	});
});
