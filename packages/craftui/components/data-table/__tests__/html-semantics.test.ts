// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ContextMenu } from "@craftdotui/baseui/components/context-menu";
import {
	createCellInteractiveColumnHelper,
	DataTableCellGrid,
	useCellInteractiveTable,
} from "@craftdotui/craftui/components/data-table/addons/cells";
import {
	createDraggableDataTableBody,
	createRowDragColumn,
	DataTableDraggableHeader,
} from "@craftdotui/craftui/components/data-table/addons/dnd";
import { DataTableVirtualContent } from "@craftdotui/craftui/components/data-table/addons/virtual";
import { DataTable } from "../data-table";
import { DataTableColumnHeader } from "../data-table-column-header";
import { createDataTableColumnHelper } from "../features";
import { DataTableKitchenSinkParticle } from "../particles/kitchen-sink";

/* -------------------------------------------------------------------------- */
/* HTML Table Content-Model Validator (Tag-Stack Parser)                      */
/* -------------------------------------------------------------------------- */

const VOID_ELEMENTS = new Set([
	"area",
	"base",
	"br",
	"col",
	"embed",
	"hr",
	"img",
	"input",
	"link",
	"meta",
	"param",
	"source",
	"track",
	"wbr",
]);

const ALLOWED_CHILDREN_BY_TABLE_PARENT: Record<string, Set<string>> = {
	table: new Set([
		"caption",
		"colgroup",
		"thead",
		"tbody",
		"tfoot",
		"tr",
		"script",
		"template",
	]),
	thead: new Set(["tr", "script", "template"]),
	tbody: new Set(["tr", "script", "template"]),
	tfoot: new Set(["tr", "script", "template"]),
	tr: new Set(["th", "td", "script", "template"]),
};

const FORBIDDEN_TABLE_DIRECT_CHILDREN = new Set([
	"div",
	"span",
	"p",
	"section",
	"article",
	"aside",
	"header",
	"footer",
	"main",
	"nav",
]);

interface NestingViolation {
	parent: string;
	child: string;
	snippet: string;
}

/**
 * Parses serialized HTML with a tag-stack parser and reports any invalid direct
 * children inside `<table>`, `<thead>`, `<tbody>`, `<tfoot>`, or `<tr>`.
 */
function findTableNestingViolations(html: string): NestingViolation[] {
	const violations: NestingViolation[] = [];
	const stack: string[] = [];
	const tagRegex = /<\/?([a-zA-Z][a-zA-Z0-9-]*)(?:\s[^<>]*?)?\/?>/g;

	for (const match of html.matchAll(tagRegex)) {
		const rawTag = match[0];
		const tagName = match[1]?.toLowerCase();
		if (!tagName) continue;

		const isClosing = rawTag.startsWith("</");
		const isSelfClosing =
			rawTag.endsWith("/>") || VOID_ELEMENTS.has(tagName);

		if (isClosing) {
			for (let i = stack.length - 1; i >= 0; i--) {
				if (stack[i] === tagName) {
					stack.length = i;
					break;
				}
			}
			continue;
		}

		const parent = stack[stack.length - 1];
		if (parent && parent in ALLOWED_CHILDREN_BY_TABLE_PARENT) {
			const allowed = ALLOWED_CHILDREN_BY_TABLE_PARENT[parent];
			if (
				!allowed?.has(tagName) ||
				FORBIDDEN_TABLE_DIRECT_CHILDREN.has(tagName)
			) {
				const start = Math.max(0, (match.index ?? 0) - 40);
				const end = Math.min(
					html.length,
					(match.index ?? 0) + rawTag.length + 40,
				);
				violations.push({
					parent,
					child: tagName,
					snippet: html.slice(start, end),
				});
			}
		}

		if (!isSelfClosing) {
			stack.push(tagName);
		}
	}

	return violations;
}

