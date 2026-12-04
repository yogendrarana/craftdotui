"use client";

import * as React from "react";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	createDataTableColumnHelper,
	DataTable,
} from "@craftdotui/craftui/components/data-table";
import {
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetPanel,
	SheetRoot,
	SheetTitle,
} from "@craftdotui/craftui/components/sheet";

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
	{
		id: "TASK-104",
		title: "Wire right-click context menu",
		owner: "Sofia Alvarez",
		status: "todo",
		priority: "medium",
		estimateHours: 3,
		notes: "Wraps rows in baseui-context-menu when slots.renderRowContextMenu is provided.",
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
	const [selectedTask, setSelectedTask] = React.useState<ProjectTask | null>(
		null,
	);

	return (
		<>
			<DataTable
				data={tasks}
				columns={columns}
				getRowId={(row) => row.id}
				enableGlobalSearch={false}
				enableFiltering={false}
				enablePagination={false}
				enableSorting={false}
				onRowClick={(row) => setSelectedTask(row.original)}
				slots={{
					toolbarStart: (
						<span className="text-xs text-muted-foreground">
							Click any row to open its details in a sheet.
						</span>
					),
				}}
			/>

			<SheetRoot
				open={Boolean(selectedTask)}
				onOpenChange={(open) => {
					if (!open) setSelectedTask(null);
				}}
			>
				<SheetContent side="right">
					{selectedTask && (
						<>
							<SheetHeader className="border-b border-border pb-4">
								<SheetTitle>{selectedTask.title}</SheetTitle>
								<SheetDescription>
									{selectedTask.id} · Assigned to{" "}
									{selectedTask.owner}
								</SheetDescription>
							</SheetHeader>
							<SheetPanel className="gap-4 text-sm">
								<div className="grid grid-cols-2 gap-3">
									<div>
										<div className="text-xs text-muted-foreground">
											Status
										</div>
										<div className="mt-1">
											<Badge
												variant={
													selectedTask.status ===
													"done"
														? "success"
														: selectedTask.status ===
																"in-progress"
															? "secondary"
															: "outline"
												}
												className="border-border"
											>
												{selectedTask.status}
											</Badge>
										</div>
									</div>
									<div>
										<div className="text-xs text-muted-foreground">
											Priority
										</div>
										<div className="mt-1 font-medium capitalize">
											{selectedTask.priority}
										</div>
									</div>
									<div>
										<div className="text-xs text-muted-foreground">
											Estimate
										</div>
										<div className="mt-1 font-mono">
											{selectedTask.estimateHours}h
										</div>
									</div>
									<div>
										<div className="text-xs text-muted-foreground">
											Owner
										</div>
										<div className="mt-1">
											{selectedTask.owner}
										</div>
									</div>
								</div>
								<div>
									<div className="text-xs text-muted-foreground">
										Notes
									</div>
									<p className="mt-1 leading-relaxed text-foreground">
										{selectedTask.notes}
									</p>
								</div>
							</SheetPanel>
						</>
					)}
				</SheetContent>
			</SheetRoot>
		</>
	);
}
