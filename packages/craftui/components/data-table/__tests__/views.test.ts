// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DataTable } from "../data-table";
import { DataTableViewsControl } from "../data-table-views-control";
import { createDataTableColumnHelper } from "../features";
import {
	createLocalStoragePersistenceAdapter,
	createSavedView,
	parseSavedViewsList,
} from "../persistence";

interface SampleRow {
	id: string;
	name: string;
}

const DATA: SampleRow[] = [{ id: "1", name: "Alpha" }];
const columnHelper = createDataTableColumnHelper<SampleRow>();
const COLUMNS = columnHelper.columns([
	columnHelper.accessor("id", { header: "ID" }),
	columnHelper.accessor("name", { header: "Name" }),
]);

describe("DataTableViewsControl & localStorage persistence", () => {
	it("createLocalStoragePersistenceAdapter is SSR-safe when window is undefined", () => {
		const adapter = createLocalStoragePersistenceAdapter("test-key");
		expect(adapter.read()).toBeNull();
		expect(() => adapter.subscribe?.(() => {})()).not.toThrow();
	});

	it("createSavedView and parseSavedViewsList round-trip cleanly", () => {
		const view = createSavedView(
			"Compact Ops",
			{
				schemaVersion: 1,
				columnVisibility: { id: false },
				columnOrder: ["name", "id"],
				columnPinning: { start: ["name"], end: [] },
				columnSizing: {},
				sorting: [{ id: "name", desc: false }],
				filters: { id: "root", joinOperator: "and", rules: [] },
				globalFilter: "",
				grouping: [],
				density: "compact",
				pageSize: 10,
			},
			{ isDefault: true },
		);

		const parsed = parseSavedViewsList(JSON.stringify([view]));
		expect(parsed).toHaveLength(1);
		expect(parsed[0]?.id).toBe("compact-ops");
		expect(parsed[0]?.name).toBe("Compact Ops");
		expect(parsed[0]?.isDefault).toBe(true);
		expect(parsed[0]?.state.density).toBe("compact");
		expect(parsed[0]?.state.columnVisibility).toEqual({ id: false });
		expect(parseSavedViewsList("not json")).toEqual([]);
	});

	it("hides DataTableViewsControl by default and renders it when enableViews is true", () => {
		const defaultHtml = renderToStaticMarkup(
			React.createElement(DataTable<SampleRow>, {
				data: DATA,
				columns: COLUMNS,
			}),
		);
		expect(defaultHtml).not.toContain(
			'data-slot="data-table-views-control-trigger"',
		);

		const enabledHtml = renderToStaticMarkup(
			React.createElement(DataTable<SampleRow>, {
				data: DATA,
				columns: COLUMNS,
				enableViews: { storageKey: "test-views" },
			}),
		);
		expect(enabledHtml).toContain(
			'data-slot="data-table-views-control-trigger"',
		);
	});

	it("throws when DataTableViewsControl is rendered outside DataTableProvider without table prop", () => {
		expect(() =>
			renderToStaticMarkup(React.createElement(DataTableViewsControl)),
		).toThrow();
	});
});
