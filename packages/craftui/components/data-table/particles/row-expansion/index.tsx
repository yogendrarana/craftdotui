"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	createDataTableColumnHelper,
	DataTable,
} from "@craftdotui/craftui/components/data-table";

interface ProjectTask {
	id: string;
	title: string;
	owner: string;
	status: "todo" | "in-progress" | "done";
	priority: "low" | "medium" | "high";
	estimateHours: number;
	notes: string;
}

const tasks: ProjectTask[] = [
	{
		id: "TASK-101",
		title: "Implement row selection & bulk bar",
		owner: "Maya Lin",
		status: "done",
		priority: "high",
		estimateHours: 6,
		notes: "Supports single and multi-row selection with select-page and select-all controls.",
	},
	{
		id: "TASK-102",
		title: "Add expandable detail panels",
		owner: "Liam Patel",
		status: "in-progress",
		priority: "high",
		estimateHours: 4,
		notes: "Renders rich sub-component details inline beneath any expanded row.",
	},
	{
		id: "TASK-103",
		title: "Support top & bottom row pinning",
		owner: "Noah Brooks",
		status: "in-progress",
		priority: "medium",
		estimateHours: 5,
		notes: "Keeps critical rows pinned at the top or bottom of the viewport.",
	},
];

const columnHelper = createDataTableColumnHelper<ProjectTask>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: "ID",
		size: 110,
		cell: (info) => (
			<span className="font-mono text-xs text-muted-foreground">
				{info.getValue()}
			</span>
		),
	}),
	columnHelper.accessor("title", {
		header: "Task",
		size: 280,
		cell: (info) => <span className="font-medium">{info.getValue()}</span>,
	}),
	columnHelper.accessor("owner", {
		header: "Owner",
		size: 150,
	}),
	columnHelper.accessor("status", {
		header: "Status",
		size: 130,
		cell: ({ getValue }) => {
			const status = getValue();
			return (
				<Badge
					variant={
						status === "done"
							? "success"
							: status === "in-progress"
								? "secondary"
								: "outline"
					}
					className="border-border"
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
			data={tasks}
			columns={columns}
			getRowId={(row) => row.id}
			enableGlobalSearch={false}
			enableFiltering={false}
			enablePagination={false}
			enableSorting={false}
			enableRowExpansion
			slots={{
				renderSubComponent: ({ row }) => (
					<div className="flex flex-col gap-1 text-sm">
						<div className="font-medium text-foreground">
							{row.original.id} — {row.original.title}
						</div>
						<p className="text-muted-foreground">
							{row.original.notes}
						</p>
						<div className="text-xs text-muted-foreground">
							Owner: {row.original.owner} · Priority:{" "}
							{row.original.priority} · Estimate:{" "}
							{row.original.estimateHours}h
						</div>
					</div>
				),
			}}
		/>
	);
}
