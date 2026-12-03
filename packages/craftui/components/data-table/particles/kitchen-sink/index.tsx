"use client";

import * as React from "react";
import {
	CheckCircle2Icon,
	CopyIcon,
	GripVerticalIcon,
	Grid3X3Icon,
	LayersIcon,
	TableIcon,
	Trash2Icon,
} from "lucide-react";
import { Button } from "@craftdotui/baseui/components/button";
import { ContextMenu } from "@craftdotui/baseui/components/context-menu";
import { Menu } from "@craftdotui/baseui/components/menu";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	createDataTableColumnHelper,
	createEmptyFilterGroup,
	DataTable,
	DataTableColumnHeader,
	DataTableGroupingControl,
	DataTableRowActions,
	TABLE_VIEW_STATE_SCHEMA_VERSION,
	type DataTableColumnDef,
	type DataTableComponentOverrides,
	type FilterPreset,
} from "@craftdotui/craftui/components/data-table";
import {
	createCellInteractiveColumnHelper,
	DataTableCellGrid,
	useCellInteractiveTable,
} from "@craftdotui/craftui/components/data-table/addons/cells";
import {
	createDraggableDataTableBody,
	createRowDragColumn,
	DataTableDraggableHeader,
} from "@craftdotui/craftui/components/data-table/addons/dnd";
import { DataTableEditableCell } from "@craftdotui/craftui/components/data-table/addons/editable";
import { DataTableExportMenu } from "@craftdotui/craftui/components/data-table/addons/export";
import { DataTableFilterBuilder } from "@craftdotui/craftui/components/data-table/addons/filter-builder";
import { DataTableSortBuilder } from "@craftdotui/craftui/components/data-table/addons/sort-builder";
import {
	DataTableViewManager,
	type SavedTableView,
} from "@craftdotui/craftui/components/data-table/addons/view-manager";
import { createVirtualDataTableBody } from "@craftdotui/craftui/components/data-table/addons/virtual";

/* -------------------------------------------------------------------------- */
/* Workspace Table Data & Types                                               */
/* -------------------------------------------------------------------------- */

interface WorkspaceItem {
	id: string;
	title: string;
	team: "Platform" | "Design" | "Growth" | "Infra";
	owner: string;
	status: "backlog" | "in-progress" | "review" | "done";
	priority: "low" | "medium" | "high" | "urgent";
	budget: number;
	progress: number;
	billable: boolean;
	dueDate: string;
	notes: string;
}

