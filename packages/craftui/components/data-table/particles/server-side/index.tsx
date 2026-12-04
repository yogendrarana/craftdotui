"use client";

import * as React from "react";
import { Button } from "@craftdotui/baseui/components/button";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	DataTableColumnHeader,
	createDataTableColumnHelper,
	type DataTableQueryState,
} from "@craftdotui/craftui/components/data-table";

interface ServerRecord {
	id: string;
	name: string;
	plan: "Enterprise" | "Pro" | "Starter";
	seats: number;
	mrr: number;
}

const ALL_RECORDS: ServerRecord[] = Array.from({ length: 42 }, (_, idx) => {
	const plans = ["Enterprise", "Pro", "Starter"] as const;
	const plan = plans[idx % plans.length] ?? "Starter";
	return {
		id: `ORG-${String(idx + 1).padStart(3, "0")}`,
		name: `Organization ${idx + 1}`,
		plan,
		seats: 5 + ((idx * 7) % 95),
		mrr:
			(plan === "Enterprise" ? 1200 : plan === "Pro" ? 350 : 90) +
			idx * 15,
	};
});

function queryMockServer(query: DataTableQueryState): {
	rows: ServerRecord[];
	total: number;
} {
	const sorted = [...ALL_RECORDS];
	const primarySort = query.sorting[0];
	if (primarySort) {
		const { id, desc } = primarySort;
		sorted.sort((a, b) => {
			const aVal = a[id as keyof ServerRecord];
			const bVal = b[id as keyof ServerRecord];
			if (aVal === bVal) return 0;
			const order = aVal > bVal ? 1 : -1;
			return desc ? -order : order;
		});
	}

	const start = query.pagination.pageIndex * query.pagination.pageSize;
	const end = start + query.pagination.pageSize;
	return {
		rows: sorted.slice(start, end),
		total: sorted.length,
	};
}

const columnHelper = createDataTableColumnHelper<ServerRecord>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Account ID" />
		),
		size: 130,
		cell: (info) => (
			<span className="font-mono text-xs">{info.getValue()}</span>
		),
	}),
	columnHelper.accessor("name", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Organization" />
		),
		size: 200,
	}),
	columnHelper.accessor("plan", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Plan" />
		),
		size: 130,
		cell: (info) => {
			const plan = info.getValue();
			const variant =
				plan === "Enterprise"
					? "default"
					: plan === "Pro"
						? "secondary"
						: "outline";
			return (
				<Badge variant={variant} size="sm">
					{plan}
				</Badge>
			);
		},
	}),
	columnHelper.accessor("seats", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Seats" />
		),
		size: 100,
		meta: { align: "right" },
	}),
	columnHelper.accessor("mrr", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="MRR" />
		),
		size: 120,
		meta: { align: "right" },
		cell: (info) => (
			<span className="font-mono">
				${info.getValue().toLocaleString()}
			</span>
		),
	}),
]);

const INITIAL_QUERY: DataTableQueryState = {
	pagination: { pageIndex: 0, pageSize: 5 },
	sorting: [],
	filters: { id: "root", joinOperator: "and", rules: [] },
	globalFilter: "",
};

export default function Particle() {
	const [rows, setRows] = React.useState<ServerRecord[]>(
		() => queryMockServer(INITIAL_QUERY).rows,
	);
	const [rowCount, setRowCount] = React.useState(ALL_RECORDS.length);
	const [loading, setLoading] = React.useState(false);
	const [lastTrigger, setLastTrigger] = React.useState<string>("initial");
	const requestIdRef = React.useRef(0);
	const lastQueryRef = React.useRef<DataTableQueryState>(INITIAL_QUERY);

	const fetchPage = React.useCallback(
		(query: DataTableQueryState, trigger: string) => {
			const currentReq = ++requestIdRef.current;
			lastQueryRef.current = query;
			setLoading(true);
			setLastTrigger(trigger);

			setTimeout(() => {
				if (requestIdRef.current !== currentReq) return;
				const result = queryMockServer(query);
				setRows(result.rows);
				setRowCount(result.total);
				setLoading(false);
			}, 300);
		},
		[],
	);

	return (
		<div className="w-full">
			<DataTable
				mode="server"
				data={rows}
				columns={columns}
				rowCount={rowCount}
				loading={loading}
				enablePagination={{ pageSize: 5, pageSizeOptions: [5, 10, 20] }}
				onQueryChange={(query, { trigger }) => {
					fetchPage(query, trigger);
				}}
				slots={{
					toolbarEnd: (
						<div>
							<span className="mr-2 text-xs text-muted-foreground">
								Last server trigger:{" "}
								<code className="rounded bg-muted px-1.5 py-0.5 text-foreground">
									{lastTrigger}
								</code>
							</span>

							<Button
								variant="outline"
								size="sm"
								onClick={() =>
									fetchPage(
										lastQueryRef.current,
										"manual-refresh",
									)
								}
							>
								Refresh
							</Button>
						</div>
					),
				}}
			/>
		</div>
	);
}
