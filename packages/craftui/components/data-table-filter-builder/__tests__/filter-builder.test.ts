// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
	DataTable,
	DataTableProvider,
	DataTableSimpleFilters,
	createDataTableColumnHelper,
	evaluateFilterGroup,
	isFilterGroup,
	useDataTable,
	type DataTableInstance,
	type FilterGroup,
	type FilterRule,
	type UseDataTableOptions,
} from "@craftdotui/craftui/components/data-table";
import {
	DataTableFilterBuilder,
	FilterGroupNode,
	addNodeToGroup,
	createDefaultFilterRule,
	createEmptyNestedGroup,
	formatFilterExpression,
	removeNodeFromGroup,
	reorderFilterRules,
	reorderNodesInGroup,
	updateNodeInGroup,
} from "../index";

interface OrderRow {
	id: string;
	customer: string;
	status: "paid" | "pending" | "refunded";
	amount: number;
	verified: boolean;
	createdAt: string;
}

const SAMPLE_ORDERS: OrderRow[] = [
	{
		id: "ORD-1",
		customer: "Acme Corp",
		status: "paid",
		amount: 250,
		verified: true,
		createdAt: "2026-01-10T00:00:00.000Z",
	},
	{
		id: "ORD-2",
		customer: "Globex Inc",
		status: "pending",
		amount: 800,
		verified: false,
		createdAt: "2026-02-15T00:00:00.000Z",
	},
	{
		id: "ORD-3",
		customer: "Initech",
		status: "refunded",
		amount: 120,
		verified: true,
		createdAt: "2026-03-20T00:00:00.000Z",
	},
];

const columnHelper = createDataTableColumnHelper<OrderRow>();

