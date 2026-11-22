// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { afterEach, describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
	DataTable,
	TABLE_VIEW_STATE_SCHEMA_VERSION,
	createDataTableColumnHelper,
	createEmptyFilterGroup,
	serializeTableViewState,
	useDataTable,
	type TableViewState,
} from "@craftdotui/craftui/components/data-table";
import {
	DataTableViewManager,
	createEmptyTableViewState,
	createLocalStoragePersistenceAdapter,
	createSavedView,
	createUrlPersistenceAdapter,
	deleteSavedViewFromList,
	parseSavedViewJson,
	parseStoredViewsList,
	setDefaultSavedViewInList,
	updateSavedViewInList,
	type SavedTableView,
} from "../index";

interface SampleRow {
	id: string;
	company: string;
	stage: "Qualification" | "Proposal" | "Won";
	amount: number;
}

const SAMPLE_DATA: SampleRow[] = [
	{ id: "1", company: "Acme Corp", stage: "Won", amount: 48000 },
	{ id: "2", company: "Globex Inc", stage: "Proposal", amount: 72000 },
	{ id: "3", company: "Initech", stage: "Qualification", amount: 31000 },
];

const columnHelper = createDataTableColumnHelper<SampleRow>();

const SAMPLE_COLUMNS = columnHelper.columns([
	columnHelper.accessor("company", {
		header: "Company",
		meta: { label: "Company" },
	}),
	columnHelper.accessor("stage", {
		header: "Stage",
		meta: { label: "Stage", filterVariant: "select" },
	}),
	columnHelper.accessor("amount", {
		header: "Amount",
		meta: { label: "Amount", align: "right" },
	}),
]);

function makeViewState(overrides?: Partial<TableViewState>): TableViewState {
	return {
		schemaVersion: TABLE_VIEW_STATE_SCHEMA_VERSION,
		columnVisibility: { amount: true },
		columnOrder: ["company", "stage", "amount"],
		columnPinning: { start: ["company"], end: [] },
		columnSizing: { company: 220 },
		sorting: [{ id: "amount", desc: true }],
		filters: {
			id: "root",
			joinOperator: "and",
			rules: [
				{
					id: "r1",
					columnId: "stage",
					operator: "in",
					value: ["Won"],
					variant: "select",
				},
			],
		},
		globalFilter: "acme",
		grouping: ["stage"],
		density: "compact",
		pageSize: 25,
		...overrides,
	};
}

/* -------------------------------------------------------------------------- */
/* Mock Window / LocalStorage Helper                                          */
/* -------------------------------------------------------------------------- */

function createMemoryStorage(): Storage {
	const store = new Map<string, string>();
	return {
		get length() {
			return store.size;
		},
		clear() {
			store.clear();
		},
		getItem(key: string) {
			return store.has(key) ? (store.get(key) ?? null) : null;
		},
		key(index: number) {
			return Array.from(store.keys())[index] ?? null;
		},
		removeItem(key: string) {
			store.delete(key);
		},
		setItem(key: string, value: string) {
			store.set(key, String(value));
		},
	};
}

const originalWindow = globalThis.window;

afterEach(() => {
	if (originalWindow === undefined) {
		Reflect.deleteProperty(globalThis, "window");
	} else {
		globalThis.window = originalWindow;
	}
});

/* -------------------------------------------------------------------------- */
/* 1. LocalStorage Persistence Adapter                                        */
/* -------------------------------------------------------------------------- */