const INITIAL_WORKSPACE_ITEMS: WorkspaceItem[] = [
	{
		id: "INIT-101",
		title: "TanStack Table v9 Core Architecture",
		team: "Platform",
		owner: "Maya Lin",
		status: "done",
		priority: "urgent",
		budget: 84000,
		progress: 100,
		billable: true,
		dueDate: "2026-11-10",
		notes: "Zero-bloat tree-shakable core with fine-grained selector subscriptions.",
	},
	{
		id: "INIT-102",
		title: "Recursive Nested Filter AST & Builder",
		team: "Platform",
		owner: "Liam Patel",
		status: "done",
		priority: "high",
		budget: 52000,
		progress: 100,
		billable: true,
		dueDate: "2026-11-18",
		notes: "Supports arbitrary AND/OR nesting up to maxDepth with live expression preview.",
	},
	{
		id: "INIT-103",
		title: "Spreadsheet Cell Selection & Spanning",
		team: "Design",
		owner: "Sofia Alvarez",
		status: "in-progress",
		priority: "high",
		budget: 64000,
		progress: 85,
		billable: true,
		dueDate: "2026-11-24",
		notes: "Drag range selection, keyboard navigation, rowSpan/colSpan, and TSV copy.",
	},
	{
		id: "INIT-104",
		title: "Saved Views & Density Persistence",
		team: "Design",
		owner: "Ethan Kim",
		status: "done",
		priority: "medium",
		budget: 38000,
		progress: 100,
		billable: true,
		dueDate: "2026-11-15",
		notes: "LocalStorage views, JSON import/export, column pinning, and row density.",
	},
	{
		id: "INIT-105",
		title: "Virtualized 10k-Row Viewport Engine",
		team: "Infra",
		owner: "Noah Brooks",
		status: "review",
		priority: "high",
		budget: 72000,
		progress: 92,
		billable: true,
		dueDate: "2026-11-28",
		notes: "Semantic CSS grid virtualization with dynamic row height measurement.",
	},
	{
		id: "INIT-106",
		title: "Column & Row Drag-and-Drop Reordering",
		team: "Design",
		owner: "Aria Chen",
		status: "done",
		priority: "medium",
		budget: 41000,
		progress: 100,
		billable: false,
		dueDate: "2026-11-19",
		notes: "Optional @dnd-kit add-on with keyboard and pointer sensors.",
	},
	{
		id: "INIT-107",
		title: "Formula-Safe CSV & JSON Data Export",
		team: "Growth",
		owner: "Lucas Grant",
		status: "done",
		priority: "medium",
		budget: 29000,
		progress: 100,
		billable: true,
		dueDate: "2026-11-12",
		notes: "Sanitizes spreadsheet formula prefixes and supports pluggable Excel adapters.",
	},
	{
		id: "INIT-108",
		title: "Optimistic Inline Cell Editing",
		team: "Platform",
		owner: "Priya Nair",
		status: "in-progress",
		priority: "high",
		budget: 56000,
		progress: 78,
		billable: true,
		dueDate: "2026-12-01",
		notes: "Validation, parsing, async commit, and automatic rollback on error.",
	},
	{
		id: "INIT-109",
		title: "Server-Side Query Serialization",
		team: "Infra",
		owner: "Devon Cole",
		status: "review",
		priority: "urgent",
		budget: 91000,
		progress: 90,
		billable: true,
		dueDate: "2026-11-26",
		notes: "Normalized pagination, multi-sort, and filter AST payloads for APIs.",
	},
	{
		id: "INIT-110",
		title: "Enterprise Audit Log Retention",
		team: "Infra",
		owner: "Hannah Park",
		status: "backlog",
		priority: "medium",
		budget: 48000,
		progress: 25,
		billable: false,
		dueDate: "2026-12-14",
		notes: "Immutable queryable audit records for compliance exports.",
	},
	{
		id: "INIT-111",
		title: "Self-Serve Onboarding Funnel",
		team: "Growth",
		owner: "Mateo Silva",
		status: "in-progress",
		priority: "high",
		budget: 63000,
		progress: 65,
		billable: true,
		dueDate: "2026-12-05",
		notes: "Interactive workspace templates and guided team invites.",
	},
	{
		id: "INIT-112",
		title: "Design Token Contrast Audit",
		team: "Design",
		owner: "Claire Bennett",
		status: "review",
		priority: "low",
		budget: 18500,
		progress: 88,
		billable: false,
		dueDate: "2026-12-02",
		notes: "WCAG AA verification across light and dark semantic surface tokens.",
	},
	{
		id: "INIT-113",
		title: "Multi-Region Edge Cache Invalidation",
		team: "Infra",
		owner: "Omar Farooq",
		status: "in-progress",
		priority: "urgent",
		budget: 110000,
		progress: 60,
		billable: true,
		dueDate: "2026-12-10",
		notes: "Sub-second global purge fanout for dynamic registry artifacts.",
	},
	{
		id: "INIT-114",
		title: "Usage-Based Billing Metering",
		team: "Growth",
		owner: "Zoe Morales",
		status: "backlog",
		priority: "high",
		budget: 74000,
		progress: 15,
		billable: true,
		dueDate: "2026-12-20",
		notes: "Real-time quota tracking and invoice reconciliation.",
	},
	{
		id: "INIT-115",
		title: "CLI Registry Distribution Pipeline",
		team: "Platform",
		owner: "Daniel Wu",
		status: "done",
		priority: "high",
		budget: 45000,
		progress: 100,
		billable: true,
		dueDate: "2026-11-21",
		notes: "Automated shadcn registry build and zero-config consumer installation.",
	},
	{
		id: "INIT-116",
		title: "Executive KPI Summary Reports",
		team: "Growth",
		owner: "Nadia Ross",
		status: "backlog",
		priority: "low",
		budget: 24000,
		progress: 10,
		billable: false,
		dueDate: "2026-12-22",
		notes: "Scheduled weekly digests with grouped team rollups.",
	},
];

const STATUS_BADGE_MAP = {
	backlog: "outline",
	"in-progress": "info",
	review: "warning",
	done: "success",
} as const;

