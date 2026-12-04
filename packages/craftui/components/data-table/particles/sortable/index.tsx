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
	commit: string;
	version: string;
	environment: "Production" | "Preview" | "Staging";
	status: "Ready" | "Building" | "Failed";
	author: string;
	durationMs: number;
	region: string;
	deployedAt: string;
}

const deployments: Deployment[] = [
	{
		id: "dpl_8f92a1",
		service: "web-app",
		branch: "main",
		commit: "a3f9c21",
		version: "v2.14.3",
		environment: "Production",
		status: "Ready",
		author: "Alex Chen",
		durationMs: 42000,
		region: "us-east-1",
		deployedAt: "2m ago",
	},
	{
		id: "dpl_3b41e9",
		service: "api-gateway",
		branch: "feat/data-table",
		commit: "9e41b08",
		version: "v3.2.0-rc.1",
		environment: "Preview",
		status: "Building",
		author: "Maya Patel",
		durationMs: 18500,
		region: "eu-west-1",
		deployedAt: "5m ago",
	},
	{
		id: "dpl_7c19f0",
		service: "docs-site",
		branch: "fix/header-menu",
		commit: "4d7c12a",
		version: "v1.8.4",
		environment: "Preview",
		status: "Ready",
		author: "Liam Brooks",
		durationMs: 31200,
		region: "us-west-2",
		deployedAt: "18m ago",
	},
	{
		id: "dpl_1e55b2",
		service: "billing-worker",
		branch: "chore/deps",
		commit: "c02e88f",
		version: "v2.6.1",
		environment: "Staging",
		status: "Failed",
		author: "Sofia Rossi",
		durationMs: 12400,
		region: "us-east-1",
		deployedAt: "41m ago",
	},
	{
		id: "dpl_9a44d7",
		service: "auth-service",
		branch: "main",
		commit: "7b19d4e",
		version: "v4.0.2",
		environment: "Production",
		status: "Ready",
		author: "Noah Kim",
		durationMs: 51800,
		region: "ap-south-1",
		deployedAt: "1h ago",
	},
	{
		id: "dpl_5d81c3",
		service: "search-indexer",
		branch: "perf/query-plan",
		commit: "f83a51c",
		version: "v1.12.0",
		environment: "Staging",
		status: "Ready",
		author: "Elena Park",
		durationMs: 64300,
		region: "eu-central-1",
		deployedAt: "2h ago",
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
	columnHelper.accessor("commit", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Commit" />
		),
		size: 110,
		meta: { label: "Commit" },
		cell: (info) => (
			<span className="font-mono text-xs text-muted-foreground">
				{info.getValue()}
			</span>
		),
	}),
	columnHelper.accessor("version", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Version" />
		),
		size: 130,
		meta: { label: "Version" },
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
	columnHelper.accessor("author", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Author" />
		),
		size: 140,
		meta: { label: "Author" },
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
	columnHelper.accessor("deployedAt", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Deployed" />
		),
		size: 120,
		meta: { label: "Deployed", align: "right" },
		cell: (info) => (
			<span className="text-muted-foreground">{info.getValue()}</span>
		),
	}),
]);

export default function Particle() {
	return (
		<DataTable
			data={deployments}
			columns={columns}
			enableGlobalSearch={false}
			enableFiltering={false}
			enablePagination={false}
			enableColumnPinning={false}
			enableColumnVisibility={false}
			enableColumnResizing={false}
			enableSorting={{ multiSort: true }}
			initialState={{
				sorting: [{ id: "durationMs", desc: true }],
			}}
		/>
	);
}
