"use client";

import * as React from "react";
import { CopyIcon, Trash2Icon } from "lucide-react";
import { Menu } from "@craftdotui/baseui/components/menu";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	createDataTableColumnHelper,
	DataTable,
	DataTableRowActions,
	SYSTEM_COLUMN_IDS,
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
			enableColumnPinning={{ defaultEnd: [SYSTEM_COLUMN_IDS.ACTIONS] }}
			slots={{
				renderRowActions: ({ row }) => (
					<DataTableRowActions row={row}>
						<Menu.Item
							onClick={() =>
								navigator.clipboard?.writeText(row.original.id)
							}
						>
							<CopyIcon className="size-3.5 text-muted-foreground" />
							<span>Copy ID</span>
						</Menu.Item>
						<Menu.Item
							onClick={() =>
								setTasks((prev) =>
									prev.filter(
										(item) => item.id !== row.original.id,
									),
								)
							}
						>
							<Trash2Icon className="size-3.5 text-destructive" />
							<span>Delete</span>
						</Menu.Item>
					</DataTableRowActions>
				),
			}}
		/>
	);
}