const PRIORITY_BADGE_MAP = {
	low: "outline",
	medium: "secondary",
	high: "warning",
	urgent: "destructive",
} as const;

const WORKSPACE_FILTER_PRESETS: FilterPreset[] = [
	{
		id: "active-high-priority",
		label: "Active High-Priority",
		filters: {
			id: "preset-active-high",
			joinOperator: "and",
			rules: [
				{
					id: "preset-rule-status",
					columnId: "status",
					operator: "in",
					value: ["in-progress", "review"],
					variant: "multiSelect",
				},
				{
					id: "preset-rule-priority",
					columnId: "priority",
					operator: "in",
					value: ["high", "urgent"],
					variant: "select",
				},
			],
		},
	},
	{
		id: "enterprise-budget",
		label: "Budget $50k+",
		filters: {
			id: "preset-budget-50k",
			joinOperator: "and",
			rules: [
				{
					id: "preset-rule-budget",
					columnId: "budget",
					operator: "gte",
					value: 50000,
					variant: "range",
				},
			],
		},
	},
];

const INITIAL_SAVED_VIEWS: SavedTableView[] = [
	{
		id: "view-all",
		name: "All Initiatives",
		isDefault: true,
		state: {
			schemaVersion: TABLE_VIEW_STATE_SCHEMA_VERSION,
			columnVisibility: {},
			columnOrder: [],
			columnPinning: { start: [], end: [] },
			columnSizing: {},
			sorting: [],
			filters: createEmptyFilterGroup("root"),
			globalFilter: "",
			grouping: [],
			density: "default",
			pageSize: 8,
		},
	},
	{
		id: "view-team-rollup",
		name: "Team Rollup (Compact)",
		state: {
			schemaVersion: TABLE_VIEW_STATE_SCHEMA_VERSION,
			columnVisibility: { billable: false },
			columnOrder: [],
			columnPinning: { start: [], end: [] },
			columnSizing: {},
			sorting: [{ id: "budget", desc: true }],
			filters: createEmptyFilterGroup("root"),
			globalFilter: "",
			grouping: ["team"],
			density: "compact",
			pageSize: 15,
		},
	},
];

/* -------------------------------------------------------------------------- */
/* Cell Grid Data & Columns (TanStack Table v9 Cell Selection & Spanning)     */
/* -------------------------------------------------------------------------- */

interface QuarterlyAllocation {
	id: string;
	team: string;
	stream: string;
	q1: number;
	q2: number;
	q3: number;
	q4: number;
	isSummary?: boolean;
}

const QUARTERLY_ALLOCATIONS: QuarterlyAllocation[] = [
	{
		id: "platform-core",
		team: "Platform",
		stream: "Core Table Engine",
		q1: 84,
		q2: 92,
		q3: 105,
		q4: 118,
	},
	{
		id: "platform-plugins",
		team: "Platform",
		stream: "Filter & Sort Builders",
		q1: 52,
		q2: 58,
		q3: 64,
		q4: 70,
	},
	{
		id: "design-tokens",
		team: "Design",
		stream: "Design System & Tokens",
		q1: 38,
		q2: 42,
		q3: 45,
		q4: 50,
	},
	{
		id: "design-interactions",
		team: "Design",
		stream: "Cell Grid & DnD UX",
		q1: 64,
		q2: 71,
		q3: 76,
		q4: 82,
	},
	{
		id: "infra-virtual",
		team: "Infra",
		stream: "Virtualization & Edge",
		q1: 72,
		q2: 85,
		q3: 98,
		q4: 110,
	},
	{
		id: "total",
		team: "Total Allocation (USD $k)",
		stream: "",
		q1: 310,
		q2: 348,
		q3: 388,
		q4: 430,
		isSummary: true,
	},
];

const cellColumnHelper =
	createCellInteractiveColumnHelper<QuarterlyAllocation>();

