// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, test } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createDataTableColumnHelper } from "../features";
import {
	buildColumnAccessorMap,
	countActiveFilterRules,
	DEFAULT_OPERATORS_BY_VARIANT,
	defaultFuzzyMatcher,
	deserializeQueryState,
	evaluateFilterGroup,
	evaluateFilterRule,
	getOperatorsForColumn,
	hasActiveFilters,
	resolveRowValue,
	serializeQueryState,
} from "../filters";
import { DataTable } from "../data-table";
import type { DataTableQueryState, FilterGroup, FilterRule } from "../types";

/* -------------------------------------------------------------------------- */
/* Sample Data                                                                */
/* -------------------------------------------------------------------------- */

interface TaskRow {
	id: string;
	title: string;
	status: "todo" | "in-progress" | "done" | "canceled";
	priority: "low" | "medium" | "high";
	hours: number;
	billable: boolean;
	createdAt: string;
	tags: string[];
	owner: { name: string };
}

const TASKS: TaskRow[] = [
	{
		id: "TASK-1",
		title: "Implement unified filter engine",
		status: "done",
		priority: "high",
		hours: 12,
		billable: true,
		createdAt: "2026-11-10T10:00:00.000Z",
		tags: ["core", "v9"],
		owner: { name: "Ada Lovelace" },
	},
	{
		id: "TASK-2",
		title: "Build faceted filter pills",
		status: "in-progress",
		priority: "medium",
		hours: 6,
		billable: true,
		createdAt: "2026-11-15T08:00:00.000Z",
		tags: ["ui"],
		owner: { name: "Grace Hopper" },
	},
	{
		id: "TASK-3",
		title: "Write documentation guide",
		status: "todo",
		priority: "low",
		hours: 3,
		billable: false,
		createdAt: "2026-11-20T12:00:00.000Z",
		tags: [],
		owner: { name: "Alan Turing" },
	},
];

/* -------------------------------------------------------------------------- */
/* 1. Operator Registry & Default Fuzzy Matcher                               */
/* -------------------------------------------------------------------------- */

describe("operator registry & defaultFuzzyMatcher", () => {
	test("returns variant defaults and respects column meta overrides", () => {
		expect(getOperatorsForColumn({ filterVariant: "text" })).toEqual(
			DEFAULT_OPERATORS_BY_VARIANT.text,
		);
		expect(getOperatorsForColumn({ filterVariant: "boolean" })).toEqual([
			"eq",
			"isEmpty",
		]);
		expect(
			getOperatorsForColumn({
				filterVariant: "text",
				operators: ["eq", "contains"],
			}),
		).toEqual(["eq", "contains"]);
	});

	test("defaultFuzzyMatcher matches substrings and multi-word tokens case-insensitively", () => {
		expect(
			defaultFuzzyMatcher("Implement unified filter engine", "FILTER"),
		).toBe(true);
		expect(
			defaultFuzzyMatcher(
				"Implement unified filter engine",
				"engine unified",
			),
		).toBe(true);
		expect(
			defaultFuzzyMatcher(
				"Implement unified filter engine",
				"engine missing",
			),
		).toBe(false);
		expect(defaultFuzzyMatcher("anything", "   ")).toBe(true);
	});
});

/* -------------------------------------------------------------------------- */
/* 2. evaluateFilterRule (All 16 Operators & Variants)                        */
/* -------------------------------------------------------------------------- */

