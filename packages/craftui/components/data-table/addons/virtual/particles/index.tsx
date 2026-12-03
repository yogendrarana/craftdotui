"use client";

import * as React from "react";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	DataTableColumnHeader,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";
import { DataTableVirtualContent } from "@craftdotui/craftui/components/data-table/addons/virtual";

interface TelemetryRecord {
	id: string;
	service: string;
	region: string;
	status: "healthy" | "degraded" | "down";
	latencyMs: number;
	requestsPerSec: number;
}

const SERVICES = [
	"auth-gateway",
	"billing-api",
	"search-indexer",
	"notification-worker",
	"analytics-ingest",
	"edge-router",
];
const REGIONS = ["us-east-1", "us-west-2", "eu-central-1", "ap-southeast-1"];
const STATUSES: TelemetryRecord["status"][] = [
	"healthy",
	"healthy",
	"healthy",
	"degraded",
	"down",
];

function createTelemetryData(count: number): TelemetryRecord[] {
	return Array.from({ length: count }, (_, index) => ({
		id: `EVT-${String(index + 1).padStart(5, "0")}`,
		service: SERVICES[index % SERVICES.length] ?? "auth-gateway",
		region: REGIONS[index % REGIONS.length] ?? "us-east-1",
		status: STATUSES[index % STATUSES.length] ?? "healthy",
		latencyMs: 12 + ((index * 17) % 340),
		requestsPerSec: 250 + ((index * 43) % 4_800),
	}));
}

const columnHelper = createDataTableColumnHelper<TelemetryRecord>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Event ID" />
		),
		size: 130,
		cell: ({ getValue }) => (
			<span className="font-mono text-xs">{getValue()}</span>
		),
	}),
	columnHelper.accessor("service", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Service" />
		),
		size: 200,
		meta: { label: "Service", filterVariant: "text" },
	}),
	columnHelper.accessor("region", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Region" />
		),
		size: 150,
		meta: { label: "Region", filterVariant: "select" },
	}),
	columnHelper.accessor("status", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Status" />
		),
		size: 130,
		meta: { label: "Status", filterVariant: "select" },
		cell: ({ getValue }) => {
			const status = getValue();
			const variant =
				status === "healthy"
					? "default"
					: status === "degraded"
						? "secondary"
						: "destructive";
			return <Badge variant={variant}>{status}</Badge>;
		},
	}),
	columnHelper.accessor("latencyMs", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Latency (ms)" />
		),
		size: 140,
		meta: { align: "right" },
		cell: ({ getValue }) => (
			<span className="tabular-nums">{getValue()} ms</span>
		),
	}),
	columnHelper.accessor("requestsPerSec", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Req / sec" />
		),
		size: 140,
		meta: { align: "right" },
		cell: ({ getValue }) => (
			<span className="tabular-nums">{getValue().toLocaleString()}</span>
		),
	}),
]);

export function Particle() {
	const data = React.useMemo(() => createTelemetryData(10_000), []);

	return (
		<div className="w-full space-y-2">
			<DataTable
				data={data}
				columns={columns}
				enablePagination={false}
				enableGlobalSearch={{
					placeholder: "Search 10,000 telemetry events...",
				}}
				initialState={{
					columnPinning: {
						start: ["id"],
						end: ["requestsPerSec"],
					},
				}}
			>
				<DataTable.Toolbar>
					<DataTable.GlobalSearch />
					<DataTable.SimpleFilters />
				</DataTable.Toolbar>
				<DataTableVirtualContent
					estimateRowHeight={44}
					overscan={10}
					maxHeight={520}
				/>
			</DataTable>
		</div>
	);
}