const SAMPLE_COLUMNS = columnHelper.columns([
	columnHelper.accessor("customer", {
		header: "Customer",
		meta: { label: "Customer", filterVariant: "text" },
	}),
	columnHelper.accessor("status", {
		header: "Status",
		meta: {
			label: "Status",
			filterVariant: "select",
			options: [
				{ label: "Paid", value: "paid" },
				{ label: "Pending", value: "pending" },
				{ label: "Refunded", value: "refunded" },
			],
		},
	}),
	columnHelper.accessor("amount", {
		header: "Amount",
		meta: { label: "Amount", filterVariant: "number" },
	}),
	columnHelper.accessor("verified", {
		header: "Verified",
		meta: { label: "Verified", filterVariant: "boolean" },
	}),
	columnHelper.accessor("createdAt", {
		header: "Created At",
		meta: { label: "Created At", filterVariant: "date" },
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

describe("createDefaultFilterRule", () => {
	it("selects default operator and initial value by filterVariant", () => {
		const textRule = createDefaultFilterRule("customer", {
			filterVariant: "text",
		});
		expect(textRule.columnId).toBe("customer");
		expect(textRule.variant).toBe("text");
		expect(textRule.operator).toBe("contains");
		expect(textRule.value).toBe("");
		expect(textRule.id.startsWith("rule-customer-")).toBe(true);

		const selectRule = createDefaultFilterRule("status", {
			filterVariant: "select",
		});
		expect(selectRule.operator).toBe("in");
		expect(selectRule.value).toBeUndefined();

		const numberRule = createDefaultFilterRule("amount", {
			filterVariant: "number",
		});
		expect(numberRule.operator).toBe("eq");
		expect(numberRule.value).toBeUndefined();

		const rangeRule = createDefaultFilterRule("amount", {
			filterVariant: "range",
		});
		expect(rangeRule.operator).toBe("between");

		const dateRule = createDefaultFilterRule("createdAt", {
			filterVariant: "date",
		});
		expect(dateRule.operator).toBe("eq");

		const booleanRule = createDefaultFilterRule("verified", {
			filterVariant: "boolean",
		});
		expect(booleanRule.operator).toBe("eq");
	});

	it("falls back to first custom operator when default operator is excluded", () => {
		const customRule = createDefaultFilterRule("customer", {
			filterVariant: "text",
			operators: ["startsWith", "endsWith"],
		});
		expect(customRule.operator).toBe("startsWith");
	});
});

describe("reorderFilterRules", () => {
	const r1: FilterRule = {
		id: "r1",
		columnId: "customer",
		operator: "contains",
		value: "acme",
		variant: "text",
	};
	const r2: FilterRule = {
		id: "r2",
		columnId: "status",
		operator: "in",
		value: ["paid"],
		variant: "select",
	};
	const r3: FilterRule = {
		id: "r3",
		columnId: "amount",
		operator: "gt",
		value: 100,
		variant: "number",
	};

	it("reorders top-level rules cleanly", () => {
		const group: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [r1, r2, r3],
		};

		const reordered = reorderFilterRules(group, "r1", "r3");
		expect(reordered.rules.map((r) => r.id)).toEqual(["r2", "r3", "r1"]);
	});

	it("returns original group reference when IDs match or are missing", () => {
		const group: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [r1, r2],
		};

		expect(reorderFilterRules(group, "r1", "r1")).toBe(group);
		expect(reorderFilterRules(group, "missing", "r2")).toBe(group);
		expect(reorderFilterRules(group, "r1", "missing")).toBe(group);
	});

	it("preserves nested FilterGroup nodes while reordering top-level rules", () => {
		const nested: FilterGroup = {
			id: "nested-1",
			joinOperator: "or",
			rules: [r3],
		};
		const group: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [r1, nested, r2],
		};

		const reordered = reorderFilterRules(group, "r1", "r2");
		expect(reordered.rules.map((n) => n.id)).toEqual([
			"nested-1",
			"r2",
			"r1",
		]);
		expect(reordered.rules[0]).toBe(nested);
	});
});

describe("joinOperator toggling and AST evaluation", () => {
	it("switches between AND and OR joinOperator on the shared FilterGroup AST", () => {
		const table = renderUseDataTable({
			data: SAMPLE_ORDERS,
			columns: SAMPLE_COLUMNS,
			initialState: {
				filters: {
					id: "root",
					joinOperator: "and",
					rules: [
						{
							id: "r1",
							columnId: "status",
							operator: "in",
							value: ["paid"],
							variant: "select",
						},
						{
							id: "r2",
							columnId: "amount",
							operator: "gt",
							value: 500,
							variant: "number",
						},
					],
				},
			},
		});

		// AND: no order is both paid and > 500
		const andMatches = SAMPLE_ORDERS.filter((row) =>
			evaluateFilterGroup(
				(colId) => row[colId as keyof OrderRow],
				table.getFilters(),
			),
		);
		expect(andMatches).toHaveLength(0);

		// Toggle to OR
		table.setFilters((prev) => ({ ...prev, joinOperator: "or" }));
		expect(table.getFilters().joinOperator).toBe("or");

		// OR: ORD-1 (paid) and ORD-2 (amount 800) match
		const orMatches = SAMPLE_ORDERS.filter((row) =>
			evaluateFilterGroup(
				(colId) => row[colId as keyof OrderRow],
				table.getFilters(),
			),
		);
		expect(orMatches.map((r) => r.id)).toEqual(["ORD-1", "ORD-2"]);
	});
});

describe("DataTableFilterBuilder SSR & lossless sharing", () => {
	it("renders inside <DataTable slots={{ toolbarEnd: <DataTableFilterBuilder /> }} />", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTable<OrderRow>, {
				data: SAMPLE_ORDERS,
				columns: SAMPLE_COLUMNS,
				slots: {
					toolbarEnd: React.createElement(DataTableFilterBuilder),
				},
			}),
		);

		expect(html).toContain('data-slot="data-table-filter-builder-trigger"');
		expect(html).toContain("Filter");
	});

	it("renders active rule count badge and supports explicit table prop", () => {
		const initialFilters: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [
				{
					id: "r1",
					columnId: "customer",
					operator: "contains",
					value: "Acme",
					variant: "text",
				},
				{
					id: "r2",
					columnId: "amount",
					operator: "gte",
					value: 200,
					variant: "number",
				},
			],
		};

		function Harness() {
			const table = useDataTable({
				data: SAMPLE_ORDERS,
				columns: SAMPLE_COLUMNS,
				initialState: { filters: initialFilters },
			});
			return React.createElement(DataTableFilterBuilder<OrderRow>, {
				table,
			});
		}

		const html = renderToStaticMarkup(React.createElement(Harness));
		expect(html).toContain('data-slot="data-table-filter-builder-trigger"');
		expect(html).toContain(">2<");
	});

	it("losslessly shares FilterGroup AST with DataTableSimpleFilters", () => {
		const advancedFilters: FilterGroup = {
			id: "root",
			joinOperator: "or",
			rules: [
				{
					id: "r1",
					columnId: "status",
					operator: "in",
					value: ["paid"],
					variant: "select",
				},
				{
					id: "r2",
					columnId: "amount",
					operator: "gt",
					value: 500,
					variant: "number",
				},
			],
		};

		function SharedHarness() {
			const table = useDataTable({
				data: SAMPLE_ORDERS,
				columns: SAMPLE_COLUMNS,
				initialState: { filters: advancedFilters },
			});
			const Provider = DataTableProvider as React.ComponentType<{
				table: DataTableInstance<OrderRow>;
				children?: React.ReactNode;
			}>;
			return React.createElement(
				Provider,
				{ table },
				React.createElement(DataTableSimpleFilters),
				React.createElement(DataTableFilterBuilder),
			);
		}

		const html = renderToStaticMarkup(React.createElement(SharedHarness));
		// SimpleFilters surfaces "+2 advanced" without dropping OR rules
		expect(html).toContain("+2 advanced");
		// FilterBuilder shows the same 2 rules on its trigger badge
		expect(html).toContain('data-slot="data-table-filter-builder-trigger"');
		expect(html).toContain(">2<");
	});

	it("losslessly shares nested FilterGroup AST with DataTableSimpleFilters", () => {
		const nestedFilters: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [
				{
					id: "r1",
					columnId: "status",
					operator: "in",
					value: ["paid", "pending"],
					variant: "select",
				},
				{
					id: "g1",
					joinOperator: "or",
					rules: [
						{
							id: "r2",
							columnId: "amount",
							operator: "gte",
							value: 500,
							variant: "number",
						},
						{
							id: "r3",
							columnId: "verified",
							operator: "eq",
							value: true,
							variant: "boolean",
						},
					],
				},
			],
		};

		function SharedNestedHarness() {
			const table = useDataTable({
				data: SAMPLE_ORDERS,
				columns: SAMPLE_COLUMNS,
				initialState: { filters: nestedFilters },
			});
			const Provider = DataTableProvider as React.ComponentType<{
				table: DataTableInstance<OrderRow>;
				children?: React.ReactNode;
			}>;
			return React.createElement(
				Provider,
				{ table },
				React.createElement(DataTableSimpleFilters),
				React.createElement(DataTableFilterBuilder),
			);
		}

		const html = renderToStaticMarkup(
			React.createElement(SharedNestedHarness),
		);
		// SimpleFilters surfaces "+1 advanced" for the nested group while keeping top-level status pill
		expect(html).toContain("+1 advanced");
		// FilterBuilder counts all 3 leaf rules recursively
		expect(html).toContain(">3<");
	});
});

