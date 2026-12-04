"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	DataTableColumnHeader,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";

interface Order {
	id: string;
	customer: string;
	region: string;
	status: "Paid" | "Processing" | "Refunded";
	total: number;
	createdAt: string;
}

const orders: Order[] = [
	{
		id: "ORD-101",
		customer: "Acme Corp",
		region: "North America",
		status: "Paid",
		total: 2480,
		createdAt: "2026-02-14",
	},
	{
		id: "ORD-102",
		customer: "Globex Inc",
		region: "Europe",
		status: "Processing",
		total: 1320,
		createdAt: "2026-02-18",
	},
	{
		id: "ORD-103",
		customer: "Initech",
		region: "North America",
		status: "Paid",
		total: 890,
		createdAt: "2026-02-20",
	},
	{
		id: "ORD-104",
		customer: "Stark Industries",
		region: "APAC",
		status: "Refunded",
		total: 4150,
		createdAt: "2026-02-24",
	},
	{
		id: "ORD-105",
		customer: "Wayne Enterprises",
		region: "Europe",
		status: "Paid",
		total: 3290,
		createdAt: "2026-03-01",
	},
];

const statusVariantMap = {
	Paid: "success",
	Processing: "warning",
	Refunded: "destructive",
} as const;

const columnHelper = createDataTableColumnHelper<Order>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Order" />
		),
		size: 110,
		meta: { label: "Order" },
		cell: (info) => (
			<span className="font-mono text-xs text-muted-foreground">
				{info.getValue()}
			</span>
		),
	}),
	columnHelper.accessor("customer", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Customer" />
		),
		size: 190,
		meta: { label: "Customer", filterVariant: "text" },
		cell: (info) => <span className="font-medium">{info.getValue()}</span>,
	}),
	columnHelper.accessor("region", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Region" />
		),
		size: 140,
		meta: { label: "Region", filterVariant: "select" },
	}),
	columnHelper.accessor("status", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Status" />
		),
		size: 120,
		meta: { label: "Status", filterVariant: "select" },
		cell: (info) => {
			const status = info.getValue();
			return (
				<Badge variant={statusVariantMap[status]} size="sm">
					{status}
				</Badge>
			);
		},
	}),
	columnHelper.accessor("total", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Total" />
		),
		size: 120,
		meta: { label: "Total", align: "right" },
		cell: (info) => (
			<span className="font-mono">
				${info.getValue().toLocaleString("en-US")}
			</span>
		),
	}),
	columnHelper.accessor("createdAt", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Date" />
		),
		size: 130,
		meta: { label: "Date" },
	}),
]);

export default function Particle() {
	return (
		<DataTable
			data={orders}
			columns={columns}
			enableGlobalSearch={false}
			enablePagination={false}
			enableRowDensity
			enableViews={{ storageKey: "craftui-demo-orders-views" }}
		/>
	);
}
