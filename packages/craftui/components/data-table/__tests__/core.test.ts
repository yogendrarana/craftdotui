// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
	rowPaginationFeature,
	rowSortingFeature,
	tableFeatures,
} from "@tanstack/react-table";
import {
	createDataTableColumnHelper,
	createDataTableHook,
	dataTableFeatures,
} from "../features";
import {
	TABLE_VIEW_STATE_SCHEMA_VERSION,
	buildViewStatePatch,
	createEmptyFilterGroup,
	deserializeTableViewState,
	extractViewState,
	isFilterGroup,
	serializeTableViewState,
} from "../persistence";
import type {
	DataTableInstance,
	DataTableQueryState,
	DataTableState,
	FilterGroup,
	QueryChangeTrigger,
	TableViewState,
	UseDataTableOptions,
} from "../types";
import { useDataTable } from "../use-data-table";
import {
	getColumnPinningStyles,
	getColumnSizingVars,
	isInteractiveElement,
	normalizeFeatureConfig,
	shallowEqual,
} from "../utils";

interface SampleRow {
	id: string;
	name: string;
	status: "active" | "paused";
	amount: number;
}

const SAMPLE_DATA: SampleRow[] = [
	{ id: "1", name: "Charlie", status: "active", amount: 300 },
	{ id: "2", name: "Alice", status: "paused", amount: 100 },
	{ id: "3", name: "Bob", status: "active", amount: 200 },
];

const columnHelper = createDataTableColumnHelper<SampleRow>();

