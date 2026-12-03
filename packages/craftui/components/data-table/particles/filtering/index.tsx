"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	createDataTableColumnHelper,
	DataTable,
	DataTableColumnHeader,
	type FilterPreset,
} from "@craftdotui/craftui/components/data-table";

interface Issue {
	id: string;
	title: string;
	status: "todo" | "in-progress" | "done" | "canceled";
	priority: "low" | "medium" | "high";
	hours: number;
	billable: boolean;
	createdAt: string;
	dueDate: string;
}

const ISSUES: Issue[] = [
	{
		id: "TASK-101",
		title: "Implement TanStack Table v9 core hook",
		status: "done",
		priority: "high",
		hours: 14,
		billable: true,
		createdAt: "2026-11-05T09:00:00.000Z",
		dueDate: "2026-11-12T17:00:00.000Z",
	},
	{
		id: "TASK-102",
		title: "Build faceted multi-select filter pills",
		status: "in-progress",
		priority: "high",
		hours: 8,
		billable: true,
		createdAt: "2026-11-12T10:30:00.000Z",
		dueDate: "2026-11-20T17:00:00.000Z",
	},
	{
		id: "TASK-103",
		title: "Add range slider filter for estimated hours",
		status: "in-progress",
		priority: "medium",
		hours: 5,
		billable: true,
		createdAt: "2026-11-14T14:00:00.000Z",
		dueDate: "2026-11-24T17:00:00.000Z",
	},
	{
		id: "TASK-104",
		title: "Document server-side query serialization",
		status: "todo",
		priority: "low",
		hours: 3,
		billable: false,
		createdAt: "2026-11-18T11:00:00.000Z",
		dueDate: "2026-11-28T17:00:00.000Z",
	},
	{
		id: "TASK-105",
		title: "Audit keyboard navigation and ARIA roles",
		status: "todo",
		priority: "medium",
		hours: 6,
		billable: true,
		createdAt: "2026-11-20T16:00:00.000Z",
		dueDate: "2026-12-02T17:00:00.000Z",
	},
	{
		id: "TASK-106",
		title: "Remove legacy v8 table adapter",
		status: "canceled",
		priority: "low",
		hours: 2,
		billable: false,
		createdAt: "2026-11-21T08:15:00.000Z",
		dueDate: "2026-12-05T17:00:00.000Z",
	},
];

const STATUS_BADGE = {
	todo: "outline",
	"in-progress": "info",
	done: "success",
	canceled: "destructive",
} as const;

const PRESETS: FilterPreset[] = [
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
					value: ["todo", "in-progress"],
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

const columnHelper = createDataTableColumnHelper<Issue>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: "Task",
		size: 110,
	}),
	columnHelper.accessor("title", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Title" />
		),
		size: 280,
		meta: {
			label: "Title",
			filterVariant: "text",
			placeholder: "Contains text...",
		},
	}),
	columnHelper.accessor("status", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Status" />
		),
		size: 130,
		cell: ({ getValue }) => {
			const val = getValue();
			return (
				<Badge variant={STATUS_BADGE[val]} size="sm">
					{val}
				</Badge>
			);
		},
		meta: {
			label: "Status",
			filterVariant: "multiSelect",
			options: [
				{ label: "Todo", value: "todo" },
				{ label: "In Progress", value: "in-progress" },
				{ label: "Done", value: "done" },
				{ label: "Canceled", value: "canceled" },
			],
		},
	}),
	columnHelper.accessor("priority", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Priority" />
		),
		size: 110,
		meta: {
			label: "Priority",
			filterVariant: "select",
			options: [
				{ label: "High", value: "high" },
				{ label: "Medium", value: "medium" },
				{ label: "Low", value: "low" },
			],
		},
	}),
	columnHelper.accessor("hours", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Est. Hours" />
		),
		size: 110,
		meta: {
			label: "Est. Hours",
			filterVariant: "range",
			range: [0, 20],
			unit: "h",
			align: "right",
		},
		cell: ({ getValue }) => `${getValue()}h`,
	}),
	columnHelper.accessor("billable", {
		header: "Billable",
		size: 100,
		meta: {
			label: "Billable",
			filterVariant: "boolean",
		},
		cell: ({ getValue }) => (getValue() ? "Yes" : "No"),
	}),
	columnHelper.accessor("createdAt", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Created" />
		),
		size: 130,
		meta: {
			label: "Created",
			filterVariant: "date",
		},
		cell: ({ getValue }) =>
			new Date(getValue()).toLocaleDateString("en-US", {
				month: "short",
				day: "numeric",
				year: "numeric",
			}),
	}),
	columnHelper.accessor("dueDate", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Due Date" />
		),
		size: 130,
		meta: {
			label: "Due Date",
			filterVariant: "dateRange",
		},
		cell: ({ getValue }) =>
			new Date(getValue()).toLocaleDateString("en-US", {
				month: "short",
				day: "numeric",
				year: "numeric",
			}),
	}),
]);

export default function DataTableFilteringParticle() {
	return (
		<div className="w-full">
			<DataTable
				data={ISSUES}
				columns={columns}
				enableColumnPinning={{ defaultStart: ["id"] }}
				enableGlobalSearch={{ placeholder: "Search issues..." }}
				enableFiltering={{ presets: PRESETS }}
				enablePagination={{ pageSize: 5, pageSizeOptions: [5, 10] }}
			/>
		</div>
	);
}