describe("recursive nested FilterGroup AST helpers", () => {
	const r1: FilterRule = {
		id: "r1",
		columnId: "status",
		operator: "in",
		value: ["paid", "pending"],
		variant: "select",
	};
	const r2: FilterRule = {
		id: "r2",
		columnId: "amount",
		operator: "gte",
		value: 500,
		variant: "number",
	};
	const r3: FilterRule = {
		id: "r3",
		columnId: "verified",
		operator: "eq",
		value: true,
		variant: "boolean",
	};
	const r4: FilterRule = {
		id: "r4",
		columnId: "customer",
		operator: "contains",
		value: "Acme",
		variant: "text",
	};

	it("createEmptyNestedGroup creates unique empty FilterGroups with default or explicit joinOperator", () => {
		const g1 = createEmptyNestedGroup();
		const g2 = createEmptyNestedGroup("or");

		expect(g1.joinOperator).toBe("and");
		expect(g1.rules).toEqual([]);
		expect(g1.id.startsWith("group-")).toBe(true);

		expect(g2.joinOperator).toBe("or");
		expect(g2.rules).toEqual([]);
		expect(g2.id).not.toBe(g1.id);
	});

	it("addNodeToGroup appends rules and nested groups recursively with structural sharing", () => {
		const root: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [r1],
		};
		const nested = createEmptyNestedGroup("or");

		const withNested = addNodeToGroup(root, "root", nested);
		expect(withNested.rules).toHaveLength(2);
		expect(withNested.rules[1]).toBe(nested);

		const withDeepRule = addNodeToGroup(withNested, nested.id, r2);
		const updatedNested = withDeepRule.rules[1] as FilterGroup;
		expect(updatedNested.rules).toEqual([r2]);

		// Missing target returns original reference
		expect(addNodeToGroup(withDeepRule, "non-existent", r3)).toBe(
			withDeepRule,
		);
	});

	it("updateNodeInGroup updates root, nested groups, and deeply nested rules", () => {
		const root: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [
				r1,
				{
					id: "g1",
					joinOperator: "or",
					rules: [r2, r3],
				},
			],
		};

		// Update root joinOperator
		const toggledRoot = updateNodeInGroup(root, "root", (node) =>
			isFilterGroup(node) ? { ...node, joinOperator: "or" } : node,
		);
		expect(toggledRoot.joinOperator).toBe("or");

		// Update nested group joinOperator
		const toggledNested = updateNodeInGroup(root, "g1", (node) =>
			isFilterGroup(node) ? { ...node, joinOperator: "and" } : node,
		);
		expect((toggledNested.rules[1] as FilterGroup).joinOperator).toBe(
			"and",
		);

		// Update deeply nested rule
		const updatedRuleTree = updateNodeInGroup(root, "r2", (node) =>
			!isFilterGroup(node) ? { ...node, value: 999 } : node,
		);
		const deepRule = (updatedRuleTree.rules[1] as FilterGroup)
			.rules[0] as FilterRule;
		expect(deepRule.value).toBe(999);

		// Missing nodeId returns original reference
		expect(updateNodeInGroup(root, "missing", (n) => n)).toBe(root);
	});

	it("removeNodeFromGroup removes deeply nested rules and nested groups while protecting root", () => {
		const root: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [
				r1,
				{
					id: "g1",
					joinOperator: "or",
					rules: [
						r2,
						{
							id: "g2",
							joinOperator: "and",
							rules: [r3, r4],
						},
					],
				},
			],
		};

		// Cannot remove root itself
		expect(removeNodeFromGroup(root, "root")).toBe(root);

		// Remove deep rule r3 inside g2
		const withoutR3 = removeNodeFromGroup(root, "r3");
		const g2After = (withoutR3.rules[1] as FilterGroup)
			.rules[1] as FilterGroup;
		expect(g2After.rules.map((n) => n.id)).toEqual(["r4"]);

		// Remove nested group g1 entirely
		const withoutG1 = removeNodeFromGroup(root, "g1");
		expect(withoutG1.rules.map((n) => n.id)).toEqual(["r1"]);

		// Missing nodeId returns original reference
		expect(removeNodeFromGroup(root, "missing")).toBe(root);
	});

	it("reorderNodesInGroup reorders both rules and nested groups at any depth", () => {
		const nested: FilterGroup = {
			id: "g1",
			joinOperator: "or",
			rules: [r2, r3, r4],
		};
		const root: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [r1, nested],
		};

		// Reorder root: move nested group before r1
		const reorderedRoot = reorderNodesInGroup(root, "root", "g1", "r1");
		expect(reorderedRoot.rules.map((n) => n.id)).toEqual(["g1", "r1"]);

		// Reorder inside nested group g1: move r4 to r2's position
		const reorderedNested = reorderNodesInGroup(root, "g1", "r4", "r2");
		const g1After = reorderedNested.rules[1] as FilterGroup;
		expect(g1After.rules.map((n) => n.id)).toEqual(["r4", "r2", "r3"]);

		// No-op when IDs equal or missing
		expect(reorderNodesInGroup(root, "g1", "r2", "r2")).toBe(root);
		expect(reorderNodesInGroup(root, "g1", "r2", "r1")).toBe(root);
		expect(reorderNodesInGroup(root, "missing", "r2", "r3")).toBe(root);
	});
});

