"use client";

import * as React from "react";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTableCellGrid,
	createCellInteractiveColumnHelper,
	useCellInteractiveTable,
} from "@craftdotui/craftui/components/data-table/addons/cells";

interface RegionalMetric {
	id: string;
	region: string;
	product: string;
	q1: number;
	q2: number;
	q3: number;
	q4: number;
	isSummary?: boolean;
}

const metricsData: RegionalMetric[] = [
	{
		id: "na-cloud",
		region: "North America",
		product: "Cloud Platform",
		q1: 420,
		q2: 465,
		q3: 510,
		q4: 580,
	},
	{
		id: "na-edge",
		region: "North America",
		product: "Edge Runtime",
		q1: 185,
		q2: 210,
		q3: 245,
		q4: 290,
	},
	{
		id: "eu-cloud",
		region: "Europe",
		product: "Cloud Platform",
		q1: 310,
		q2: 340,
		q3: 375,
		q4: 415,
	},
	{
		id: "eu-edge",
		region: "Europe",
		product: "Edge Runtime",
		q1: 140,
		q2: 155,
		q3: 170,
		q4: 195,
	},
	{
		id: "apac-cloud",
		region: "APAC",
		product: "Cloud Platform",
		q1: 230,
		q2: 260,
		q3: 295,
		q4: 340,
	},
	{
		id: "total",
		region: "Global Total (USD $k)",
		product: "",
		q1: 1285,
		q2: 1430,
		q3: 1595,
		q4: 1820,
		isSummary: true,
	},
];

const columnHelper = createCellInteractiveColumnHelper<RegionalMetric>();

const columns = columnHelper.columns([
	columnHelper.accessor("region", {
		header: "Region",
		spanRows: true,
		spanColumns: ({ row }) => (row.original.isSummary ? 2 : 1),
	}),
	columnHelper.accessor("product", {
		header: "Product",
	}),
	columnHelper.accessor("q1", {
		header: "Q1",
		meta: { align: "right" },
		cell: (info) => (
			<span className="font-mono tabular-nums">${info.getValue()}k</span>
		),
	}),
	columnHelper.accessor("q2", {
		header: "Q2",
		meta: { align: "right" },
		cell: (info) => (
			<span className="font-mono tabular-nums">${info.getValue()}k</span>
		),
	}),
	columnHelper.accessor("q3", {
		header: "Q3",
		meta: { align: "right" },
		cell: (info) => (
			<span className="font-mono tabular-nums">${info.getValue()}k</span>
		),
	}),
	columnHelper.accessor("q4", {
		header: "Q4",
		meta: { align: "right" },
		cell: (info) => (
			<span className="font-mono tabular-nums">${info.getValue()}k</span>
		),
	}),
]);

export default function Particle() {
	const [lastCopied, setLastCopied] = React.useState<{
		tsv: string;
		count: number;
	} | null>(null);

	const table = useCellInteractiveTable({
		data: metricsData,
		columns,
		getRowId: (row) => row.id,
		initialState: {
			cellSelection: [
				{
					anchorRowId: "na-cloud",
					anchorColumnId: "q1",
					focusRowId: "na-edge",
					focusColumnId: "q2",
				},
			],
		},
	});

	return (
		<div className="w-full max-w-4xl space-y-2.5">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
					<Badge variant="outline" size="sm">
						Click / Drag
					</Badge>
					<Badge variant="outline" size="sm">
						Shift + Click / Arrows
					</Badge>
					<Badge variant="outline" size="sm">
						Ctrl/Cmd + Click
					</Badge>
					<Badge variant="outline" size="sm">
						Ctrl/Cmd + C
					</Badge>
				</div>
				{lastCopied && (
					<span className="text-xs text-muted-foreground">
						Copied {lastCopied.count}{" "}
						{lastCopied.count === 1 ? "cell" : "cells"} as TSV
					</span>
				)}
			</div>

			<DataTableCellGrid
				table={table}
				onCopy={(tsv, count) => setLastCopied({ tsv, count })}
			/>
		</div>
	);
}