describe("createLocalStoragePersistenceAdapter", () => {
	it("is SSR-safe when window is undefined", () => {
		Reflect.deleteProperty(globalThis, "window");
		const adapter = createLocalStoragePersistenceAdapter("table:ssr-test");

		expect(adapter.read()).toBeNull();
		expect(() => adapter.write(makeViewState())).not.toThrow();
		const unsubscribe = adapter.subscribe?.(() => {});
		expect(() => unsubscribe?.()).not.toThrow();
	});

	it("writes and reads a TableViewState round-trip via localStorage", () => {
		const storage = createMemoryStorage();
		Object.defineProperty(globalThis, "window", {
			value: { localStorage: storage },
			configurable: true,
			writable: true,
		});

		const adapter = createLocalStoragePersistenceAdapter("table:deals");
		const snapshot = makeViewState();

		expect(adapter.read()).toBeNull();
		adapter.write(snapshot);

		const restored = adapter.read();
		expect(restored).toEqual(snapshot);
	});

	it("returns null gracefully when stored JSON is malformed or unsupported", () => {
		const storage = createMemoryStorage();
		Object.defineProperty(globalThis, "window", {
			value: { localStorage: storage },
			configurable: true,
			writable: true,
		});

		storage.setItem("table:broken", "{not-valid-json");
		const brokenAdapter =
			createLocalStoragePersistenceAdapter("table:broken");
		expect(brokenAdapter.read()).toBeNull();

		storage.setItem(
			"table:future",
			JSON.stringify({ schemaVersion: 99, density: "compact" }),
		);
		const futureAdapter =
			createLocalStoragePersistenceAdapter("table:future");
		expect(futureAdapter.read()).toBeNull();
	});
});

/* -------------------------------------------------------------------------- */
/* 2. URL Persistence Adapter                                                 */
/* -------------------------------------------------------------------------- */

describe("createUrlPersistenceAdapter", () => {
	it("round-trips query state through URLSearchParams while preserving unrelated params", () => {
		let currentQuery = "tab=pipeline&workspace=acme";
		const adapter = createUrlPersistenceAdapter(
			() => new URLSearchParams(currentQuery),
			(nextQuery) => {
				currentQuery = nextQuery;
			},
		);

		// Before any table params exist, read returns null
		expect(adapter.read()).toBeNull();

		const snapshot = makeViewState();
		adapter.write(snapshot);

		// Preserves unrelated query params
		const writtenParams = new URLSearchParams(currentQuery);
		expect(writtenParams.get("tab")).toBe("pipeline");
		expect(writtenParams.get("workspace")).toBe("acme");

		const restored = adapter.read();
		expect(restored).not.toBeNull();
		expect(restored?.pageSize).toBe(25);
		expect(restored?.sorting).toEqual([{ id: "amount", desc: true }]);
		expect(restored?.globalFilter).toBe("acme");
		expect(restored?.filters).toEqual(snapshot.filters);

		// Clearing sorting/filters/search removes stale keys from URL
		adapter.write(
			createEmptyTableViewState({
				pageSize: 10,
				sorting: [],
				globalFilter: "",
				filters: createEmptyFilterGroup(),
			}),
		);
		const clearedParams = new URLSearchParams(currentQuery);
		expect(clearedParams.get("tab")).toBe("pipeline");
		expect(clearedParams.get("sort")).toBeNull();
		expect(clearedParams.get("q")).toBeNull();
		expect(clearedParams.get("filters")).toBeNull();
		expect(clearedParams.get("pageSize")).toBe("10");
	});
});

/* -------------------------------------------------------------------------- */
/* 3. View CRUD & JSON Import/Export Helpers                                  */
/* -------------------------------------------------------------------------- */