describe("formatFilterExpression", () => {
	it("formats nested AND/OR groups into a readable complex expression", () => {
		const group: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [
				{
					id: "r1",
					columnId: "status",
					operator: "in",
					value: ["done", "in-progress"],
					variant: "select",
				},
				{
					id: "g1",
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
							columnId: "priority",
							operator: "in",
							value: ["high"],
							variant: "select",
						},
					],
				},
			],
		};

		const labels: Record<string, string> = {
			status: "Status",
			hours: "Hours",
			priority: "Priority",
		};

		expect(formatFilterExpression(group, (id) => labels[id] ?? id)).toBe(
			"(Status is any of done, in-progress) AND ((Hours >= 10) OR (Priority is any of high))",
		);
	});

	it("handles empty groups, single rules, between, and empty operators cleanly", () => {
		expect(
			formatFilterExpression({
				id: "root",
				joinOperator: "and",
				rules: [],
			}),
		).toBe("");

		expect(
			formatFilterExpression({
				id: "root",
				joinOperator: "and",
				rules: [
					{
						id: "r1",
						columnId: "amount",
						operator: "between",
						value: [100, 500],
						variant: "number",
					},
				],
			}),
		).toBe("amount between 100 and 500");

		expect(
			formatFilterExpression({
				id: "root",
				joinOperator: "or",
				rules: [
					{
						id: "r1",
						columnId: "customer",
						operator: "isEmpty",
						value: undefined,
						variant: "text",
					},
					{
						id: "empty-nested",
						joinOperator: "and",
						rules: [],
					},
				],
			}),
		).toBe("customer is empty");
	});
});