const SAMPLE_COLUMNS = columnHelper.columns([
	columnHelper.accessor("name", {
		header: "Name",
		size: 180,
		meta: { label: "Name", filterVariant: "text" },
	}),
	columnHelper.accessor("status", {
		header: "Status",
		size: 120,
		meta: { label: "Status", filterVariant: "select" },
	}),
	columnHelper.accessor("amount", {
		header: "Amount",
		size: 140,
		meta: { label: "Amount", align: "right", filterVariant: "number" },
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
/* 1. normalizeFeatureConfig & shallowEqual                                   */
/* -------------------------------------------------------------------------- */

describe("normalizeFeatureConfig", () => {
	const defaults = {
		pageSize: 10,
		pageSizeOptions: [10, 20, 50],
		showPageNumbers: true,
	};

	it("uses defaultEnabled and defaults when prop is undefined", () => {
		expect(normalizeFeatureConfig(undefined, true, defaults)).toEqual({
			enabled: true,
			...defaults,
		});
		expect(normalizeFeatureConfig(undefined, false, defaults)).toEqual({
			enabled: false,
			...defaults,
		});
	});

	it("respects explicit boolean true / false", () => {
		expect(normalizeFeatureConfig(false, true, defaults)).toEqual({
			enabled: false,
			...defaults,
		});
		expect(normalizeFeatureConfig(true, false, defaults)).toEqual({
			enabled: true,
			...defaults,
		});
	});

	it("enables and merges config object while ignoring undefined keys", () => {
		const partialConfig: {
			pageSize?: number;
			showPageNumbers?: boolean;
		} = { pageSize: 25, showPageNumbers: undefined };
		expect(normalizeFeatureConfig(partialConfig, false, defaults)).toEqual({
			enabled: true,
			pageSize: 25,
			pageSizeOptions: [10, 20, 50],
			showPageNumbers: true,
		});
	});
});

describe("shallowEqual", () => {
	it("compares primitives, arrays, and plain objects shallowly", () => {
		expect(shallowEqual(1, 1)).toBe(true);
		expect(shallowEqual(1, 2)).toBe(false);
		expect(shallowEqual([1, 2], [1, 2])).toBe(true);
		expect(shallowEqual([1, 2], [1, 3])).toBe(false);
		expect(shallowEqual({ a: 1, b: "x" }, { a: 1, b: "x" })).toBe(true);
		expect(shallowEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
		expect(shallowEqual(null, {})).toBe(false);
	});
});

/* -------------------------------------------------------------------------- */
/* 2. TableViewState serialization, deserialization & view patches            */
/* -------------------------------------------------------------------------- */

describe("serializeTableViewState & deserializeTableViewState", () => {
	const validViewState: TableViewState = {
		schemaVersion: TABLE_VIEW_STATE_SCHEMA_VERSION,
		columnVisibility: { status: false },
		columnOrder: ["name", "amount", "status"],
		columnPinning: { start: ["name"], end: ["amount"] },
		columnSizing: { name: 220, amount: 150 },
		sorting: [{ id: "amount", desc: true }],
		filters: {
			id: "root",
			joinOperator: "and",
			rules: [
				{
					id: "r1",
					columnId: "status",
					operator: "in",
					value: ["active"],
					variant: "select",
				},
				{
					id: "nested",
					joinOperator: "or",
					rules: [
						{
							id: "r2",
							columnId: "name",
							operator: "contains",
							value: "ali",
							variant: "text",
						},
					],
				},
			],
		},
		globalFilter: "alice",
		grouping: ["status"],
		density: "compact",
		pageSize: 25,
	};

	it("performs a lossless round-trip on valid TableViewState", () => {
		const raw = serializeTableViewState(validViewState);
		const parsed = deserializeTableViewState(raw);
		expect(parsed).toEqual(validViewState);
	});

	it("ignores unknown keys for forward compatibility", () => {
		const raw = JSON.stringify({
			...validViewState,
			futureFeatureFlag: true,
			unknownNested: { foo: "bar" },
		});
		const parsed = deserializeTableViewState(raw);
		expect(parsed).toEqual(validViewState);
		expect("futureFeatureFlag" in (parsed as Record<string, unknown>)).toBe(
			false,
		);
	});

	it("returns null on invalid JSON, non-object payloads, or wrong schemaVersion", () => {
		expect(deserializeTableViewState("{invalid json")).toBeNull();
		expect(deserializeTableViewState("null")).toBeNull();
		expect(deserializeTableViewState("[1, 2, 3]")).toBeNull();
		expect(deserializeTableViewState('"hello"')).toBeNull();
		expect(
			deserializeTableViewState(
				JSON.stringify({ ...validViewState, schemaVersion: 2 }),
			),
		).toBeNull();
		expect(
			deserializeTableViewState(
				JSON.stringify({ ...validViewState, schemaVersion: "1" }),
			),
		).toBeNull();
	});

	it("sanitizes invalid field types and maps legacy left/right pinning to start/end", () => {
		const raw = JSON.stringify({
			schemaVersion: 1,
			columnPinning: { left: ["name"], right: ["amount"] },
			columnSizing: { name: 200, invalid: -10, nan: "bad" },
			density: "ultra-wide",
			pageSize: 0,
			sorting: [
				{ id: "name", desc: false },
				{ id: 123, desc: true },
			],
		});
		const parsed = deserializeTableViewState(raw);
		expect(parsed).toEqual({
			schemaVersion: 1,
			columnPinning: { start: ["name"], end: ["amount"] },
			columnSizing: { name: 200 },
			sorting: [{ id: "name", desc: false }],
		});
	});

	it("extracts view state and builds patches resetting pageIndex to 0 on query changes", () => {
		const baseState = {
			columnVisibility: { status: false },
			columnOrder: ["name", "status"],
			columnPinning: { start: ["name"], end: [] },
			columnSizing: { name: 200 },
			sorting: [{ id: "name", desc: false }],
			filters: createEmptyFilterGroup(),
			globalFilter: "test",
			grouping: [],
			density: "comfortable" as const,
			pagination: { pageIndex: 3, pageSize: 20 },
		} as unknown as DataTableState;

		const extracted = extractViewState(baseState);
		expect(extracted.schemaVersion).toBe(1);
		expect(extracted.pageSize).toBe(20);
		expect(extracted.density).toBe("comfortable");

		const pageSizePatch = buildViewStatePatch(
			{ pageSize: 50 },
			{ pageIndex: 3, pageSize: 20 },
		);
		expect(pageSizePatch.pagination).toEqual({
			pageIndex: 0,
			pageSize: 50,
		});

		const sortPatch = buildViewStatePatch(
			{ sorting: [{ id: "amount", desc: true }] },
			{ pageIndex: 4, pageSize: 20 },
		);
		expect(sortPatch.pagination).toEqual({ pageIndex: 0, pageSize: 20 });

		const densityOnlyPatch = buildViewStatePatch(
			{ density: "compact" },
			{ pageIndex: 4, pageSize: 20 },
		);
		expect(densityOnlyPatch.pagination).toBeUndefined();
		expect(densityOnlyPatch.density).toBe("compact");
	});

	it("identifies FilterGroup vs FilterRule with isFilterGroup", () => {
		const group = createEmptyFilterGroup();
		expect(isFilterGroup(group)).toBe(true);
		expect(
			isFilterGroup({
				id: "r1",
				columnId: "name",
				operator: "contains",
				value: "a",
				variant: "text",
			}),
		).toBe(false);
	});
});

/* -------------------------------------------------------------------------- */
/* 3. isInteractiveElement click guard                                        */
/* -------------------------------------------------------------------------- */

describe("isInteractiveElement", () => {
	const originalElement = globalThis.Element;

	class MockElement {
		tagName: string;
		attrs: Record<string, string>;
		parent: MockElement | null;

		constructor(
			tagName: string,
			attrs: Record<string, string> = {},
			parent: MockElement | null = null,
		) {
			this.tagName = tagName.toLowerCase();
			this.attrs = attrs;
			this.parent = parent;
		}

		matchesSingle(selector: string): boolean {
			const trimmed = selector.trim();
			if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
				const inner = trimmed.slice(1, -1);
				const eqIdx = inner.indexOf("=");
				if (eqIdx === -1) {
					return inner in this.attrs;
				}
				const attrName = inner.slice(0, eqIdx);
				const attrVal = inner.slice(eqIdx + 1).replace(/^"|"$/g, "");
				return this.attrs[attrName] === attrVal;
			}
			return this.tagName === trimmed.toLowerCase();
		}

		closest(selectorList: string): MockElement | null {
			const selectors = selectorList.split(",");
			let current: MockElement | null = this;
			while (current) {
				if (selectors.some((sel) => current?.matchesSingle(sel))) {
					return current;
				}
				current = current.parent;
			}
			return null;
		}
	}

	beforeEach(() => {
		(globalThis as unknown as { Element: unknown }).Element = MockElement;
	});

	afterEach(() => {
		(globalThis as unknown as { Element: unknown }).Element =
			originalElement;
	});

	it("returns true for buttons, links, inputs, checkboxes, and [data-row-click-ignore]", () => {
		const button = new MockElement("button");
		const buttonIcon = new MockElement("svg", {}, button);
		const link = new MockElement("a", { href: "#" });
		const input = new MockElement("input");
		const checkbox = new MockElement("span", { role: "checkbox" });
		const ignoredContainer = new MockElement("div", {
			"data-row-click-ignore": "",
		});
		const ignoredChild = new MockElement("span", {}, ignoredContainer);

		expect(isInteractiveElement(button as unknown as EventTarget)).toBe(
			true,
		);
		expect(isInteractiveElement(buttonIcon as unknown as EventTarget)).toBe(
			true,
		);
		expect(isInteractiveElement(link as unknown as EventTarget)).toBe(true);
		expect(isInteractiveElement(input as unknown as EventTarget)).toBe(
			true,
		);
		expect(isInteractiveElement(checkbox as unknown as EventTarget)).toBe(
			true,
		);
		expect(
			isInteractiveElement(ignoredChild as unknown as EventTarget),
		).toBe(true);
	});

	it("returns false for regular text cells and non-Element targets", () => {
		const tr = new MockElement("tr");
		const td = new MockElement("td", {}, tr);
		const span = new MockElement("span", {}, td);

		expect(isInteractiveElement(td as unknown as EventTarget)).toBe(false);
		expect(isInteractiveElement(span as unknown as EventTarget)).toBe(
			false,
		);
		expect(isInteractiveElement(null)).toBe(false);
		expect(isInteractiveElement({} as EventTarget)).toBe(false);
	});
});

/* -------------------------------------------------------------------------- */
/* 4 & 5. TanStack v9.3.1 features, sizing vars & pinning styles              */
/* -------------------------------------------------------------------------- */

describe("dataTableFeatures, column helpers, sizing vars & pinning styles", () => {
	it("integrates with TanStack Table v9.3.1 useTable for sorting, pagination, sizing & pinning", () => {
		expect(dataTableFeatures).toBeDefined();
		expect(dataTableFeatures.rowSortingFeature).toBeDefined();
		expect(dataTableFeatures.rowPaginationFeature).toBeDefined();
		expect(dataTableFeatures.columnPinningFeature).toBeDefined();
		expect(dataTableFeatures.columnResizingFeature).toBeDefined();

		const table = renderUseDataTable({
			data: SAMPLE_DATA,
			columns: SAMPLE_COLUMNS,
			initialState: {
				sorting: [{ id: "amount", desc: false }],
				pagination: { pageIndex: 0, pageSize: 2 },
				columnPinning: { start: ["name"], end: ["amount"] },
				columnSizing: { name: 210 },
			},
		});

		// Sorting + pagination row models
		const rows = table.getRowModel().rows;
		expect(rows).toHaveLength(2);
		expect(rows[0]?.original.name).toBe("Alice");
		expect(rows[1]?.original.name).toBe("Bob");

		// Column sizing CSS vars (--header-<id>-size & --col-<id>-size)
		const sizingVars = getColumnSizingVars(table) as Record<string, string>;
		expect(sizingVars["--header-name-size"]).toBe("210px");
		expect(sizingVars["--col-name-size"]).toBe("210px");
		expect(sizingVars["--header-status-size"]).toBe("120px");
		expect(sizingVars["--col-status-size"]).toBe("120px");
		expect(sizingVars["--header-amount-size"]).toBe("140px");
		expect(sizingVars["--col-amount-size"]).toBe("140px");

		// Column pinning styles (logical start / end / unpinned)
		const nameCol = table.getColumn("name");
		const statusCol = table.getColumn("status");
		const amountCol = table.getColumn("amount");
		expect(nameCol).toBeDefined();
		expect(statusCol).toBeDefined();
		expect(amountCol).toBeDefined();

		if (nameCol && statusCol && amountCol) {
			expect(getColumnPinningStyles(nameCol)).toEqual({
				position: "sticky",
				insetInlineStart: "0px",
				insetInlineEnd: undefined,
				zIndex: 1,
			});
			expect(getColumnPinningStyles(statusCol)).toEqual({});
			expect(getColumnPinningStyles(amountCol)).toEqual({
				position: "sticky",
				insetInlineStart: undefined,
				insetInlineEnd: "0px",
				zIndex: 1,
			});
		}
	});

	it("exports createDataTableHook wrapping TanStack v9 createTableHook for custom feature subsets", () => {
		const slimFeatures = tableFeatures({
			rowSortingFeature,
			rowPaginationFeature,
		});
		const hookBundle = createDataTableHook({
			features: slimFeatures,
		});

		expect(hookBundle.appFeatures).toBe(slimFeatures);
		expect(typeof hookBundle.createAppColumnHelper).toBe("function");
		expect(typeof hookBundle.useAppTable).toBe("function");
		expect(typeof hookBundle.useTableContext).toBe("function");
		expect(typeof hookBundle.useCellContext).toBe("function");
		expect(typeof hookBundle.useHeaderContext).toBe("function");
	});
});

/* -------------------------------------------------------------------------- */
/* 6. Server query state normalization, pageIndex reset, debounce & coalescing*/
/* -------------------------------------------------------------------------- */

describe("useDataTable server query normalization, pageIndex reset & debouncing", () => {
	it("configures manual flags in server mode and returns normalized nested DataTableQueryState", () => {
		const table = renderUseDataTable({
			data: SAMPLE_DATA,
			columns: SAMPLE_COLUMNS,
			mode: "server",
			rowCount: 100,
			initialState: {
				pagination: { pageIndex: 2, pageSize: 20 },
				sorting: [{ id: "name", desc: true }],
				globalFilter: "ali",
			},
		});

		expect(table.options.manualSorting).toBe(true);
		expect(table.options.manualFiltering).toBe(true);
		expect(table.options.manualPagination).toBe(true);
		expect(table.getRowCount()).toBe(100);
		expect(table.getPageCount()).toBe(5);

		const query = table.getQueryState();
		expect(query).toEqual({
			pagination: { pageIndex: 2, pageSize: 20 },
			sorting: [{ id: "name", desc: true }],
			filters: { id: "root", joinOperator: "and", rules: [] },
			globalFilter: "ali",
		});
	});

	it("resets pagination.pageIndex to 0 in a single coalesced onQueryChange on sorting, pageSize, and discrete filters", () => {
		const calls: Array<{
			query: DataTableQueryState;
			trigger: QueryChangeTrigger;
		}> = [];

		const table = renderUseDataTable({
			data: SAMPLE_DATA,
			columns: SAMPLE_COLUMNS,
			mode: "server",
			rowCount: 100,
			initialState: {
				pagination: { pageIndex: 3, pageSize: 10 },
			},
			onQueryChange: (query, meta) => {
				calls.push({ query, trigger: meta.trigger });
			},
		});

		// 1. Sorting change resets pageIndex -> 0 in a single coalesced call
		table.setSorting([{ id: "amount", desc: true }]);
		expect(calls).toHaveLength(1);
		expect(calls[0]?.trigger).toBe("sorting");
		expect(calls[0]?.query.pagination).toEqual({
			pageIndex: 0,
			pageSize: 10,
		});
		expect(calls[0]?.query.sorting).toEqual([{ id: "amount", desc: true }]);

		// 2. Navigate to page 2, then change pageSize -> resets pageIndex to 0 in single call
		table.setPagination({ pageIndex: 2, pageSize: 10 });
		expect(calls).toHaveLength(2);
		expect(calls[1]?.query.pagination).toEqual({
			pageIndex: 2,
			pageSize: 10,
		});

		table.setPagination({ pageIndex: 2, pageSize: 25 });
		expect(calls).toHaveLength(3);
		expect(calls[2]?.trigger).toBe("pagination");
		expect(calls[2]?.query.pagination).toEqual({
			pageIndex: 0,
			pageSize: 25,
		});

		// 3. Navigate to page 4, then apply a discrete select filter -> fires immediately & resets pageIndex to 0
		table.setPagination({ pageIndex: 4, pageSize: 25 });
		expect(calls).toHaveLength(4);

		const selectFilter: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [
				{
					id: "r1",
					columnId: "status",
					operator: "in",
					value: ["active"],
					variant: "select",
				},
			],
		};
		table.setFilters(selectFilter);
		expect(calls).toHaveLength(5);
		expect(calls[4]?.trigger).toBe("filters");
		expect(calls[4]?.query.pagination).toEqual({
			pageIndex: 0,
			pageSize: 25,
		});
		expect(calls[4]?.query.filters).toEqual(selectFilter);
	});

	it("debounces globalFilter and text filter edits and coalesces rapid keystrokes", async () => {
		const calls: Array<{
			query: DataTableQueryState;
			trigger: QueryChangeTrigger;
		}> = [];

		const table = renderUseDataTable({
			data: SAMPLE_DATA,
			columns: SAMPLE_COLUMNS,
			mode: "server",
			rowCount: 100,
			enableGlobalSearch: { debounceMs: 30 },
			enableFiltering: { debounceMs: 30 },
			initialState: {
				pagination: { pageIndex: 2, pageSize: 10 },
			},
			onQueryChange: (query, meta) => {
				calls.push({ query, trigger: meta.trigger });
			},
		});

		// Rapid globalFilter keystrokes should coalesce into one debounced emission with pageIndex: 0
		table.setGlobalFilter("a");
		table.setGlobalFilter("al");
		table.setGlobalFilter("ali");
		expect(calls).toHaveLength(0);

		await new Promise((resolve) => setTimeout(resolve, 60));

		expect(calls).toHaveLength(1);
		expect(calls[0]?.trigger).toBe("globalFilter");
		expect(calls[0]?.query.globalFilter).toBe("ali");
		expect(calls[0]?.query.pagination).toEqual({
			pageIndex: 0,
			pageSize: 10,
		});

		// Seed a text filter rule (structural add fires immediately)
		table.setFilters({
			id: "root",
			joinOperator: "and",
			rules: [
				{
					id: "r-text",
					columnId: "name",
					operator: "contains",
					value: "",
					variant: "text",
				},
			],
		});
		expect(calls).toHaveLength(2);

		// Pure text-value edits should debounce and coalesce
		table.setFilters({
			id: "root",
			joinOperator: "and",
			rules: [
				{
					id: "r-text",
					columnId: "name",
					operator: "contains",
					value: "b",
					variant: "text",
				},
			],
		});
		table.setFilters({
			id: "root",
			joinOperator: "and",
			rules: [
				{
					id: "r-text",
					columnId: "name",
					operator: "contains",
					value: "bo",
					variant: "text",
				},
			],
		});
		expect(calls).toHaveLength(2);

		await new Promise((resolve) => setTimeout(resolve, 60));

		expect(calls).toHaveLength(3);
		expect(calls[2]?.trigger).toBe("filters");
		expect(calls[2]?.query.filters.rules[0]).toMatchObject({
			id: "r-text",
			value: "bo",
		});
	});
});