const cellGridColumns = cellColumnHelper.columns([
	cellColumnHelper.accessor("team", {
		header: "Team",
		spanRows: true,
		spanColumns: ({ row }) => (row.original.isSummary ? 2 : 1),
	}),
	cellColumnHelper.accessor("stream", {
		header: "Workstream",
	}),
	cellColumnHelper.accessor("q1", {
		header: "Q1",
		meta: { align: "right" },
		cell: (info) => (
			<span className="font-mono tabular-nums">${info.getValue()}k</span>
		),
	}),
	cellColumnHelper.accessor("q2", {
		header: "Q2",
		meta: { align: "right" },
		cell: (info) => (
			<span className="font-mono tabular-nums">${info.getValue()}k</span>
		),
	}),
	cellColumnHelper.accessor("q3", {
		header: "Q3",
		meta: { align: "right" },
		cell: (info) => (
			<span className="font-mono tabular-nums">${info.getValue()}k</span>
		),
	}),
	cellColumnHelper.accessor("q4", {
		header: "Q4",
		meta: { align: "right" },
		cell: (info) => (
			<span className="font-mono tabular-nums">${info.getValue()}k</span>
		),
	}),
]);

/* -------------------------------------------------------------------------- */
/* Workspace Table Column Definitions                                         */
/* -------------------------------------------------------------------------- */

const columnHelper = createDataTableColumnHelper<WorkspaceItem>();

const BASE_WORKSPACE_COLUMNS = columnHelper.columns([
	columnHelper.accessor("id", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="ID" />
		),
		size: 115,
		cell: ({ getValue }) => (
			<span className="font-mono text-xs text-muted-foreground">
				{getValue()}
			</span>
		),
		meta: {
			label: "ID",
			filterVariant: "text",
			aggregation: "count",
			editable: false,
		},
	}),
	columnHelper.accessor("title", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Initiative" />
		),
		size: 260,
		cell: ({ cell }) => (
			<DataTableEditableCell
				cell={cell}
				placeholder="Untitled initiative"
				validate={(val) =>
					String(val).trim().length < 3
						? "Title must be at least 3 characters"
						: null
				}
			/>
		),
		meta: {
			label: "Initiative",
			filterVariant: "text",
			placeholder: "Search title...",
			editable: true,
		},
	}),
	columnHelper.accessor("team", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Team" />
		),
		size: 120,
		enableGrouping: true,
		cell: ({ getValue }) => (
			<Badge variant="secondary" size="sm">
				{getValue()}
			</Badge>
		),
		meta: {
			label: "Team",
			filterVariant: "multiSelect",
			options: [
				{ label: "Platform", value: "Platform" },
				{ label: "Design", value: "Design" },
				{ label: "Growth", value: "Growth" },
				{ label: "Infra", value: "Infra" },
			],
		},
	}),
	columnHelper.accessor("owner", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Owner" />
		),
		size: 150,
		cell: ({ cell }) => (
			<DataTableEditableCell
				cell={cell}
				placeholder="Unassigned"
				validate={(val) =>
					String(val).trim().length === 0 ? "Owner is required" : null
				}
			/>
		),
		meta: {
			label: "Owner",
			filterVariant: "text",
			editable: true,
		},
	}),
	columnHelper.accessor("status", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Status" />
		),
		size: 130,
		enableGrouping: true,
		cell: ({ getValue }) => {
			const status = getValue();
			return (
				<Badge variant={STATUS_BADGE_MAP[status]} size="sm">
					{status}
				</Badge>
			);
		},
		meta: {
			label: "Status",
			filterVariant: "multiSelect",
			options: [
				{ label: "Backlog", value: "backlog" },
				{ label: "In Progress", value: "in-progress" },
				{ label: "Review", value: "review" },
				{ label: "Done", value: "done" },
			],
		},
	}),
	columnHelper.accessor("priority", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Priority" />
		),
		size: 115,
		enableGrouping: true,
		cell: ({ getValue }) => {
			const priority = getValue();
			return (
				<Badge variant={PRIORITY_BADGE_MAP[priority]} size="sm">
					{priority}
				</Badge>
			);
		},
		meta: {
			label: "Priority",
			filterVariant: "select",
			options: [
				{ label: "Low", value: "low" },
				{ label: "Medium", value: "medium" },
				{ label: "High", value: "high" },
				{ label: "Urgent", value: "urgent" },
			],
		},
	}),
	columnHelper.accessor("budget", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Budget" />
		),
		size: 145,
		cell: ({ cell }) => (
			<DataTableEditableCell
				cell={cell}
				parse={(raw) => {
					const cleaned = raw.replace(/[$,\s]/g, "");
					const parsed = Number(cleaned);
					if (!Number.isFinite(parsed)) {
						throw new Error("Enter a valid dollar amount");
					}
					return parsed;
				}}
				validate={(val) =>
					val < 0 ? "Budget must be non-negative" : null
				}
				format={(val) => `$${Number(val).toLocaleString("en-US")}`}
			/>
		),
		meta: {
			label: "Budget",
			align: "right",
			filterVariant: "range",
			range: [10000, 120000],
			unit: "USD",
			aggregation: "sum",
			editable: true,
		},
	}),
	columnHelper.accessor("progress", {
		header: ({ column }) => (
			<DataTableColumnHeader column={column} title="Progress" />
		),
		size: 110,
		cell: ({ getValue }) => (
			<span className="font-mono text-xs tabular-nums">
				{getValue()}%
			</span>
		),
		meta: {
			label: "Progress",
			align: "right",
			filterVariant: "number",
			unit: "%",
			aggregation: "avg",
		},
	}),
	columnHelper.accessor("billable", {
		header: "Billable",
		size: 95,
		cell: ({ getValue }) => (getValue() ? "Yes" : "No"),
		meta: {
			label: "Billable",
			filterVariant: "boolean",
		},
	}),
]);

