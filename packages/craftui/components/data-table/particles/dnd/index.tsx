"use client";

import * as React from "react";
import { RotateCcwIcon } from "lucide-react";
import { Button } from "@craftdotui/baseui/components/button";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";
import {
	DataTableDraggableHeader,
	createDraggableDataTableBody,
	createRowDragColumn,
} from "@craftdotui/craftui/components/data-table/addons/dnd";

interface BacklogTask {
	id: string;
	title: string;
	status: "Backlog" | "In Progress" | "In Review" | "Done";
	priority: "Low" | "Medium" | "High" | "Urgent";
	assignee: string;
	points: number;
}

const INITIAL_TASKS: BacklogTask[] = [
	{
		id: "TSK-101",
		title: "Implement virtualized table body",
		status: "In Progress",
		priority: "Urgent",
		assignee: "Maya Lin",
		points: 8,
	},
	{
		id: "TSK-102",
		title: "Add column & row drag-and-drop add-on",
		status: "In Review",
		priority: "High",
		assignee: "Liam Patel",
		points: 5,
	},
	{
		id: "TSK-103",
		title: "Ship CSV and JSON export utilities",
		status: "Backlog",
		priority: "Medium",
		assignee: "Aria Chen",
		points: 3,
	},
	{
		id: "TSK-104",
		title: "Add inline editable cell primitive",
		status: "Backlog",
		priority: "High",
		assignee: "Noah Brooks",
		points: 5,
	},
	{
		id: "TSK-105",
		title: "Audit keyboard navigation for headers",
		status: "Done",
		priority: "Low",
		assignee: "Maya Lin",
		points: 2,
	},
	{
		id: "TSK-106",
		title: "Document saved view persistence adapters",
		status: "In Progress",
		priority: "Medium",
		assignee: "Aria Chen",
		points: 3,
	},
];

const priorityVariantMap = {
	Low: "secondary",
	Medium: "info",
	High: "warning",
	Urgent: "destructive",
} as const;

const statusVariantMap = {
	Backlog: "secondary",
	"In Progress": "info",
	"In Review": "warning",
	Done: "success",
} as const;

const columnHelper = createDataTableColumnHelper<BacklogTask>();

const columns = columnHelper.columns([
	createRowDragColumn<BacklogTask>(),
	columnHelper.accessor("id", {
		header: "ID",
		size: 100,
		meta: { label: "ID" },
		cell: (info) => (
			<span className="font-mono text-xs text-muted-foreground">
				{info.getValue()}
			</span>
		),
	}),
	columnHelper.accessor("title", {
		header: "Task",
		size: 260,
		meta: { label: "Task" },
		cell: (info) => <span className="font-medium">{info.getValue()}</span>,
	}),
	columnHelper.accessor("status", {
		header: "Status",
		size: 130,
		meta: { label: "Status" },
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
		meta: { label: "Priority" },
		cell: (info) => {
			const priority = info.getValue();
			return (
				<Badge variant={priorityVariantMap[priority]} size="sm">
					{priority}
				</Badge>
			);
		},
	}),
	columnHelper.accessor("assignee", {
		header: "Assignee",
		size: 130,
		meta: { label: "Assignee" },
	}),
	columnHelper.accessor("points", {
		header: "Points",
		size: 90,
		meta: { label: "Points", align: "right" },
		cell: (info) => (
			<span className="font-mono tabular-nums">{info.getValue()}</span>
		),
	}),
]);

export default function Particle() {
	const [tasks, setTasks] = React.useState<BacklogTask[]>(INITIAL_TASKS);
	const [columnOrder, setColumnOrder] = React.useState<string[]>([]);

	const DraggableBody = React.useMemo(
		() =>
			createDraggableDataTableBody<BacklogTask>({
				getRowId: (row) => row.id,
				onRowOrderChange: setTasks,
			}),
		[],
	);

	const handleReset = React.useCallback(() => {
		setTasks(INITIAL_TASKS);
		setColumnOrder([]);
	}, []);

	return (
		<div className="w-full max-w-5xl">
			<DataTable
				data={tasks}
				columns={columns}
				getRowId={(row) => row.id}
				enableSorting={false}
				enablePagination={false}
				state={{ columnOrder }}
				onColumnOrderChange={setColumnOrder}
				components={{
					header: DataTableDraggableHeader,
					body: DraggableBody,
				}}
				slots={{
					toolbarEnd: (
						<Button
							variant="outline"
							size="sm"
							className="h-8 gap-1.5"
							onClick={handleReset}
						>
							<RotateCcwIcon className="size-3.5" />
							<span>Reset order</span>
						</Button>
					),
				}}
			/>
		</div>
	);
}
