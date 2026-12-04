"use client";

import * as React from "react";
import { Button } from "@craftdotui/baseui/components/button";
import {
	createDataTableColumnHelper,
	DataTable,
} from "@craftdotui/craftui/components/data-table";

interface ProjectTask {
	id: string;
	title: string;
	owner: string;
	status: string;
}

const sampleTasks: ProjectTask[] = [
	{
		id: "TASK-101",
		title: "Implement skeleton loading rows",
		owner: "Maya Lin",
		status: "Done",
	},
	{
		id: "TASK-102",
		title: "Add empty state with custom message",
		owner: "Liam Patel",
		status: "Done",
	},
	{
		id: "TASK-103",
		title: "Wire retry handler for error state",
		owner: "Aria Chen",
		status: "Done",
	},
];

const columnHelper = createDataTableColumnHelper<ProjectTask>();

const columns = columnHelper.columns([
	columnHelper.accessor("id", {
		header: "ID",
		size: 110,
	}),
	columnHelper.accessor("title", {
		header: "Task",
		size: 280,
	}),
	columnHelper.accessor("owner", {
		header: "Owner",
		size: 150,
	}),
	columnHelper.accessor("status", {
		header: "Status",
		size: 120,
	}),
]);

type ViewMode = "ready" | "loading" | "empty" | "error";

export default function Particle() {
	const [mode, setMode] = React.useState<ViewMode>("loading");

	return (
		<DataTable
			data={mode === "empty" ? [] : sampleTasks}
			columns={columns}
			loading={mode === "loading"}
			error={
				mode === "error"
					? new Error("Failed to fetch tasks from the server.")
					: null
			}
			onRetry={() => setMode("ready")}
			enableGlobalSearch={false}
			enableFiltering={false}
			enablePagination={false}
			enableSorting={false}
			slots={{
				toolbarStart: (
					<div className="flex flex-wrap items-center gap-1.5">
						{(["loading", "empty", "error", "ready"] as const).map(
							(nextMode) => (
								<Button
									key={nextMode}
									size="xs"
									variant={
										mode === nextMode
											? "default"
											: "outline"
									}
									onClick={() => setMode(nextMode)}
									className="capitalize"
								>
									{nextMode}
								</Button>
							),
						)}
					</div>
				),
			}}
		/>
	);
}