describe("Saved views CRUD & JSON helpers", () => {
	it("creates, updates, sets default, and deletes saved views immutably", () => {
		const view1 = createSavedView(
			"High Value",
			makeViewState({ density: "compact" }),
			{ id: "v1" },
		);
		const view2 = createSavedView(
			"All Deals",
			createEmptyTableViewState(),
			{ id: "v2" },
		);
		const list: SavedTableView[] = [view1, view2];

		// Set default
		const withDefault = setDefaultSavedViewInList(list, "v1");
		expect(withDefault[0]?.isDefault).toBe(true);
		expect(withDefault[1]?.isDefault).toBe(false);

		// Switch default
		const switchedDefault = setDefaultSavedViewInList(withDefault, "v2");
		expect(switchedDefault[0]?.isDefault).toBe(false);
		expect(switchedDefault[1]?.isDefault).toBe(true);

		// Clear default
		const clearedDefault = setDefaultSavedViewInList(switchedDefault, null);
		expect(clearedDefault.every((v) => !v.isDefault)).toBe(true);

		// Update view state & name
		const updated = updateSavedViewInList(
			withDefault,
			"v1",
			makeViewState({ density: "comfortable", pageSize: 50 }),
			"Enterprise Deals",
		);
		expect(updated[0]?.name).toBe("Enterprise Deals");
		expect(updated[0]?.state.density).toBe("comfortable");
		expect(updated[0]?.state.pageSize).toBe(50);
		// Original unchanged
		expect(withDefault[0]?.name).toBe("High Value");

		// Delete view
		const afterDelete = deleteSavedViewFromList(updated, "v1");
		expect(afterDelete).toHaveLength(1);
		expect(afterDelete[0]?.id).toBe("v2");
	});

	it("validates JSON import/export payloads and rejects malformed input", () => {
		const state = makeViewState();
		const exported = serializeTableViewState(state);

		const valid = parseSavedViewJson(exported);
		expect(valid.error).toBeNull();
		expect(valid.state).toEqual(state);

		expect(parseSavedViewJson("").error).toBeTruthy();
		expect(parseSavedViewJson("{bad json").error).toBe(
			"Invalid JSON syntax.",
		);
		expect(parseSavedViewJson("[]").error).toBe(
			"View JSON must be an object.",
		);
		expect(
			parseSavedViewJson(JSON.stringify({ schemaVersion: 2 })).error,
		).toBe("Unsupported or invalid table view schema.");
		expect(
			parseSavedViewJson(JSON.stringify({ unknownKey: true })).error,
		).toBe("JSON does not contain any recognized view state fields.");
	});

	it("parses stored view lists while skipping corrupted entries", () => {
		const validView = createSavedView("Valid", makeViewState(), {
			id: "ok",
		});
		const raw = JSON.stringify([
			validView,
			{ id: 123, name: "Bad ID" },
			{ id: "no-state", name: "Missing state" },
			null,
		]);

		const parsed = parseStoredViewsList(raw);
		expect(parsed).toHaveLength(1);
		expect(parsed[0]?.id).toBe("ok");
		expect(parsed[0]?.name).toBe("Valid");
		expect(parseStoredViewsList("not-json")).toEqual([]);
	});
});

/* -------------------------------------------------------------------------- */
/* 4. DataTableViewManager SSR & Integration                                  */
/* -------------------------------------------------------------------------- */

describe("DataTableViewManager SSR & integration", () => {
	it("renders inside <DataTable slots={{ toolbarEnd: <DataTableViewManager /> }} />", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleRow>, {
				data: SAMPLE_DATA,
				columns: SAMPLE_COLUMNS,
				slots: {
					toolbarEnd: React.createElement(DataTableViewManager),
				},
			}),
		);

		expect(html).toContain('data-slot="data-table-view-manager-trigger"');
		expect(html).toContain("View");
		expect(html).not.toContain(
			'data-slot="data-table-view-manager-active-view"',
		);
	});

	it("renders active view badge when a saved view is active", () => {
		const initialViews: SavedTableView[] = [
			createSavedView("Won Deals", makeViewState(), {
				id: "won",
				isDefault: true,
			}),
		];

		const html = renderToStaticMarkup(
			React.createElement(DataTable<SampleRow>, {
				data: SAMPLE_DATA,
				columns: SAMPLE_COLUMNS,
				slots: {
					toolbarEnd: React.createElement(DataTableViewManager, {
						initialViews,
						triggerLabel: "Views",
					}),
				},
			}),
		);

		expect(html).toContain('data-slot="data-table-view-manager-trigger"');
		expect(html).toContain("Views");
		expect(html).toContain(
			'data-slot="data-table-view-manager-active-view"',
		);
		expect(html).toContain("Won Deals");
	});

	it("supports an explicit table prop outside <DataTableProvider>", () => {
		function ExplicitHarness() {
			const table = useDataTable({
				data: SAMPLE_DATA,
				columns: SAMPLE_COLUMNS,
			});
			return React.createElement(DataTableViewManager<SampleRow>, {
				table,
				triggerLabel: "Layout",
			});
		}

		const html = renderToStaticMarkup(React.createElement(ExplicitHarness));
		expect(html).toContain('data-slot="data-table-view-manager-trigger"');
		expect(html).toContain("Layout");
	});

	it("throws when rendered outside <DataTableProvider> without an explicit table prop", () => {
		expect(() =>
			renderToStaticMarkup(React.createElement(DataTableViewManager)),
		).toThrow(
			"DataTableViewManager must be used within a <DataTableProvider> or <DataTable>, or given an explicit `table` prop.",
		);
	});
});
