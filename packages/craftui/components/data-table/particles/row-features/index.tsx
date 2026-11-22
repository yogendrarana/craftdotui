"use client";

import * as React from "react";
import { CopyIcon, EyeIcon, Trash2Icon } from "lucide-react";
import { Button } from "@craftdotui/baseui/components/button";
import { ContextMenu } from "@craftdotui/baseui/components/context-menu";
import { Menu } from "@craftdotui/baseui/components/menu";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	createDataTableColumnHelper,
	DataTable,
	DataTableColumnHeader,
	DataTableRowActions,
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

const INITIAL_TASKS: ProjectTask[] = [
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
	{
		id: "TASK-104",
		title: "Wire right-click context menu",
		owner: "Sofia Alvarez",
		status: "todo",
		priority: "medium",
		estimateHours: 3,
		notes: "Wraps rows in baseui-context-menu when slots.renderRowContextMenu is provided.",
	},
	{
		id: "TASK-105",
		title: "Polish compact & comfortable density",
		owner: "Ethan Kim",
		status: "done",
		priority: "low",
		estimateHours: 2,
		notes: "Uses data-density attribute on the table container for zero-JS padding switches.",
	},
];

const columnHelper = createDataTableColumnHelper<ProjectTask>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="ID" />
		),
		size: 110,
		meta: { label: "ID", filterVariant: "text" },
	}),
	columnHelper.accessor("title", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Task" />
		),
		size: 260,
		meta: { label: "Task", filterVariant: "text" },
	}),
	columnHelper.accessor("owner", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Owner" />
		),
		size: 150,
		meta: { label: "Owner", filterVariant: "text" },
	}),
	columnHelper.accessor("status", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Status" />
		),
		size: 130,
		cell: ({ getValue }) => {
			const status = getValue();
			return (
				<Badge
					variant={
						status === "done"
							? "secondary"
							: status === "in-progress"
								? "default"
								: "outline"
					}
				>
					{status}
				</Badge>
			);
		},
		meta: { label: "Status", filterVariant: "select" },
	}),
	columnHelper.accessor("estimateHours", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Est. (h)" />
		),
		size: 100,
		meta: {
			label: "Est. (h)",
			align: "right",
			filterVariant: "number",
			aggregation: "sum",
		},
	}),
]);

export function DataTableRowFeaturesDemo() {
	const [tasks, setTasks] = React.useState<ProjectTask[]>(INITIAL_TASKS);
	const [lastAction, setLastAction] = React.useState<string>("");

	const handleDeleteSelected = (
		ids: string[],
		clearSelection: () => void,
	) => {
		setTasks((prev) => prev.filter((item) => !ids.includes(item.id)));
		clearSelection();
		setLastAction(`Deleted ${ids.length} task(s)`);
	};

	return (
		<div className="flex w-full flex-col gap-3">
			{lastAction && (
				<p className="text-xs text-muted-foreground">{lastAction}</p>
			)}
			<DataTable
				data={tasks}
				columns={columns}
				getRowId={(row) => row.id}
				enableRowSelection={{ mode: "multi", enableSelectAll: true }}
				enableRowExpansion
				enableRowPinning
				initialState={{
					rowPinning: { top: ["TASK-101"], bottom: [] },
				}}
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
					renderBulkActions: ({ selectedRows, clearSelection }) => (
						<Button
							variant="destructive"
							size="xs"
							onClick={() =>
								handleDeleteSelected(
									selectedRows.map((r) => r.original.id),
									clearSelection,
								)
							}
						>
							<Trash2Icon className="size-3.5" />
							<span>Delete</span>
						</Button>
					),
					renderRowActions: ({ row }) => (
						<DataTableRowActions row={row}>
							<Menu.Item
								onClick={() =>
									setLastAction(
										`Viewing ${row.original.id}: ${row.original.title}`,
									)
								}
							>
								<EyeIcon className="size-3.5 text-muted-foreground" />
								<span>View details</span>
							</Menu.Item>
							<Menu.Item
								onClick={() =>
									setLastAction(`Copied ${row.original.id}`)
								}
							>
								<CopyIcon className="size-3.5 text-muted-foreground" />
								<span>Copy ID</span>
							</Menu.Item>
						</DataTableRowActions>
					),
					renderRowContextMenu: ({ row }) => (
						<>
							<ContextMenu.Item
								onClick={() => row.toggleExpanded()}
							>
								{row.getIsExpanded()
									? "Collapse details"
									: "Expand details"}
							</ContextMenu.Item>
							<ContextMenu.Item
								onClick={() =>
									row.pin(
										row.getIsPinned() === "top"
											? false
											: "top",
									)
								}
							>
								{row.getIsPinned() === "top"
									? "Unpin row"
									: "Pin to top"}
							</ContextMenu.Item>
						</>
					),
				}}
			/>
		</div>
	);
}

export default DataTableRowFeaturesDemo;
