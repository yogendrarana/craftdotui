"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";

interface Invoice {
	id: string;
	customer: string;
	status: "Paid" | "Pending" | "Overdue";
	amount: number;
	dueDate: string;
}

const invoices: Invoice[] = [
	{
		id: "INV-001",
		customer: "Acme Corp",
		status: "Paid",
		amount: 1250,
		dueDate: "2026-02-01",
	},
	{
		id: "INV-002",
		customer: "Globex Inc",
		status: "Pending",
		amount: 840,
		dueDate: "2026-02-08",
	},
	{
		id: "INV-003",
		customer: "Initech",
		status: "Paid",
		amount: 2100,
		dueDate: "2026-02-14",
	},
	{
		id: "INV-004",
		customer: "Stark Industries",
		status: "Overdue",
		amount: 4600,
		dueDate: "2026-01-25",
	},
	{
		id: "INV-005",
		customer: "Umbrella Co",
		status: "Paid",
		amount: 920,
		dueDate: "2026-02-19",
	},
	{
		id: "INV-006",
		customer: "Wayne Enterprises",
		status: "Pending",
		amount: 3350,
		dueDate: "2026-02-26",
	},
	{
		id: "INV-007",
		customer: "Soylent Labs",
		status: "Paid",
		amount: 610,
		dueDate: "2026-03-02",
	},
	{
		id: "INV-008",
		customer: "Hooli",
		status: "Overdue",
		amount: 1780,
		dueDate: "2026-01-30",
	},
	{
		id: "INV-009",
		customer: "Pied Piper",
		status: "Paid",
		amount: 1490,
		dueDate: "2026-03-05",
	},
];

const statusVariantMap = {
	Paid: "success",
	Pending: "warning",
	Overdue: "destructive",
} as const;

const columnHelper = createDataTableColumnHelper<Invoice>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: "Invoice",
		size: 110,
		cell: (info) => (
			<span className="font-mono text-xs text-muted-foreground">
				{info.getValue()}
			</span>
		),
	}),
	columnHelper.accessor("customer", {
		header: "Customer",
		size: 200,
		cell: (info) => <span className="font-medium">{info.getValue()}</span>,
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
	columnHelper.accessor("dueDate", {
		header: "Due Date",
		size: 130,
	}),
	columnHelper.accessor("amount", {
		header: "Amount",
		size: 120,
		meta: { align: "right" },
		cell: (info) => (
			<span className="font-mono">
				${info.getValue().toLocaleString("en-US")}
			</span>
		),
	}),
]);

export default function Particle() {
	return (
		<DataTable
			data={invoices}
			columns={columns}
			enableGlobalSearch={false}
			enableFiltering={false}
			enablePagination={{
				pageSize: 4,
				pageSizeOptions: [4, 8, 12],
				showPageNumbers: true,
				showFirstLast: true,
			}}
		/>
	);
}
