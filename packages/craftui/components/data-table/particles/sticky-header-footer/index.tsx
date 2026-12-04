"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";

interface Expense {
	id: string;
	category: string;
	vendor: string;
	status: "Approved" | "Pending";
	amount: number;
}

const expenses: Expense[] = [
	{
		id: "EXP-101",
		category: "Cloud Infrastructure",
		vendor: "AWS",
		status: "Approved",
		amount: 4250,
	},
	{
		id: "EXP-102",
		category: "Design Tools",
		vendor: "Figma",
		status: "Approved",
		amount: 720,
	},
	{
		id: "EXP-103",
		category: "Observability",
		vendor: "Datadog",
		status: "Approved",
		amount: 1890,
	},
	{
		id: "EXP-104",
		category: "CI / CD",
		vendor: "GitHub",
		status: "Approved",
		amount: 640,
	},
	{
		id: "EXP-105",
		category: "Error Tracking",
		vendor: "Sentry",
		status: "Pending",
		amount: 490,
	},
	{
		id: "EXP-106",
		category: "Email Delivery",
		vendor: "Resend",
		status: "Approved",
		amount: 310,
	},
	{
		id: "EXP-107",
		category: "Analytics",
		vendor: "PostHog",
		status: "Approved",
		amount: 850,
	},
	{
		id: "EXP-108",
		category: "Auth & SSO",
		vendor: "WorkOS",
		status: "Pending",
		amount: 1120,
	},
	{
		id: "EXP-109",
		category: "Edge CDN",
		vendor: "Cloudflare",
		status: "Approved",
		amount: 540,
	},
	{
		id: "EXP-110",
		category: "Database Hosting",
		vendor: "Neon",
		status: "Approved",
		amount: 960,
	},
];

const columnHelper = createDataTableColumnHelper<Expense>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: "ID",
		size: 100,
		footer: () => <span className="font-medium">Total</span>,
		cell: (info) => (
			<span className="font-mono text-xs text-muted-foreground">
				{info.getValue()}
			</span>
		),
	}),
	columnHelper.accessor("category", {
		header: "Category",
		size: 180,
		cell: (info) => <span className="font-medium">{info.getValue()}</span>,
	}),
	columnHelper.accessor("vendor", {
		header: "Vendor",
		size: 140,
	}),
	columnHelper.accessor("status", {
		header: "Status",
		size: 120,
		cell: (info) => {
			const status = info.getValue();
			return (
				<Badge
					variant={status === "Approved" ? "success" : "warning"}
					size="sm"
				>
					{status}
				</Badge>
			);
		},
	}),
	columnHelper.accessor("amount", {
		header: "Amount",
		size: 130,
		meta: {
			align: "right",
			aggregation: (rows) => {
				const total = (rows as Expense[]).reduce(
					(sum, r) => sum + r.amount,
					0,
				);
				return `$${total.toLocaleString("en-US")}`;
			},
		},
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
			data={expenses}
			columns={columns}
			enableGlobalSearch={false}
			enableFiltering={false}
			enablePagination={false}
			enableSorting={false}
			containerClassName="max-h-72 overflow-y-auto"
			tableClassName="[&_thead]:sticky [&_thead]:top-0 [&_thead]:z-20 [&_thead]:bg-background [&_thead]:shadow-[0_1px_0_0_var(--color-border)] [&_tfoot]:sticky [&_tfoot]:bottom-0 [&_tfoot]:z-20 [&_tfoot]:bg-background [&_tfoot]:shadow-[0_-1px_0_0_var(--color-border)]"
		/>
	);
}
