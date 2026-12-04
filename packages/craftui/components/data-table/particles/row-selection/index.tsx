"use client";

import * as React from "react";
import { Trash2Icon } from "lucide-react";
import { Button } from "@craftdotui/baseui/components/button";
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
}

const INITIAL_TASKS: ProjectTask[] = [
	{
		id: "TASK-101",
		title: "Implement row selection & bulk bar",
		owner: "Maya Lin",
		status: "done",
	},
	{
		id: "TASK-102",
		title: "Add expandable detail panels",
		owner: "Liam Patel",
		status: "in-progress",
	},
	{
		id: "TASK-103",
		title: "Support top & bottom row pinning",
		owner: "Noah Brooks",
		status: "in-progress",
	},
	{
		id: "TASK-104",
		title: "Wire right-click context menu",
		owner: "Sofia Alvarez",
		status: "todo",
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
	const [tasks, setTasks] = React.useState<ProjectTask[]>(INITIAL_TASKS);

	return (
		<DataTable
			data={tasks}
			columns={columns}
			getRowId={(row) => row.id}
			enableGlobalSearch={false}
			enableFiltering={false}
			enablePagination={false}
			enableSorting={false}
			enableRowSelection={{ mode: "multi", enableSelectAll: true }}
			slots={{
				renderBulkActions: ({ selectedRows, clearSelection }) => (
					<Button
						variant="destructive"
						size="xs"
						onClick={() => {
							const ids = new Set(
								selectedRows.map((r) => r.original.id),
							);
							setTasks((prev) =>
								prev.filter((item) => !ids.has(item.id)),
							);
							clearSelection();
						}}
					>
						<Trash2Icon className="size-3.5" />
						<span>Delete</span>
					</Button>
				),
			}}
		/>
	);
}
