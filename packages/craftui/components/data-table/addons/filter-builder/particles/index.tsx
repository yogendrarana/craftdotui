"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	createDataTableColumnHelper,
	type FilterGroup,
} from "@craftdotui/craftui/components/data-table";
import { DataTableFilterBuilder } from "@craftdotui/craftui/components/data-table/addons/filter-builder";

interface Deal {
	id: string;
	company: string;
	stage: "Qualified" | "Proposal" | "Won" | "Lost";
	value: number;
	enterprise: boolean;
	closeDate: string;
}

const deals: Deal[] = [
	{
		id: "DL-101",
		company: "Acme Corp",
		stage: "Won",
		value: 48000,
		enterprise: true,
		closeDate: "2026-02-14",
	},
	{
		id: "DL-102",
		company: "Globex Inc",
		stage: "Proposal",
		value: 22500,
		enterprise: false,
		closeDate: "2026-03-04",
	},
	{
		id: "DL-103",
		company: "Initech",
		stage: "Qualified",
		value: 15000,
		enterprise: false,
		closeDate: "2026-03-19",
	},
	{
		id: "DL-104",
		company: "Stark Industries",
		stage: "Won",
		value: 120000,
		enterprise: true,
		closeDate: "2026-01-28",
	},
	{
		id: "DL-105",
		company: "Umbrella Co",
		stage: "Lost",
		value: 31000,
		enterprise: true,
		closeDate: "2026-02-02",
	},
	{
		id: "DL-106",
		company: "Wayne Enterprises",
		stage: "Proposal",
		value: 95000,
		enterprise: true,
		closeDate: "2026-04-10",
	},
];

const INITIAL_NESTED_FILTERS: FilterGroup = {
	id: "root",
	joinOperator: "and",
	rules: [
		{
			id: "rule-stage-active",
			columnId: "stage",
			operator: "in",
			value: ["Won", "Proposal"],
			variant: "select",
		},
		{
			id: "group-high-value-or-enterprise",
			joinOperator: "or",
			rules: [
				{
					id: "rule-value-high",
					columnId: "value",
					operator: "gte",
					value: 50000,
					variant: "number",
				},
				{
					id: "rule-enterprise-true",
					columnId: "enterprise",
					operator: "eq",
					value: true,
					variant: "boolean",
				},
			],
		},
	],
};

const stageVariantMap = {
	Won: "success",
	Proposal: "warning",
	Qualified: "secondary",
	Lost: "destructive",
} as const;

const columnHelper = createDataTableColumnHelper<Deal>();

const columns = columnHelper.columns([
	columnHelper.accessor("company", {
		header: "Company",
		size: 180,
		meta: {
			label: "Company",
			filterVariant: "text",
			placeholder: "Company name...",
		},
	}),
	columnHelper.accessor("stage", {
		header: "Stage",
		size: 130,
		meta: {
			label: "Stage",
			filterVariant: "select",
			options: [
				{ label: "Qualified", value: "Qualified" },
				{ label: "Proposal", value: "Proposal" },
				{ label: "Won", value: "Won" },
				{ label: "Lost", value: "Lost" },
			],
		},
		cell: (info) => {
			const stage = info.getValue();
			return (
				<Badge variant={stageVariantMap[stage]} size="sm">
					{stage}
				</Badge>
			);
		},
	}),
	columnHelper.accessor("value", {
		header: "Value",
		size: 130,
		meta: {
			label: "Value",
			align: "right",
			filterVariant: "number",
			unit: "USD",
		},
		cell: (info) => (
			<span className="font-mono">
				${info.getValue().toLocaleString("en-US")}
			</span>
		),
	}),
	columnHelper.accessor("enterprise", {
		header: "Enterprise",
		size: 110,
		meta: {
			label: "Enterprise",
			filterVariant: "boolean",
		},
		cell: (info) => (info.getValue() ? "Yes" : "No"),
	}),
	columnHelper.accessor("closeDate", {
		header: "Close Date",
		size: 130,
		meta: {
			label: "Close Date",
			filterVariant: "date",
		},
	}),
]);

export default function Particle() {
	return (
		<div className="w-full max-w-4xl">
			<DataTable
				data={deals}
				columns={columns}
				initialState={{ filters: INITIAL_NESTED_FILTERS }}
				enablePagination={{ pageSize: 5, pageSizeOptions: [5, 10] }}
				slots={{
					toolbarEnd: (
						<DataTableFilterBuilder
							allowNestedGroups
							maxDepth={3}
							showExpressionPreview
						/>
					),
				}}
			/>
		</div>
	);
}
