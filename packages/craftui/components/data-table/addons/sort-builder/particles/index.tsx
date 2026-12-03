"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";
import { DataTableSortBuilder } from "@craftdotui/craftui/components/data-table/addons/sort-builder";

interface Deal {
	id: string;
	company: string;
	stage: "Qualification" | "Proposal" | "Negotiation" | "Won";
	owner: string;
	value: number;
	probability: number;
}

const deals: Deal[] = [
	{
		id: "DL-101",
		company: "Acme Corp",
		stage: "Won",
		owner: "Maya Lin",
		value: 48000,
		probability: 100,
	},
	{
		id: "DL-102",
		company: "Globex Inc",
		stage: "Negotiation",
		owner: "Liam Patel",
		value: 72000,
		probability: 80,
	},
	{
		id: "DL-103",
		company: "Soylent Labs",
		stage: "Proposal",
		owner: "Aria Chen",
		value: 31000,
		probability: 55,
	},
	{
		id: "DL-104",
		company: "Initech",
		stage: "Negotiation",
		owner: "Noah Brooks",
		value: 54000,
		probability: 75,
	},
	{
		id: "DL-105",
		company: "Umbrella Co",
		stage: "Won",
		owner: "Maya Lin",
		value: 96000,
		probability: 100,
	},
	{
		id: "DL-106",
		company: "Stark Industries",
		stage: "Qualification",
		owner: "Aria Chen",
		value: 120000,
		probability: 30,
	},
	{
		id: "DL-107",
		company: "Wayne Enterprises",
		stage: "Proposal",
		owner: "Liam Patel",
		value: 84000,
		probability: 60,
	},
];

const stageVariantMap = {
	Qualification: "secondary",
	Proposal: "info",
	Negotiation: "warning",
	Won: "success",
} as const;

const columnHelper = createDataTableColumnHelper<Deal>();

const columns = columnHelper.columns([
	columnHelper.accessor("company", {
		header: "Company",
		size: 180,
		meta: { label: "Company" },
	}),
	columnHelper.accessor("stage", {
		header: "Stage",
		size: 130,
		meta: { label: "Stage" },
		cell: (info) => {
			const stage = info.getValue();
			return (
				<Badge variant={stageVariantMap[stage]} size="sm">
					{stage}
				</Badge>
			);
		},
	}),
	columnHelper.accessor("owner", {
		header: "Owner",
		size: 140,
		meta: { label: "Owner" },
	}),
	columnHelper.accessor("probability", {
		header: "Win %",
		size: 100,
		meta: { label: "Probability", align: "right" },
		cell: (info) => (
			<span className="font-mono text-muted-foreground">
				{info.getValue()}%
			</span>
		),
	}),
	columnHelper.accessor("value", {
		header: "Deal Value",
		size: 130,
		meta: { label: "Deal Value", align: "right" },
		cell: (info) => (
			<span className="font-mono font-medium">
				${info.getValue().toLocaleString("en-US")}
			</span>
		),
	}),
]);

export default function Particle() {
	return (
		<div className="w-full max-w-4xl">
			<DataTable
				data={deals}
				columns={columns}
				enableSorting={{ multiSort: true }}
				initialState={{
					sorting: [
						{ id: "stage", desc: false },
						{ id: "value", desc: true },
					],
				}}
				slots={{
					toolbarEnd: <DataTableSortBuilder />,
				}}
			/>
		</div>
	);
}