function assertValidTableHtml(html: string, label: string) {
	expect(html).toContain("<table");
	const violations = findTableNestingViolations(html);
	if (violations.length > 0) {
		throw new Error(
			`[${label}] Found ${violations.length} invalid HTML table nesting violation(s):\n${violations
				.map(
					(v) =>
						`  - <${v.child}> directly inside <${v.parent}> near: ${v.snippet}`,
				)
				.join("\n")}`,
		);
	}
}

/* -------------------------------------------------------------------------- */
/* Fixtures                                                                   */
/* -------------------------------------------------------------------------- */

interface AuditRow {
	id: string;
	name: string;
	category: string;
	amount: number;
}

const AUDIT_ROWS: AuditRow[] = [
	{ id: "r1", name: "Alpha", category: "Core", amount: 120 },
	{ id: "r2", name: "Beta", category: "Core", amount: 240 },
	{ id: "r3", name: "Gamma", category: "Add-ons", amount: 360 },
];

const columnHelper = createDataTableColumnHelper<AuditRow>();

const AUDIT_COLUMNS = columnHelper.columns([
	columnHelper.accessor("name", {
		header: ({ column, header }) =>
			React.createElement(DataTableColumnHeader<AuditRow, string>, {
				column,
				header,
				title: "Name",
			}),
		size: 180,
		meta: { label: "Name" },
	}),
	columnHelper.accessor("category", {
		header: "Category",
		size: 140,
		enableGrouping: true,
		meta: { label: "Category" },
	}),
	columnHelper.accessor("amount", {
		header: "Amount",
		size: 120,
		meta: { label: "Amount", align: "right", aggregation: "sum" },
	}),
]);

const cellColumnHelper = createCellInteractiveColumnHelper<AuditRow>();

const CELL_COLUMNS = cellColumnHelper.columns([
	cellColumnHelper.accessor("category", {
		header: "Category",
		spanRows: true,
	}),
	cellColumnHelper.accessor("name", {
		header: "Name",
	}),
	cellColumnHelper.accessor("amount", {
		header: "Amount",
		meta: { align: "right" },
	}),
]);

/* -------------------------------------------------------------------------- */
/* 1. Core <DataTable /> HTML Semantics & A11y                                */
/* -------------------------------------------------------------------------- */