describe("evaluateFilterRule", () => {
	const rule = (overrides: Partial<FilterRule>): FilterRule => ({
		id: "r1",
		columnId: "col",
		operator: "eq",
		value: "",
		variant: "text",
		...overrides,
	});

	test("handles text operators", () => {
		expect(
			evaluateFilterRule(
				"TanStack Table",
				rule({ operator: "contains", value: "stack" }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				"TanStack Table",
				rule({ operator: "notContains", value: "redux" }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				"TanStack Table",
				rule({ operator: "eq", value: "tanstack table" }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				"TanStack Table",
				rule({ operator: "neq", value: "Other" }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				"TanStack Table",
				rule({ operator: "startsWith", value: "tan" }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				"TanStack Table",
				rule({ operator: "endsWith", value: "table" }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				"TanStack Table",
				rule({ operator: "fuzzy", value: "table tan" }),
			),
		).toBe(true);
	});

	test("handles isEmpty and isNotEmpty across null, undefined, strings, arrays", () => {
		expect(evaluateFilterRule(null, rule({ operator: "isEmpty" }))).toBe(
			true,
		);
		expect(
			evaluateFilterRule(undefined, rule({ operator: "isEmpty" })),
		).toBe(true);
		expect(evaluateFilterRule("   ", rule({ operator: "isEmpty" }))).toBe(
			true,
		);
		expect(evaluateFilterRule([], rule({ operator: "isEmpty" }))).toBe(
			true,
		);
		expect(evaluateFilterRule("ok", rule({ operator: "isNotEmpty" }))).toBe(
			true,
		);
		expect(evaluateFilterRule("", rule({ operator: "isNotEmpty" }))).toBe(
			false,
		);
	});

	test("handles number and range operators", () => {
		expect(
			evaluateFilterRule(
				10,
				rule({ variant: "number", operator: "eq", value: 10 }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				10,
				rule({ variant: "number", operator: "gt", value: 5 }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				10,
				rule({ variant: "number", operator: "gte", value: 10 }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				10,
				rule({ variant: "number", operator: "lt", value: 15 }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				10,
				rule({ variant: "number", operator: "lte", value: 10 }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				10,
				rule({ variant: "range", operator: "between", value: [5, 12] }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				20,
				rule({ variant: "range", operator: "between", value: [5, 12] }),
			),
		).toBe(false);
		expect(
			evaluateFilterRule(
				null,
				rule({ variant: "number", operator: "gt", value: 0 }),
			),
		).toBe(false);
	});

	test("handles date and dateRange operators", () => {
		expect(
			evaluateFilterRule(
				"2026-11-15T08:00:00.000Z",
				rule({
					variant: "date",
					operator: "eq",
					value: "2026-11-15T22:00:00.000Z",
				}),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				"2026-11-15T08:00:00.000Z",
				rule({
					variant: "dateRange",
					operator: "between",
					value: [
						"2026-11-10T00:00:00.000Z",
						"2026-11-20T00:00:00.000Z",
					],
				}),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				"2026-11-01T08:00:00.000Z",
				rule({
					variant: "dateRange",
					operator: "between",
					value: [
						"2026-11-10T00:00:00.000Z",
						"2026-11-20T00:00:00.000Z",
					],
				}),
			),
		).toBe(false);
	});

	test("handles boolean, select, and multiSelect operators", () => {
		expect(
			evaluateFilterRule(
				true,
				rule({ variant: "boolean", operator: "eq", value: true }),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				false,
				rule({ variant: "boolean", operator: "eq", value: true }),
			),
		).toBe(false);
		expect(
			evaluateFilterRule(
				"done",
				rule({
					variant: "multiSelect",
					operator: "in",
					value: ["done", "in-progress"],
				}),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				"todo",
				rule({
					variant: "multiSelect",
					operator: "notIn",
					value: ["done", "in-progress"],
				}),
			),
		).toBe(true);
		expect(
			evaluateFilterRule(
				["core", "v9"],
				rule({ variant: "multiSelect", operator: "in", value: ["v9"] }),
			),
		).toBe(true);
	});
});

/* -------------------------------------------------------------------------- */
/* 3. Recursive FilterGroup Evaluation (AND / OR / Nested)                    */
/* -------------------------------------------------------------------------- */

describe("evaluateFilterGroup", () => {
	const columnHelper = createDataTableColumnHelper<TaskRow>();
	const columns = columnHelper.columns([
		columnHelper.accessor("title", { header: "Title" }),
		columnHelper.accessor("status", { header: "Status" }),
		columnHelper.accessor("priority", { header: "Priority" }),
		columnHelper.accessor("hours", { header: "Hours" }),
		columnHelper.accessor("billable", { header: "Billable" }),
		columnHelper.accessor((row) => row.owner.name, {
			id: "ownerName",
			header: "Owner",
		}),
	]);
	const accessorMap = buildColumnAccessorMap(columns);

	test("evaluates nested AND / OR FilterGroup AST accurately", () => {
		// (status IN ['done', 'in-progress']) AND (hours >= 10 OR ownerName contains 'Grace')
		const group: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [
				{
					id: "r1",
					columnId: "status",
					operator: "in",
					value: ["done", "in-progress"],
					variant: "multiSelect",
				},
				{
					id: "nested-or",
					joinOperator: "or",
					rules: [
						{
							id: "r2",
							columnId: "hours",
							operator: "gte",
							value: 10,
							variant: "number",
						},
						{
							id: "r3",
							columnId: "ownerName",
							operator: "contains",
							value: "grace",
							variant: "text",
						},
					],
				},
			],
		};

		expect(hasActiveFilters(group)).toBe(true);
		expect(countActiveFilterRules(group)).toBe(3);

		const matched = TASKS.filter((row, idx) =>
			evaluateFilterGroup(
				(colId) => resolveRowValue(row, idx, colId, accessorMap),
				group,
			),
		);

		expect(matched.map((t) => t.id)).toEqual(["TASK-1", "TASK-2"]);
	});
});

/* -------------------------------------------------------------------------- */
/* 4. Query State Serialization / Deserialization                             */
/* -------------------------------------------------------------------------- */

describe("serializeQueryState & deserializeQueryState", () => {
	test("round-trips pagination, sorting, globalFilter, and FilterGroup", () => {
		const query: DataTableQueryState = {
			pagination: { pageIndex: 2, pageSize: 25 },
			sorting: [
				{ id: "hours", desc: true },
				{ id: "title", desc: false },
			],
			globalFilter: "filter",
			filters: {
				id: "root",
				joinOperator: "and",
				rules: [
					{
						id: "r1",
						columnId: "status",
						operator: "in",
						value: ["done"],
						variant: "multiSelect",
					},
				],
			},
		};

		const params = serializeQueryState(query);
		expect(params.page).toBe("3");
		expect(params.pageSize).toBe("25");
		expect(params.sort).toBe("hours:desc,title:asc");
		expect(params.q).toBe("filter");
		expect(typeof params.filters).toBe("string");

		const parsed = deserializeQueryState(new URLSearchParams(params));
		expect(parsed).toEqual(query);
	});

	test("safely handles malformed filter JSON and invalid page numbers", () => {
		const parsed = deserializeQueryState({
			page: "abc",
			pageSize: "-5",
			filters: "{not-json",
		});
		expect(parsed.pagination).toEqual({ pageIndex: 0, pageSize: 10 });
		expect(parsed.filters?.rules).toEqual([]);
	});
});

/* -------------------------------------------------------------------------- */
/* 5. Client-Side Integration Render (Toolbar + SimpleFilters + AST)          */
/* -------------------------------------------------------------------------- */

describe("DataTable Phase 2 Toolbar & Client Filtering SSR", () => {
	const columnHelper = createDataTableColumnHelper<TaskRow>();
	const columns = columnHelper.columns([
		columnHelper.accessor("title", {
			header: "Title",
			meta: { label: "Title", filterVariant: "text" },
		}),
		columnHelper.accessor("status", {
			header: "Status",
			meta: {
				label: "Status",
				filterVariant: "multiSelect",
				options: [
					{ label: "Todo", value: "todo" },
					{ label: "In Progress", value: "in-progress" },
					{ label: "Done", value: "done" },
				],
			},
		}),
		columnHelper.accessor("hours", {
			header: "Hours",
			meta: { label: "Hours", filterVariant: "range", range: [0, 20] },
		}),
		columnHelper.accessor("billable", {
			header: "Billable",
			meta: { label: "Billable", filterVariant: "boolean" },
		}),
	]);

	test("filters client rows via initialState.filters and renders toolbar + advanced indicator", () => {
		const complexFilterGroup: FilterGroup = {
			id: "root",
			joinOperator: "or",
			rules: [
				{
					id: "r1",
					columnId: "status",
					operator: "in",
					value: ["done"],
					variant: "multiSelect",
				},
				{
					id: "r2",
					columnId: "hours",
					operator: "lte",
					value: 3,
					variant: "number",
				},
			],
		};

		const html = renderToStaticMarkup(
			React.createElement(DataTable<TaskRow>, {
				data: TASKS,
				columns,
				initialState: { filters: complexFilterGroup },
			}),
		);

		expect(html).toContain('data-slot="data-table-toolbar"');
		expect(html).toContain('data-slot="data-table-global-search"');
		expect(html).toContain('data-slot="data-table-plain-filters"');
		expect(html).toContain("+2 advanced");
		// TASK-1 (done) and TASK-3 (hours=3) match; TASK-2 (in-progress, hours=6) is filtered out
		expect(html).toContain("Implement unified filter engine");
		expect(html).toContain("Write documentation guide");
		expect(html).not.toContain("Build faceted filter pills");
	});

	test("hides DataTablePlainFilters in default toolbar when enableFiltering.showPlainFilters is false", () => {
		const columns = [
			columnHelper.accessor("title", {
				header: "Title",
				meta: { label: "Title", filterVariant: "text" },
			}),
			columnHelper.accessor("status", {
				header: "Status",
				meta: {
					label: "Status",
					filterVariant: "select",
					options: [{ label: "Done", value: "done" }],
				},
			}),
		];

		const html = renderToStaticMarkup(
			React.createElement(DataTable<TaskRow>, {
				data: TASKS,
				columns,
				enableFiltering: { showPlainFilters: false },
				initialState: {
					filters: {
						id: "root",
						joinOperator: "and",
						rules: [
							{
								id: "r1",
								columnId: "status",
								operator: "eq",
								value: "done",
								variant: "select",
							},
						],
					},
				},
			}),
		);

		expect(html).toContain('data-slot="data-table-toolbar"');
		expect(html).toContain('data-slot="data-table-global-search"');
		expect(html).not.toContain('data-slot="data-table-plain-filters"');
		expect(html).toContain("Implement unified filter engine");
		expect(html).not.toContain("Build faceted filter pills");
	});
});
