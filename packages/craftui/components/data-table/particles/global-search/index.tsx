"use client";

import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DataTable,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";

interface Member {
	id: string;
	name: string;
	email: string;
	role: "Admin" | "Editor" | "Viewer";
	department: string;
}

const members: Member[] = [
	{
		id: "USR-101",
		name: "Maya Lin",
		email: "maya@craftdotui.dev",
		role: "Admin",
		department: "Engineering",
	},
	{
		id: "USR-102",
		name: "Liam Patel",
		email: "liam@craftdotui.dev",
		role: "Editor",
		department: "Design",
	},
	{
		id: "USR-103",
		name: "Aria Chen",
		email: "aria@craftdotui.dev",
		role: "Admin",
		department: "Product",
	},
	{
		id: "USR-104",
		name: "Noah Brooks",
		email: "noah@craftdotui.dev",
		role: "Viewer",
		department: "Operations",
	},
	{
		id: "USR-105",
		name: "Sofia Alvarez",
		email: "sofia@craftdotui.dev",
		role: "Editor",
		department: "Engineering",
	},
];

const columnHelper = createDataTableColumnHelper<Member>();

const columns = columnHelper.columns([
	columnHelper.accessor("name", {
		header: "Name",
		size: 160,
		cell: (info) => <span className="font-medium">{info.getValue()}</span>,
	}),
	columnHelper.accessor("email", {
		header: "Email",
		size: 220,
		cell: (info) => (
			<span className="text-muted-foreground">{info.getValue()}</span>
		),
	}),
	columnHelper.accessor("department", {
		header: "Department",
		size: 140,
	}),
	columnHelper.accessor("role", {
		header: "Role",
		size: 100,
		cell: (info) => (
			<Badge variant="outline" size="sm">
				{info.getValue()}
			</Badge>
		),
	}),
]);

export default function Particle() {
	return (
		<DataTable
			data={members}
			columns={columns}
			enableFiltering={false}
			enablePagination={false}
			enableSorting={false}
			enableGlobalSearch={{
				placeholder: "Search by name, email, or department...",
				debounceMs: 150,
			}}
		/>
	);
}
