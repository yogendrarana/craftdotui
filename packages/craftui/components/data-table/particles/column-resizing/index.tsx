"use client";

import {
	DataTable,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";

interface LogEntry {
	id: string;
	timestamp: string;
	service: string;
	message: string;
	latencyMs: number;
}

const logs: LogEntry[] = [
	{
		id: "LOG-101",
		timestamp: "10:42:01.114",
		service: "auth-api",
		message: "Issued OAuth2 refresh token for session ses_81a",
		latencyMs: 24,
	},
	{
		id: "LOG-102",
		timestamp: "10:42:03.409",
		service: "billing-worker",
		message: "Reconciled invoice INV-402 with Stripe webhook evt_19c",
		latencyMs: 89,
	},
	{
		id: "LOG-103",
		timestamp: "10:42:05.872",
		service: "search-indexer",
		message: "Indexed 1,240 catalog records into shard #04",
		latencyMs: 142,
	},
	{
		id: "LOG-104",
		timestamp: "10:42:08.015",
		service: "edge-router",
		message: "Served cached manifest bundle (HIT, 14.2 KB)",
		latencyMs: 6,
	},
];

const columnHelper = createDataTableColumnHelper<LogEntry>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: "ID",
		size: 100,
		minSize: 80,
		cell: (info) => (
			<span className="font-mono text-xs text-muted-foreground">
				{info.getValue()}
			</span>
		),
	}),
	columnHelper.accessor("timestamp", {
		header: "Timestamp",
		size: 140,
		minSize: 110,
		cell: (info) => (
			<span className="font-mono text-xs">{info.getValue()}</span>
		),
	}),
	columnHelper.accessor("service", {
		header: "Service",
		size: 150,
		minSize: 100,
		cell: (info) => <span className="font-medium">{info.getValue()}</span>,
	}),
	columnHelper.accessor("message", {
		header: "Message",
		size: 320,
		minSize: 160,
	}),
	columnHelper.accessor("latencyMs", {
		header: "Latency",
		size: 100,
		minSize: 80,
		meta: { align: "right" },
		cell: (info) => <span className="font-mono">{info.getValue()}ms</span>,
	}),
]);

export default function Particle() {
	return (
		<DataTable
			data={logs}
			columns={columns}
			enableGlobalSearch={false}
			enableFiltering={false}
			enablePagination={false}
			enableSorting={false}
			enableColumnResizing={{ mode: "onChange" }}
			slots={{
				toolbarStart: (
					<span className="text-xs text-muted-foreground">
						Drag any header border handle to resize columns.
						Double-click to reset.
					</span>
				),
			}}
		/>
	);
}
