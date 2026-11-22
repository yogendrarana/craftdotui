"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";

interface Invoice {
	id: string;
	customer: string;
	status: "Paid" | "Pending" | "Unpaid";
	method: string;
	amount: number;
}

const invoices: Invoice[] = [
	{
		id: "INV-001",
		customer: "Acme Corp",
		status: "Paid",
		method: "Credit Card",
		amount: 250,
	},
	{
		id: "INV-002",
		customer: "Globex Inc",
		status: "Pending",
		method: "PayPal",
		amount: 150,
	},
	{
		id: "INV-003",
		customer: "Soylent Labs",
		status: "Unpaid",
		method: "Bank Transfer",
		amount: 350,
	},
	{
		id: "INV-004",
		customer: "Initech",
		status: "Paid",
		method: "Credit Card",
		amount: 450,
	},
	{
		id: "INV-005",
		customer: "Umbrella Co",
		status: "Paid",
		method: "PayPal",
		amount: 550,
	},
	{
		id: "INV-006",
		customer: "Stark Industries",
		status: "Pending",
		method: "Wire Transfer",
		amount: 820,
	},
	{
		id: "INV-007",
		customer: "Wayne Enterprises",
		status: "Paid",
		method: "Credit Card",
		amount: 1240,
	},
	{
		id: "INV-008",
		customer: "Cyberdyne",
		status: "Unpaid",
		method: "Bank Transfer",
		amount: 490,
	},
];

const statusVariantMap = {
	Paid: "success",
	Pending: "warning",
	Unpaid: "destructive",
} as const;

const columnHelper = createDataTableColumnHelper<Invoice>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: "Invoice",
		size: 110,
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
		size: 120,
		cell: (info) => {
			const status = info.getValue();
			return (
				<Badge variant={statusVariantMap[status]} size="sm">
					{status}
				</Badge>
			);
		},
	}),
	columnHelper.accessor("method", {
		header: "Method",
		size: 150,
		cell: (info) => (
			<span className="text-muted-foreground">{info.getValue()}</span>
		),
	}),
	columnHelper.accessor("amount", {
		header: "Amount",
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
	return (
		<div className="w-full max-w-3xl">
			<DataTable
				data={invoices}
				columns={columns}
				enablePagination={{ pageSize: 5, pageSizeOptions: [5, 10, 20] }}
			/>
		</div>
	);
}