const VirtualBody = createVirtualDataTableBody<WorkspaceItem>({
	estimateRowHeight: 46,
	maxHeight: 440,
	overscan: 8,
});

/* -------------------------------------------------------------------------- */
/* Cell Grid Sub-View                                                         */
/* -------------------------------------------------------------------------- */

function KitchenSinkCellGridView({
	onStatusMessage,
}: {
	onStatusMessage: (msg: string) => void;
}) {
	const table = useCellInteractiveTable({
		data: QUARTERLY_ALLOCATIONS,
		columns: cellGridColumns,
		getRowId: (row) => row.id,
		initialState: {
			cellSelection: [
				{
					anchorRowId: "platform-core",
					anchorColumnId: "q1",
					focusRowId: "platform-plugins",
					focusColumnId: "q3",
				},
			],
		},
	});

	return (
		<div className="space-y-3" data-slot="kitchen-sink-cell-grid">
			<div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
				<Badge variant="outline" size="sm">
					Click / Drag Range
				</Badge>
				<Badge variant="outline" size="sm">
					Shift + Arrows
				</Badge>
				<Badge variant="outline" size="sm">
					Ctrl/Cmd + Click Multi-Range
				</Badge>
				<Badge variant="outline" size="sm">
					Ctrl/Cmd + C (TSV)
				</Badge>
				<Badge variant="outline" size="sm">
					Row & Column Spanning
				</Badge>
			</div>

			<DataTableCellGrid
				table={table}
				onCopy={(_tsv, count) =>
					onStatusMessage(
						`Copied ${count} ${count === 1 ? "cell" : "cells"} as TSV`,
					)
				}
			/>
		</div>
	);
}

/* -------------------------------------------------------------------------- */
/* Kitchen Sink Demo Particle                                                 */
/* -------------------------------------------------------------------------- */

export type KitchenSinkMode = "workspace" | "cells";

export interface DataTableKitchenSinkParticleProps {
	/** Initial active demo mode. Defaults to `"workspace"`. */
	initialMode?: KitchenSinkMode;
}

