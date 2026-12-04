"use client";

import * as React from "react";
import { RotateCcwIcon } from "lucide-react";
import { Button } from "@craftdotui/baseui/components/button";
import {
	DataTable,
	DataTableColumnHeader,
	createDataTableColumnHelper,
	type ColumnVisibilityState,
} from "@craftdotui/craftui/components/data-table";

interface Release {
	version: string;
	channel: string;
	author: string;
	region: string;
	commits: number;
	releasedAt: string;
}

const releases: Release[] = [
	{
		version: "v2.14.0",
		channel: "Stable",
		author: "Maya Lin",
		region: "us-east-1",
		commits: 24,
		releasedAt: "2026-02-18",
	},
	{
		version: "v2.14.1-rc.1",
		channel: "Canary",
		author: "Liam Patel",
		region: "eu-west-1",
		commits: 7,
		releasedAt: "2026-02-20",
	},
	{
		version: "v2.13.4",
		channel: "Stable",
		author: "Aria Chen",
		region: "ap-south-1",
		commits: 12,
		releasedAt: "2026-02-10",
	},
	{
		version: "v2.13.3",
		channel: "LTS",
		author: "Noah Brooks",
		region: "us-west-2",
		commits: 5,
		releasedAt: "2026-02-02",
	},
];

const columnHelper = createDataTableColumnHelper<Release>();

const columns = columnHelper.columns([
	columnHelper.accessor("version", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Version" />
		),
		size: 140,
		cell: (info) => (
			<span className="font-mono font-medium">{info.getValue()}</span>
		),
	}),
	columnHelper.accessor("channel", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Channel" />
		),
		size: 120,
	}),
	columnHelper.accessor("author", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Author" />
		),
		size: 150,
	}),
	columnHelper.accessor("region", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Region" />
		),
		size: 130,
	}),
	columnHelper.accessor("commits", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Commits" />
		),
		size: 110,
		meta: { align: "right" },
	}),
	columnHelper.accessor("releasedAt", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Released" />
		),
		size: 130,
	}),
]);

export default function Particle() {
	const [columnVisibility, setColumnVisibility] =
		React.useState<ColumnVisibilityState>({ region: false });

	const hasHiddenColumns = Object.values(columnVisibility).some(
		(visible) => visible === false,
	);

	return (
		<DataTable
			data={releases}
			columns={columns}
			enableGlobalSearch={false}
			enableFiltering={false}
			enablePagination={false}
			enableSorting={false}
			enableColumnPinning={false}
			enableColumnVisibility={{ defaultHidden: ["region"] }}
			state={{ columnVisibility }}
			onColumnVisibilityChange={setColumnVisibility}
			slots={{
				toolbarStart: (
					<span className="text-xs text-muted-foreground">
						Open any column header menu to hide columns.{" "}
						<code>region</code> starts hidden.
					</span>
				),
				toolbarEnd: hasHiddenColumns ? (
					<Button
						variant="outline"
						size="sm"
						onClick={() => setColumnVisibility({})}
					>
						<RotateCcwIcon className="size-3.5" />
						<span>Show all columns</span>
					</Button>
				) : null,
			}}
		/>
	);
}
