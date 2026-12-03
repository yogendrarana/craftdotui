"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	createDataTableColumnHelper,
	createEmptyFilterGroup,
} from "@craftdotui/craftui/components/data-table";
import {
	DataTableViewManager,
	createEmptyTableViewState,
	type SavedTableView,
} from "@craftdotui/craftui/components/data-table/addons/view-manager";

interface Deal {
	id: string;
	company: string;
	stage: "Qualification" | "Proposal" | "Negotiation" | "Won";
	owner: string;
	region: "North America" | "EMEA" | "APAC";
	value: number;
	probability: number;
}

const deals: Deal[] = [
	{
		id: "DL-101",
		company: "Acme Corp",
		stage: "Won",
		owner: "Maya Lin",
		region: "North America",
		value: 48000,
		probability: 100,
	},
	{
		id: "DL-102",
		company: "Globex Inc",
		stage: "Negotiation",
		owner: "Liam Patel",
		region: "EMEA",
		value: 72000,
		probability: 80,
	},
	{
		id: "DL-103",
		company: "Soylent Labs",
		stage: "Proposal",
		owner: "Aria Chen",
		region: "APAC",
		value: 31000,
		probability: 55,
	},
	{
		id: "DL-104",
		company: "Initech",
		stage: "Negotiation",
		owner: "Noah Brooks",
		region: "North America",
		value: 54000,
		probability: 75,
	},
	{
		id: "DL-105",
		company: "Umbrella Co",
		stage: "Won",
		owner: "Maya Lin",
		region: "EMEA",
		value: 96000,
		probability: 100,
	},
	{
		id: "DL-106",
		company: "Stark Industries",
		stage: "Qualification",
		owner: "Aria Chen",
		region: "North America",
		value: 120000,
		probability: 30,
	},
	{
		id: "DL-107",
		company: "Wayne Enterprises",
		stage: "Proposal",
		owner: "Liam Patel",
		region: "EMEA",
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
		meta: { label: "Company", filterVariant: "text" },
	}),
	columnHelper.accessor("stage", {
		header: "Stage",
		size: 130,
		meta: { label: "Stage", filterVariant: "select" },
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
		meta: { label: "Owner", filterVariant: "select" },
	}),
	columnHelper.accessor("region", {
		header: "Region",
		size: 140,
		meta: { label: "Region", filterVariant: "select" },
	}),
	columnHelper.accessor("probability", {
		header: "Win %",
		size: 100,
		meta: { label: "Win %", align: "right", filterVariant: "number" },
		cell: (info) => (
			<span className="font-mono text-muted-foreground">
				{info.getValue()}%
			</span>
		),
	}),
	columnHelper.accessor("value", {
		header: "Deal Value",
		size: 130,
		meta: { label: "Deal Value", align: "right", filterVariant: "number" },
		cell: (info) => (
			<span className="font-mono font-medium">
				${info.getValue().toLocaleString("en-US")}
			</span>
		),
	}),
]);

const DEFAULT_VIEWS: SavedTableView[] = [
	{
		id: "all-deals",
		name: "All Deals",
		isDefault: true,
		state: createEmptyTableViewState({
			density: "default",
			pageSize: 10,
			filters: createEmptyFilterGroup(),
		}),
	},
	{
		id: "high-value-won",
		name: "Won Deals",
		state: createEmptyTableViewState({
			density: "compact",
			sorting: [{ id: "value", desc: true }],
			columnPinning: { start: ["company"], end: [] },
			filters: {
				id: "root",
				joinOperator: "and",
				rules: [
					{
						id: "stage-won",
						columnId: "stage",
						operator: "in",
						value: ["Won"],
						variant: "select",
					},
				],
			},
		}),
	},
	{
		id: "compact-executive",
		name: "Executive Compact",
		state: createEmptyTableViewState({
			density: "compact",
			columnVisibility: { region: false, probability: false },
			sorting: [{ id: "value", desc: true }],
		}),
	},
];

export default function Particle() {
	return (
		<div className="w-full max-w-4xl">
			<DataTable
				data={deals}
				columns={columns}
				enableSorting={{ multiSort: true }}
				enableColumnPinning
				enableColumnResizing
				slots={{
					toolbarEnd: (
						<DataTableViewManager initialViews={DEFAULT_VIEWS} />
					),
				}}
			/>
		</div>
	);
}
