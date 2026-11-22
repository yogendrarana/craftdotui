// @ts-expect-error -- bun:test is provided by the Bun runtime without @types/bun
import { describe, expect, it } from "bun:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import DataTableKitchenSinkParticle from "../index";

describe("DataTableKitchenSinkParticle SSR", () => {
	it("renders the default Full Workspace Table mode without runtime errors", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTableKitchenSinkParticle),
		);

		expect(html).toContain('data-slot="data-table-kitchen-sink"');
		expect(html).toContain("Full Workspace Table");
		expect(html).toContain("Cell Grid (v9 Selection &amp; Spanning)");
		expect(html).toContain("Column / Row DnD");
		expect(html).toContain("Virtualization");

		// Toolbar add-ons & controls
		expect(html).toContain("Filter");
		expect(html).toContain("Sort");
		expect(html).toContain("Group");
		expect(html).toContain("View");
		expect(html).toContain("Export");

		// Filter presets
		expect(html).toContain("Active High-Priority");
		expect(html).toContain("Budget $50k+");

		// Data rows & footer aggregations
		expect(html).toContain("INIT-101");
		expect(html).toContain("TanStack Table v9 Core Architecture");
		expect(html).toContain('data-slot="data-table-footer-aggregation"');
	});

	it("renders the Cell Grid (v9 Selection & Spanning) mode without runtime errors", () => {
		const html = renderToStaticMarkup(
			React.createElement(DataTableKitchenSinkParticle, {
				initialMode: "cells",
			}),
		);

		expect(html).toContain('data-slot="kitchen-sink-cell-grid"');
		expect(html).toContain('data-slot="data-table-cell-grid"');
		expect(html).toContain('role="grid"');
		expect(html).toContain("Core Table Engine");
		expect(html).toContain("Total Allocation (USD $k)");
		expect(html).toContain('colSpan="2"');
		expect(html).toContain('rowSpan="2"');
		expect(html).toContain("6 cells selected");
	});
});