describe("HTML table semantics — Core <DataTable />", () => {
	it("emits valid semantic table HTML in basic mode with scope, aria-sort, and external aria-live", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTable<AuditRow>, {
				data: AUDIT_ROWS,
				columns: AUDIT_COLUMNS,
				getRowId: (row) => row.id,
				enableColumnResizing: true,
			}),
		);

		assertValidTableHtml(html, "DataTable basic");
		expect(html).toContain('scope="col"');
		expect(html).toContain('aria-sort="none"');
		expect(html).toContain('aria-live="polite"');
		expect(html).toContain('role="separator"');
		expect(html).toContain('tabIndex="0"'.toLowerCase());
		expect(html).toContain("aria-valuenow=");
	});

	it("emits valid semantic table HTML for loading, empty, and error states", () => {
		const loadingHtml = renderToStaticMarkup(
			React.createElement(DataTable<AuditRow>, {
				data: [],
				columns: AUDIT_COLUMNS,
				loading: true,
			}),
		);
		assertValidTableHtml(loadingHtml, "DataTable loading");
		expect(loadingHtml).toContain('role="status"');
		expect(loadingHtml).toContain('aria-hidden="true"');

		const emptyHtml = renderToStaticMarkup(
			React.createElement(DataTable<AuditRow>, {
				data: [],
				columns: AUDIT_COLUMNS,
				emptyMessage: "Nothing here",
			}),
		);
		assertValidTableHtml(emptyHtml, "DataTable empty");
		expect(emptyHtml).toContain("Nothing here");

		const errorHtml = renderToStaticMarkup(
			React.createElement(DataTable<AuditRow>, {
				data: [],
				columns: AUDIT_COLUMNS,
				error: new Error("Network failure"),
				onRetry: () => {},
			}),
		);
		assertValidTableHtml(errorHtml, "DataTable error");
		expect(errorHtml).toContain("Network failure");
	});

	it("emits valid semantic table HTML for row selection, expansion, pinning, and grouping", () => {
		const selectedExpandedHtml = renderToStaticMarkup(
			React.createElement(DataTable<AuditRow>, {
				data: AUDIT_ROWS,
				columns: AUDIT_COLUMNS,
				getRowId: (row) => row.id,
				enableRowSelection: true,
				enableRowExpansion: true,
				enableColumnPinning: true,
				enableRowPinning: true,
				initialState: {
					rowSelection: { r1: true },
					expanded: true,
					columnPinning: { start: ["name"], end: ["amount"] },
					rowPinning: { top: ["r1"], bottom: [] },
				},
				slots: {
					renderSubComponent: ({ row }) =>
						React.createElement(
							"div",
							null,
							`Sub ${row.original.name}`,
						),
				},
			}),
		);
		assertValidTableHtml(
			selectedExpandedHtml,
			"DataTable selection+expansion+pinning",
		);
		expect(selectedExpandedHtml).toContain('aria-selected="true"');
		expect(selectedExpandedHtml).toContain(
			'data-slot="data-table-bulk-actions"',
		);
		expect(selectedExpandedHtml).toContain("Sub Alpha");

		const groupedHtml = renderToStaticMarkup(
			React.createElement(DataTable<AuditRow>, {
				data: AUDIT_ROWS,
				columns: AUDIT_COLUMNS,
				getRowId: (row) => row.id,
				enableGrouping: true,
				initialState: {
					grouping: ["category"],
					expanded: true,
				},
			}),
		);
		assertValidTableHtml(groupedHtml, "DataTable grouping+footer");
		expect(groupedHtml).toContain("<tfoot");
		expect(groupedHtml).toContain('data-slot="data-table-group-toggle"');
	});

	it("renders row ContextMenu trigger directly on <tr> with zero wrapper <div> inside <tbody>", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTable<AuditRow>, {
				data: AUDIT_ROWS,
				columns: AUDIT_COLUMNS,
				getRowId: (row) => row.id,
				slots: {
					renderRowContextMenu: ({ row }) =>
						React.createElement(
							ContextMenu.Item,
							null,
							`Inspect ${row.original.name}`,
						),
				},
			}),
		);

		assertValidTableHtml(html, "DataTable context menu");
		expect(html).toContain('data-slot="context-menu-trigger"');
	});

	it("applies native disabled attribute to disabled pagination buttons on page 1", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTable<AuditRow>, {
				data: AUDIT_ROWS,
				columns: AUDIT_COLUMNS,
				enablePagination: {
					pageSize: 2,
					showFirstLast: true,
					showPageNumbers: true,
				},
			}),
		);

		assertValidTableHtml(html, "DataTable pagination");
		expect(html).toMatch(
			/<button[^>]*disabled=""[^>]*aria-label="Go to previous page"|<button[^>]*aria-label="Go to previous page"[^>]*disabled=""/,
		);
		expect(html).toContain("Page 1 of 2");
	});
});

/* -------------------------------------------------------------------------- */
/* 2. Add-ons: Virtual, DnD, Cell Grid & Kitchen Sink                         */
/* -------------------------------------------------------------------------- */

