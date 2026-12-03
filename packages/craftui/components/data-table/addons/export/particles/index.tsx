"use client";

import * as React from "react";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";
import {
	DataTableExportMenu,
	type ExportScope,
} from "@craftdotui/craftui/components/data-table/addons/export";

interface Order {
	id: string;
	customer: string;
	status: "Fulfilled" | "Processing" | "Refunded";
	region: "North America" | "Europe" | "APAC";
	total: number;
}

const orders: Order[] = [
	{
		id: "ORD-1001",
		customer: "Acme Corp",
		status: "Fulfilled",
		region: "North America",
		total: 1240,
	},
	{
		id: "ORD-1002",
		customer: "Globex, Inc.",
		status: "Processing",
		region: "Europe",
		total: 860,
	},
	{
		id: "ORD-1003",
		customer: "Soylent Labs",
		status: "Fulfilled",
		region: "APAC",
		total: 2150,
	},
	{
		id: "ORD-1004",
		customer: "Initech",
		status: "Refunded",
		region: "North America",
		total: 430,
	},
	{
		id: "ORD-1005",
		customer: "Umbrella Co",
		status: "Fulfilled",
		region: "Europe",
		total: 1680,
	},
	{
		id: "ORD-1006",
		customer: "Stark Industries",
		status: "Processing",
		region: "North America",
		total: 3920,
	},
];

const statusVariantMap = {
	Fulfilled: "success",
	Processing: "warning",
	Refunded: "destructive",
} as const;

const columnHelper = createDataTableColumnHelper<Order>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: "Order ID",
		size: 120,
		cell: (info) => (
			<span className="font-mono text-xs font-medium">
				{info.getValue()}
			</span>
		),
	}),
	columnHelper.accessor("customer", {
		header: "Customer",
		size: 180,
	}),
	columnHelper.accessor("status", {
		header: "Status",
		size: 130,
		meta: {
			filterVariant: "select",
			options: [
				{ label: "Fulfilled", value: "Fulfilled" },
				{ label: "Processing", value: "Processing" },
				{ label: "Refunded", value: "Refunded" },
			],
		},
		cell: (info) => {
			const status = info.getValue();
			return (
				<Badge variant={statusVariantMap[status]} size="sm">
					{status}
				</Badge>
			);
		},
	}),
	columnHelper.accessor("region", {
		header: "Region",
		size: 140,
		meta: {
			filterVariant: "select",
			options: [
				{ label: "North America", value: "North America" },
				{ label: "Europe", value: "Europe" },
				{ label: "APAC", value: "APAC" },
			],
		},
	}),
	columnHelper.accessor("total", {
		header: "Total",
		size: 120,
		meta: { align: "right" },
		cell: (info) => (
			<span className="font-mono">
				$
				{info
					.getValue()
					.toLocaleString("en-US", { minimumFractionDigits: 2 })}
			</span>
		),
	}),
]);

export default function Particle() {
	const [lastExport, setLastExport] = React.useState<{
		format: "csv" | "json" | "excel";
		scope: ExportScope;
	} | null>(null);

	return (
		<div className="w-full max-w-4xl space-y-2">
			<DataTable
				data={orders}
				columns={columns}
				enableRowSelection={{ mode: "multi" }}
				enablePagination={{ pageSize: 5, pageSizeOptions: [5, 10] }}
				slots={{
					toolbarEnd: (
						<DataTableExportMenu
							filename="orders-export"
							onExport={setLastExport}
						/>
					),
				}}
			/>
			{lastExport && (
				<p className="text-xs text-muted-foreground">
					Last exported {lastExport.format.toUpperCase()} (
					{lastExport.scope} rows).
				</p>
			)}
		</div>
	);
}