describe("nested AND/OR client-side evaluation & SSR", () => {
	it("evaluates nested AND/OR FilterGroups accurately against sample orders", () => {
		// (status in ["paid", "pending"]) AND ((amount >= 500) OR (verified === true))
		// ORD-1: paid, 250, verified=true  -> true AND (false OR true)  = true
		// ORD-2: pending, 800, verified=false -> true AND (true OR false) = true
		// ORD-3: refunded, 120, verified=true -> false AND (false OR true) = false
		const nestedAst: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [
				{
					id: "r1",
					columnId: "status",
					operator: "in",
					value: ["paid", "pending"],
					variant: "select",
				},
				{
					id: "g1",
					joinOperator: "or",
					rules: [
						{
							id: "r2",
							columnId: "amount",
							operator: "gte",
							value: 500,
							variant: "number",
						},
						{
							id: "r3",
							columnId: "verified",
							operator: "eq",
							value: true,
							variant: "boolean",
						},
					],
				},
			],
		};

		const matched = SAMPLE_ORDERS.filter((row) =>
			evaluateFilterGroup(
				(colId) => row[colId as keyof OrderRow],
				nestedAst,
			),
		);
		expect(matched.map((r) => r.id)).toEqual(["ORD-1", "ORD-2"]);

		// Switch nested group from OR to AND -> neither ORD-1 nor ORD-2 has BOTH amount >= 500 AND verified === true
		const strictNestedAst = updateNodeInGroup(nestedAst, "g1", (node) =>
			isFilterGroup(node) ? { ...node, joinOperator: "and" } : node,
		);
		const strictMatched = SAMPLE_ORDERS.filter((row) =>
			evaluateFilterGroup(
				(colId) => row[colId as keyof OrderRow],
				strictNestedAst,
			),
		);
		expect(strictMatched).toHaveLength(0);
	});

	it("renders FilterGroupNode recursively via SSR and enforces maxDepth", () => {
		const nestedAst: FilterGroup = {
			id: "root",
			joinOperator: "and",
			rules: [
				{
					id: "r1",
					columnId: "status",
					operator: "in",
					value: ["paid"],
					variant: "select",
				},
				{
					id: "g1",
					joinOperator: "or",
					rules: [
						{
							id: "r2",
							columnId: "amount",
							operator: "gte",
							value: 500,
							variant: "number",
						},
					],
				},
			],
		};

		function NodeHarness({ maxDepth }: { maxDepth: number }) {
			const table = useDataTable({
				data: SAMPLE_ORDERS,
				columns: SAMPLE_COLUMNS,
				initialState: { filters: nestedAst },
			});
			const filterableColumns = table
				.getAllLeafColumns()
				.filter((col) => Boolean(col.columnDef.meta?.filterVariant));

			return React.createElement(FilterGroupNode<OrderRow>, {
				table,
				group: nestedAst,
				depth: 0,
				maxDepth,
				allowNestedGroups: true,
				filterableColumns,
				onGroupJoinOperatorChange: () => {},
				onAddRule: () => {},
				onAddGroup: () => {},
				onUpdateRule: () => {},
				onRemoveNode: () => {},
				onReorderNodes: () => {},
			});
		}

		// With maxDepth=2, both root (depth=0) and nested g1 (depth=1) render "Add group"
		const htmlDepth2 = renderToStaticMarkup(
			React.createElement(NodeHarness, { maxDepth: 2 }),
		);
		expect(htmlDepth2).toContain('data-depth="0"');
		expect(htmlDepth2).toContain('data-depth="1"');
		expect(htmlDepth2).toContain("Remove group");
		expect(htmlDepth2).toContain("Add rule");
		expect(htmlDepth2.match(/Add group/g)?.length).toBe(2);

		// With maxDepth=1, only root (depth=0) renders "Add group"; depth=1 cannot nest further
		const htmlDepth1 = renderToStaticMarkup(
			React.createElement(NodeHarness, { maxDepth: 1 }),
		);
		expect(htmlDepth1.match(/Add group/g)?.length).toBe(1);
	});
});
