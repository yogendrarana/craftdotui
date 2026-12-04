"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	createDataTableColumnHelper,
	DataTable,
	type FilterPreset,
} from "@craftdotui/craftui/components/data-table";

interface Ticket {
	id: string;
	title: string;
	status: "open" | "in-progress" | "closed";
	priority: "low" | "medium" | "high";
	hours: number;
}

const tickets: Ticket[] = [
	{
		id: "TCK-101",
		title: "Fix sticky header z-index overlap",
		status: "open",
		priority: "high",
		hours: 4,
	},
	{
		id: "TCK-102",
		title: "Add keyboard shortcut to clear search",
		status: "in-progress",
		priority: "medium",
		hours: 2,
	},
	{
		id: "TCK-103",
		title: "Optimize virtualized row measurements",
		status: "closed",
		priority: "low",
		hours: 6,
	},
	{
		id: "TCK-104",
		title: "Support custom Excel exporter adapter",
		status: "open",
		priority: "high",
		hours: 8,
	},
	{
		id: "TCK-105",
		title: "Polish pagination page-size selector",
		status: "closed",
		priority: "medium",
		hours: 3,
	},
];

const presets: FilterPreset[] = [
	{
		id: "open",
		label: "Open",
		filters: {
			id: "preset-open",
			joinOperator: "and",
			rules: [
				{
					id: "open-status",
					columnId: "status",
					operator: "in",
					value: ["open", "in-progress"],
					variant: "multiSelect",
				},
			],
		},
	},
	{
		id: "high-priority",
		label: "High Priority",
		filters: {
			id: "preset-high-priority",
			joinOperator: "and",
			rules: [
				{
					id: "hp-priority",
					columnId: "priority",
					operator: "in",
					value: ["high"],
					variant: "select",
				},
			],
		},
	},
];

const statusVariantMap = {
	open: "info",
	"in-progress": "warning",
	closed: "success",
} as const;

const columnHelper = createDataTableColumnHelper<Ticket>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: "ID",
		size: 100,
		cell: (info) => (
			<span className="font-mono text-xs text-muted-foreground">
				{info.getValue()}
			</span>
		),
	}),
	columnHelper.accessor("title", {
		header: "Title",
		size: 280,
		cell: (info) => <span className="font-medium">{info.getValue()}</span>,
	}),
	columnHelper.accessor("status", {
		header: "Status",
		size: 130,
		cell: (info) => {
			const status = info.getValue();
			return (
				<Badge variant={statusVariantMap[status]} size="sm">
					{status}
				</Badge>
			);
		},
	}),
	columnHelper.accessor("priority", {
		header: "Priority",
		size: 110,
	}),
	columnHelper.accessor("hours", {
		header: "Est. Hours",
		size: 100,
		meta: { align: "right" },
		cell: (info) => `${info.getValue()}h`,
	}),
]);

export default function Particle() {
	return (
		<DataTable
			data={tickets}
			columns={columns}
			enableGlobalSearch={false}
			enablePagination={false}
			enableSorting={false}
			enableFiltering={{ presets }}
		/>
	);
}
