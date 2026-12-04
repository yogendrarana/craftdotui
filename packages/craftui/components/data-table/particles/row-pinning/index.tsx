"use client";

import { PinIcon, PinOffIcon } from "lucide-react";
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

const tasks: ProjectTask[] = [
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
	{
		id: "TASK-105",
		title: "Polish compact & comfortable density",
		owner: "Ethan Kim",
		status: "done",
	},
];

const columnHelper = createDataTableColumnHelper<ProjectTask>();

const columns = columnHelper.columns([
	columnHelper.display({
		id: "pin",
		header: "Pin",
		size: 90,
		meta: { align: "left" },
		cell: ({ row }) => {
			const pinned = row.getIsPinned();
			return (
				<Button
					variant="ghost"
					size="icon-xs"
					aria-label={pinned ? "Unpin row" : "Pin row to top"}
					onClick={() => row.pin(pinned ? false : "top")}
				>
					{pinned ? (
						<PinOffIcon className="size-3.5 text-muted-foreground" />
					) : (
						<PinIcon className="size-3.5 text-muted-foreground" />
					)}
				</Button>
			);
		},
	}),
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
		size: 260,
		cell: (info) => <span className="font-medium">{info.getValue()}</span>,
	}),
	columnHelper.accessor("owner", {
		header: "Owner",
		size: 140,
	}),
	columnHelper.accessor("status", {
		header: "Status",
		size: 120,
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
			enableRowPinning
			initialState={{
				rowPinning: { top: ["TASK-103"], bottom: [] },
			}}
			containerClassName="max-h-64"
		/>
	);
}
