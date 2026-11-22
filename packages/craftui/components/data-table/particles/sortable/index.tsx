"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	DataTableColumnHeader,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";

interface Deployment {
	id: string;
	service: string;
	branch: string;
	environment: "Production" | "Preview" | "Staging";
	status: "Ready" | "Building" | "Failed";
	durationMs: number;
	region: string;
}

const deployments: Deployment[] = [
	{
		id: "dpl_8f92a1",
		service: "web-app",
		branch: "main",
		environment: "Production",
		status: "Ready",
		durationMs: 42000,
		region: "us-east-1",
	},
	{
		id: "dpl_3b41e9",
		service: "api-gateway",
		branch: "feat/data-table",
		environment: "Preview",
		status: "Building",
		durationMs: 18500,
		region: "eu-west-1",
	},
	{
		id: "dpl_7c19f0",
		service: "docs-site",
		branch: "fix/header-menu",
		environment: "Preview",
		status: "Ready",
		durationMs: 31200,
		region: "us-west-2",
	},
	{
		id: "dpl_1e55b2",
		service: "billing-worker",
		branch: "chore/deps",
		environment: "Staging",
		status: "Failed",
		durationMs: 12400,
		region: "us-east-1",
	},
	{
		id: "dpl_9a44d7",
		service: "auth-service",
		branch: "main",
		environment: "Production",
		status: "Ready",
		durationMs: 51800,
		region: "ap-south-1",
	},
	{
		id: "dpl_5d81c3",
		service: "search-indexer",
		branch: "perf/query-plan",
		environment: "Staging",
		status: "Ready",
		durationMs: 64300,
		region: "eu-central-1",
	},
];

const statusVariantMap = {
	Ready: "success",
	Building: "warning",
	Failed: "destructive",
} as const;

const columnHelper = createDataTableColumnHelper<Deployment>();

const columns = columnHelper.columns([
	columnHelper.accessor("service", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Service" />
		),
		size: 160,
		meta: { label: "Service" },
		cell: (info) => (
			<span className="font-medium text-foreground">
				{info.getValue()}
			</span>
		),
	}),
	columnHelper.accessor("id", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Deployment" />
		),
		size: 130,
		meta: { label: "Deployment" },
		cell: (info) => (
			<span className="font-mono text-xs text-muted-foreground">
				{info.getValue()}
			</span>
		),
	}),
	columnHelper.accessor("branch", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Branch" />
		),
		size: 170,
		meta: { label: "Branch" },
		cell: (info) => (
			<span className="font-mono text-xs">{info.getValue()}</span>
		),
	}),
	columnHelper.accessor("environment", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Environment" />
		),
		size: 130,
		meta: { label: "Environment" },
	}),
	columnHelper.accessor("status", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Status" />
		),
		size: 120,
		meta: { label: "Status" },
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
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Region" />
		),
		size: 130,
		meta: { label: "Region" },
	}),
	columnHelper.accessor("durationMs", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Duration" />
		),
		size: 120,
		meta: { label: "Duration", align: "right" },
		cell: (info) => (
			<span className="font-mono text-xs text-muted-foreground">
				{(info.getValue() / 1000).toFixed(1)}s
			</span>
		),
	}),
]);

export default function Particle() {
	return (
		<div className="w-full max-w-4xl">
			<DataTable
				data={deployments}
				columns={columns}
				enableSorting={{ multiSort: true }}
				enableColumnPinning={{ defaultStart: ["service"] }}
				enableColumnResizing={{ mode: "onChange" }}
				enablePagination={{ pageSize: 5, pageSizeOptions: [5, 10] }}
				initialState={{
					sorting: [{ id: "durationMs", desc: true }],
				}}
			/>
		</div>
	);
}
