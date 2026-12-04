"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	DataTableColumnHeader,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";

interface ServiceEndpoint {
	service: string;
	region: string;
	method: string;
	latencyMs: number;
	uptime: string;
	status: "Healthy" | "Degraded";
	owner: string;
}

const endpoints: ServiceEndpoint[] = [
	{
		service: "auth-api",
		region: "us-east-1",
		method: "POST",
		latencyMs: 38,
		uptime: "99.98%",
		status: "Healthy",
		owner: "Maya Lin",
	},
	{
		service: "billing-worker",
		region: "eu-west-1",
		method: "POST",
		latencyMs: 112,
		uptime: "99.91%",
		status: "Healthy",
		owner: "Liam Patel",
	},
	{
		service: "search-indexer",
		region: "us-west-2",
		method: "GET",
		latencyMs: 245,
		uptime: "98.40%",
		status: "Degraded",
		owner: "Aria Chen",
	},
	{
		service: "webhook-dispatcher",
		region: "ap-south-1",
		method: "POST",
		latencyMs: 64,
		uptime: "99.95%",
		status: "Healthy",
		owner: "Noah Brooks",
	},
];

const columnHelper = createDataTableColumnHelper<ServiceEndpoint>();

const columns = columnHelper.columns([
	columnHelper.accessor("service", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Service" />
		),
		size: 180,
		cell: (info) => <span className="font-medium">{info.getValue()}</span>,
	}),
	columnHelper.accessor("region", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Region" />
		),
		size: 160,
	}),
	columnHelper.accessor("method", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Method" />
		),
		size: 140,
		cell: (info) => (
			<span className="font-mono text-xs">{info.getValue()}</span>
		),
	}),
	columnHelper.accessor("latencyMs", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Latency" />
		),
		size: 150,
		meta: { align: "right" },
		cell: (info) => <span className="font-mono">{info.getValue()}ms</span>,
	}),
	columnHelper.accessor("uptime", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Uptime" />
		),
		size: 140,
		meta: { align: "right" },
	}),
	columnHelper.accessor("owner", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Owner" />
		),
		size: 160,
	}),
	columnHelper.accessor("status", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Status" />
		),
		size: 130,
		cell: (info) => {
			const status = info.getValue();
			return (
				<Badge
					variant={status === "Healthy" ? "success" : "warning"}
					size="sm"
				>
					{status}
				</Badge>
			);
		},
	}),
]);

export default function Particle() {
	return (
		<DataTable
			data={endpoints}
			columns={columns}
			enableGlobalSearch={false}
			enableFiltering={false}
			enablePagination={false}
			enableSorting={false}
			enableColumnVisibility={false}
			enableColumnPinning={{
				defaultStart: ["service"],
				defaultEnd: ["status"],
			}}
		/>
	);
}