export function DataTableKitchenSinkParticle({
	initialMode = "workspace",
}: DataTableKitchenSinkParticleProps) {
	const [mode, setMode] = React.useState<KitchenSinkMode>(initialMode);
	const [items, setItems] = React.useState<WorkspaceItem[]>(
		INITIAL_WORKSPACE_ITEMS,
	);
	const [dndEnabled, setDndEnabled] = React.useState(false);
	const [virtualEnabled, setVirtualEnabled] = React.useState(false);
	const [statusMessage, setStatusMessage] = React.useState<string>("");

	const handleToggleDnd = () => {
		setDndEnabled((prev) => {
			const next = !prev;
			if (next) setVirtualEnabled(false);
			return next;
		});
	};

	const handleToggleVirtual = () => {
		setVirtualEnabled((prev) => {
			const next = !prev;
			if (next) setDndEnabled(false);
			return next;
		});
	};

	const updateCell = React.useCallback(
		(rowId: string, columnId: string, value: unknown) => {
			setItems((prev) =>
				prev.map((item) =>
					item.id === rowId ? { ...item, [columnId]: value } : item,
				),
			);
			setStatusMessage(`Updated ${columnId} on ${rowId}`);
		},
		[],
	);

	const handleMarkDone = React.useCallback(
		(ids: string[], clearSelection?: () => void) => {
			const idSet = new Set(ids);
			setItems((prev) =>
				prev.map((item) =>
					idSet.has(item.id)
						? { ...item, status: "done", progress: 100 }
						: item,
				),
			);
			clearSelection?.();
			setStatusMessage(`Marked ${ids.length} initiative(s) as done`);
		},
		[],
	);

	const handleDeleteRows = React.useCallback(
		(ids: string[], clearSelection?: () => void) => {
			const idSet = new Set(ids);
			setItems((prev) => prev.filter((item) => !idSet.has(item.id)));
			clearSelection?.();
			setStatusMessage(`Deleted ${ids.length} initiative(s)`);
		},
		[],
	);

	const columns = React.useMemo<DataTableColumnDef<WorkspaceItem, unknown>[]>(
		() =>
			dndEnabled
				? [
						createRowDragColumn<WorkspaceItem>(),
						...(BASE_WORKSPACE_COLUMNS as DataTableColumnDef<
							WorkspaceItem,
							unknown
						>[]),
					]
				: (BASE_WORKSPACE_COLUMNS as DataTableColumnDef<
						WorkspaceItem,
						unknown
					>[]),
		[dndEnabled],
	);

	const DraggableBody = React.useMemo(
		() =>
			createDraggableDataTableBody<WorkspaceItem>({
				getRowId: (row) => row.id,
				onRowOrderChange: (nextData) => {
					setItems(nextData);
					setStatusMessage("Reordered rows via drag-and-drop");
				},
			}),
		[],
	);

	const componentOverrides = React.useMemo<
		DataTableComponentOverrides<WorkspaceItem> | undefined
	>(() => {
		if (dndEnabled) {
			return {
				header: DataTableDraggableHeader,
				body: DraggableBody,
			};
		}
		if (virtualEnabled) {
			return {
				body: VirtualBody,
			};
		}
		return undefined;
	}, [dndEnabled, virtualEnabled, DraggableBody]);

	return (
		<div
			data-slot="data-table-kitchen-sink"
			className="flex w-full flex-col gap-4"
		>
			{/* Mode Switcher & Optional Add-On Toggles */}
			<div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2">
				<div
					role="tablist"
					aria-label="DataTable showcase modes"
					className="flex flex-wrap items-center gap-1.5"
				>
					<Button
						type="button"
						role="tab"
						aria-selected={mode === "workspace"}
						variant={mode === "workspace" ? "default" : "ghost"}
						size="sm"
						onClick={() => setMode("workspace")}
						className="h-8 gap-1.5"
					>
						<TableIcon className="size-3.5" />
						<span>Full Workspace Table</span>
					</Button>
					<Button
						type="button"
						role="tab"
						aria-selected={mode === "cells"}
						variant={mode === "cells" ? "default" : "ghost"}
						size="sm"
						onClick={() => setMode("cells")}
						className="h-8 gap-1.5"
					>
						<Grid3X3Icon className="size-3.5" />
						<span>Cell Grid (v9 Selection &amp; Spanning)</span>
					</Button>
				</div>

				{mode === "workspace" && (
					<div className="flex flex-wrap items-center gap-1.5">
						<Button
							type="button"
							variant={dndEnabled ? "secondary" : "outline"}
							size="sm"
							aria-pressed={dndEnabled}
							onClick={handleToggleDnd}
							className="h-8 gap-1.5 text-xs"
						>
							<GripVerticalIcon className="size-3.5" />
							<span>Column / Row DnD</span>
						</Button>
						<Button
							type="button"
							variant={virtualEnabled ? "secondary" : "outline"}
							size="sm"
							aria-pressed={virtualEnabled}
							onClick={handleToggleVirtual}
							className="h-8 gap-1.5 text-xs"
						>
							<LayersIcon className="size-3.5" />
							<span>Virtualization</span>
						</Button>
					</div>
				)}
			</div>

			{statusMessage && (
				<div
					role="status"
					className="flex items-center justify-between rounded-md border border-border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground"
				>
					<span>{statusMessage}</span>
					<button
						type="button"
						onClick={() => setStatusMessage("")}
						className="text-foreground underline-offset-2 hover:underline"
					>
						Dismiss
					</button>
				</div>
			)}

			{mode === "workspace" ? (
				<DataTable
					data={items}
					columns={columns}
					getRowId={(row) => row.id}
					enableGlobalSearch={{
						placeholder: "Search initiatives, owners, teams...",
					}}
					enableFiltering={{ presets: WORKSPACE_FILTER_PRESETS }}
					enableSorting={{ multiSort: true }}
					enableGrouping
					enableColumnResizing
					enableColumnPinning
					enableColumnOrdering
					enableRowSelection={{
						mode: "multi",
						enableSelectAll: true,
					}}
					enableRowExpansion
					enableRowPinning
					enablePagination={
						virtualEnabled
							? false
							: {
									pageSize: 8,
									pageSizeOptions: [8, 15, 25],
								}
					}
					initialState={{
						rowPinning: { top: ["INIT-101"], bottom: [] },
					}}
					tableOptions={{
						meta: { updateCell },
					}}
					containerClassName={
						virtualEnabled
							? "max-h-[440px] overflow-auto"
							: undefined
					}
					components={componentOverrides}
					slots={{
						toolbarEnd: (
							<>
								<DataTableFilterBuilder
									allowNestedGroups
									maxDepth={3}
									showExpressionPreview
								/>
								<DataTableSortBuilder />
								<DataTableGroupingControl />
								<DataTableViewManager
									initialViews={INITIAL_SAVED_VIEWS}
									storageKey="craftui-data-table-kitchen-sink-views"
								/>
								<DataTableExportMenu
									filename="workspace-initiatives"
									onExport={({ format, scope }) =>
										setStatusMessage(
											`Exported ${scope} rows as ${format.toUpperCase()}`,
										)
									}
								/>
							</>
						),
						renderSubComponent: ({ row }) => (
							<div className="flex flex-col gap-1.5 text-sm">
								<div className="flex flex-wrap items-center gap-2 font-medium text-foreground">
									<span>
										{row.original.id} — {row.original.title}
									</span>
									<Badge variant="outline" size="sm">
										Due {row.original.dueDate}
									</Badge>
								</div>
								<p className="text-muted-foreground">
									{row.original.notes}
								</p>
								<div className="text-xs text-muted-foreground">
									Team: {row.original.team} · Owner:{" "}
									{row.original.owner} · Budget: $
									{row.original.budget.toLocaleString(
										"en-US",
									)}{" "}
									· Progress: {row.original.progress}%
								</div>
							</div>
						),
						renderBulkActions: ({
							selectedRows,
							clearSelection,
						}) => (
							<>
								<Button
									type="button"
									variant="outline"
									size="xs"
									onClick={() =>
										handleMarkDone(
											selectedRows.map(
												(r) => r.original.id,
											),
											clearSelection,
										)
									}
								>
									<CheckCircle2Icon className="size-3.5" />
									<span>Mark done</span>
								</Button>
								<Button
									type="button"
									variant="destructive"
									size="xs"
									onClick={() =>
										handleDeleteRows(
											selectedRows.map(
												(r) => r.original.id,
											),
											clearSelection,
										)
									}
								>
									<Trash2Icon className="size-3.5" />
									<span>Delete</span>
								</Button>
							</>
						),
						renderRowActions: ({ row }) => (
							<DataTableRowActions row={row}>
								<Menu.Item
									onClick={() =>
										handleMarkDone([row.original.id])
									}
								>
									<CheckCircle2Icon className="size-3.5 text-muted-foreground" />
									<span>Mark as done</span>
								</Menu.Item>
								<Menu.Item
									onClick={() =>
										setStatusMessage(
											`Copied ID ${row.original.id}`,
										)
									}
								>
									<CopyIcon className="size-3.5 text-muted-foreground" />
									<span>Copy ID</span>
								</Menu.Item>
								<Menu.Item
									onClick={() =>
										handleDeleteRows([row.original.id])
									}
								>
									<Trash2Icon className="size-3.5 text-destructive" />
									<span>Delete</span>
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
								<ContextMenu.Item
									onClick={() =>
										handleMarkDone([row.original.id])
									}
								>
									Mark as done
								</ContextMenu.Item>
							</>
						),
					}}
				/>
			) : (
				<KitchenSinkCellGridView onStatusMessage={setStatusMessage} />
			)}
		</div>
	);
}

export default DataTableKitchenSinkParticle;
