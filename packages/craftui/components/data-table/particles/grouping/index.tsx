"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	createDataTableColumnHelper,
	DataTable,
	DataTableColumnHeader,
	DataTableGroupingControl,
} from "@craftdotui/craftui/components/data-table";

interface ProjectBudget {
	id: string;
	project: string;
	department: "Engineering" | "Design" | "Operations";
	region: "North America" | "Europe" | "APAC";
	status: "active" | "planned" | "completed";
	headcount: number;
	budget: number;
	utilization: number;
}

const BUDGETS: ProjectBudget[] = [
	{
		id: "PRJ-01",
		project: "Core Platform v2",
		department: "Engineering",
		region: "North America",
		status: "active",
		headcount: 12,
		budget: 420000,
		utilization: 88,
	},
	{
		id: "PRJ-02",
		project: "Realtime Sync Engine",
		department: "Engineering",
		region: "Europe",
		status: "active",
		headcount: 8,
		budget: 280000,
		utilization: 92,
	},
	{
		id: "PRJ-03",
		project: "Edge Caching Layer",
		department: "Engineering",
		region: "North America",
		status: "completed",
		headcount: 5,
		budget: 165000,
		utilization: 76,
	},
	{
		id: "PRJ-04",
		project: "Design System Refresh",
		department: "Design",
		region: "Europe",
		status: "active",
		headcount: 6,
		budget: 190000,
		utilization: 84,
	},
	{
		id: "PRJ-05",
		project: "Mobile Onboarding UX",
		department: "Design",
		region: "APAC",
		status: "planned",
		headcount: 4,
		budget: 110000,
		utilization: 65,
	},
	{
		id: "PRJ-06",
		project: "SOC2 Automation",
		department: "Operations",
		region: "North America",
		status: "active",
		headcount: 5,
		budget: 145000,
		utilization: 91,
	},
	{
		id: "PRJ-07",
		project: "Vendor Procurement Hub",
		department: "Operations",
		region: "APAC",
		status: "completed",
		headcount: 3,
		budget: 95000,
		utilization: 78,
	},
];

const STATUS_BADGE = {
	active: "success",
	planned: "info",
	completed: "secondary",
} as const;

const currencyFormatter = new Intl.NumberFormat("en-US", {
	style: "currency",
	currency: "USD",
	maximumFractionDigits: 0,
});

const columnHelper = createDataTableColumnHelper<ProjectBudget>();

const columns = columnHelper.columns([
	columnHelper.accessor("department", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Department" />
		),
		size: 150,
		meta: { label: "Department" },
	}),
	columnHelper.accessor("region", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Region" />
		),
		size: 150,
		meta: { label: "Region" },
	}),
	columnHelper.accessor("project", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Project" />
		),
		size: 220,
		enableGrouping: false,
		meta: {
			label: "Project",
			aggregation: "count",
		},
	}),
	columnHelper.accessor("status", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Status" />
		),
		size: 120,
		cell: ({ getValue }) => {
			const val = getValue();
			return (
				<Badge variant={STATUS_BADGE[val]} size="sm">
					{val}
				</Badge>
			);
		},
		meta: { label: "Status" },
	}),
	columnHelper.accessor("headcount", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Headcount" />
		),
		size: 120,
		enableGrouping: false,
		aggregationFn: "sum",
		meta: {
			label: "Headcount",
			align: "right",
			aggregation: "sum",
		},
	}),
	columnHelper.accessor("budget", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Budget" />
		),
		size: 140,
		enableGrouping: false,
		aggregationFn: "sum",
		cell: ({ getValue }) => currencyFormatter.format(getValue()),
		aggregatedCell: ({ getValue }) => (
			<span className="font-medium">
				{currencyFormatter.format(Number(getValue() ?? 0))}
			</span>
		),
		meta: {
			label: "Budget",
			align: "right",
			aggregation: (rows) => {
				const total = (rows as ProjectBudget[]).reduce(
					(sum, row) => sum + row.budget,
					0,
				);
				return (
					<span className="font-medium">
						{currencyFormatter.format(total)}
					</span>
				);
			},
		},
	}),
	columnHelper.accessor("utilization", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Utilization" />
		),
		size: 130,
		enableGrouping: false,
		aggregationFn: "mean",
		cell: ({ getValue }) => `${Math.round(getValue())}%`,
		aggregatedCell: ({ getValue }) =>
			`${Math.round(Number(getValue() ?? 0))}%`,
		meta: {
			label: "Utilization",
			align: "right",
			aggregation: "avg",
		},
	}),
]);

export default function DataTableGroupingParticle() {
	return (
		<div className="w-full">
			<DataTable
				data={BUDGETS}
				columns={columns}
				enableGrouping={{ defaultGrouped: ["department"] }}
				enableRowExpansion={{ expandAllByDefault: true }}
				enablePagination={false}
				slots={{
					toolbarStart: <DataTableGroupingControl />,
				}}
			/>
		</div>
	);
}