describe("HTML table semantics — Virtual, DnD, Cell Grid & Kitchen Sink", () => {
	it("emits valid semantic table HTML for DataTableVirtualContent (normal, loading, empty, error)", () => {
		const normalHtml = renderToStaticMarkup(
			React.createElement(
				DataTable<AuditRow>,
				{
					data: AUDIT_ROWS,
					columns: AUDIT_COLUMNS,
					enablePagination: false,
				},
				React.createElement(DataTableVirtualContent<AuditRow>, {
					maxHeight: 320,
				}),
			),
		);
		assertValidTableHtml(normalHtml, "DataTableVirtualContent normal");
		expect(normalHtml).toContain('aria-rowcount="4"');
		expect(normalHtml).toContain('aria-rowindex="2"');
		expect(normalHtml).toContain('scope="col"');

		for (const state of [
			{ label: "loading", props: { loading: true } },
			{ label: "empty", props: { emptyMessage: "No virtual rows" } },
			{
				label: "error",
				props: { error: new Error("Virtual error") },
			},
		]) {
			const html = renderToStaticMarkup(
				React.createElement(
					DataTable<AuditRow>,
					{
						data: [],
						columns: AUDIT_COLUMNS,
						enablePagination: false,
					},
					React.createElement(
						DataTableVirtualContent<AuditRow>,
						state.props,
					),
				),
			);
			assertValidTableHtml(
				html,
				`DataTableVirtualContent ${state.label}`,
			);
		}
	});

	it("emits valid semantic table HTML for DataTableDraggableHeader + createDraggableDataTableBody", () => {
		const DraggableBody = createDraggableDataTableBody<AuditRow>({
			onRowOrderChange: () => {},
		});

		const dndColumns = [createRowDragColumn<AuditRow>(), ...AUDIT_COLUMNS];

		const html = renderToStaticMarkup(
			React.createElement(DataTable<AuditRow>, {
				data: AUDIT_ROWS,
				columns: dndColumns,
				getRowId: (row) => row.id,
				enableColumnOrdering: true,
				enableColumnResizing: true,
				components: {
					header: DataTableDraggableHeader,
					body: DraggableBody,
				},
			}),
		);

		assertValidTableHtml(html, "DataTable DnD header + body");
		expect(html).toContain('data-slot="data-table-column-drag-handle"');
		expect(html).toContain('data-slot="data-table-row-drag-handle"');
		expect(html).not.toContain("DndDescribedBy");
		expect(html).not.toContain("DndLiveRegion");
	});

	it("emits valid semantic table HTML for DataTableCellGrid (normal & empty)", () => {
		function CellGridHarness({ rows }: { rows: AuditRow[] }) {
			const table = useCellInteractiveTable({
				data: rows,
				columns: CELL_COLUMNS,
				getRowId: (row) => row.id,
			});
			return React.createElement(DataTableCellGrid<AuditRow>, { table });
		}

		const normalHtml = renderToStaticMarkup(
			React.createElement(CellGridHarness, { rows: AUDIT_ROWS }),
		);
		assertValidTableHtml(normalHtml, "DataTableCellGrid normal");
		expect(normalHtml).toContain('role="grid"');
		expect(normalHtml).toContain('role="gridcell"');
		expect(normalHtml).toContain('scope="col"');
		expect(normalHtml).toContain('aria-live="polite"');

		const emptyHtml = renderToStaticMarkup(
			React.createElement(CellGridHarness, { rows: [] }),
		);
		assertValidTableHtml(emptyHtml, "DataTableCellGrid empty");
		expect(emptyHtml).toContain('role="gridcell"');
	});

	it("emits valid semantic table HTML and deterministic SSR markup for DataTableKitchenSinkParticle", () => {
		const workspaceHtml1 = renderToStaticMarkup(
			React.createElement(DataTableKitchenSinkParticle, {
				initialMode: "workspace",
			}),
		);
		const workspaceHtml2 = renderToStaticMarkup(
			React.createElement(DataTableKitchenSinkParticle, {
				initialMode: "workspace",
			}),
		);

		assertValidTableHtml(workspaceHtml1, "KitchenSink workspace");
		expect(workspaceHtml1).toBe(workspaceHtml2);

		const cellsHtml1 = renderToStaticMarkup(
			React.createElement(DataTableKitchenSinkParticle, {
				initialMode: "cells",
			}),
		);
		const cellsHtml2 = renderToStaticMarkup(
			React.createElement(DataTableKitchenSinkParticle, {
				initialMode: "cells",
			}),
		);

		assertValidTableHtml(cellsHtml1, "KitchenSink cells");
		expect(cellsHtml1).toBe(cellsHtml2);
	});
});
