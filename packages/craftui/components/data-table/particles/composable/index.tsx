"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	DataTableColumnHeader,
	createDataTableColumnHelper,
	useDataTableSelector,
} from "@craftdotui/craftui/components/data-table";

interface Member {
	id: string;
	name: string;
	role: string;
	department: string;
}

const members: Member[] = [
	{
		id: "m1",
		name: "Ada Lovelace",
		role: "Staff Engineer",
		department: "Core",
	},
	{
		id: "m2",
		name: "Grace Hopper",
		role: "Principal Architect",
		department: "Platform",
	},
	{ id: "m3", name: "Alan Turing", role: "Research Lead", department: "AI" },
	{
		id: "m4",
		name: "Margaret Hamilton",
		role: "Director",
		department: "Reliability",
	},
	{
		id: "m5",
		name: "Linus Torvalds",
		role: "Maintainer",
		department: "Systems",
	},
	{
		id: "m6",
		name: "Barbara Liskov",
		role: "Distinguished Engineer",
		department: "Core",
	},
];

const columnHelper = createDataTableColumnHelper<Member>();

const columns = columnHelper.columns([
	columnHelper.accessor("name", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Name" />
		),
		size: 180,
	}),
	columnHelper.accessor("role", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Role" />
		),
		size: 190,
	}),
	columnHelper.accessor("department", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Department" />
		),
		size: 130,
		cell: (info) => (
			<Badge variant="outline" size="sm">
				{info.getValue()}
			</Badge>
		),
	}),
]);

function SortSummaryBadge() {
	const sorting = useDataTableSelector((state) => state.sorting);
	const label =
		sorting.length === 0
			? "Unsorted"
			: sorting
					.map((s) => `${s.id} (${s.desc ? "desc" : "asc"})`)
					.join(", ");

	return (
		<Badge variant="secondary" size="sm">
			Sort: {label}
		</Badge>
	);
}

export default function Particle() {
	return (
		<DataTable.Root
			data={members}
			columns={columns}
			enablePagination={{ pageSize: 3, pageSizeOptions: [3, 6] }}
		>
			<DataTable.Toolbar>
				<DataTable.GlobalSearch />
				<SortSummaryBadge />
			</DataTable.Toolbar>
			<DataTable.Content />
			<DataTable.Pagination />
		</DataTable.Root>
	);
}
