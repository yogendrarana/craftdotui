"use client";

import * as React from "react";
import type { RowData } from "@tanstack/react-table";
import { arrayMove } from "@dnd-kit/sortable";
import { ListFilterIcon, RotateCcwIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import {
	PopoverContent,
	PopoverRoot,
	PopoverTrigger,
} from "@craftdotui/baseui/components/popover";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	DEFAULT_SIMPLE_OPERATOR_BY_VARIANT,
	countActiveFilterRules,
	getOperatorsForColumn,
	hasActiveFilters,
	isFilterGroup,
	useDataTableFilters,
	useOptionalDataTableContext,
	type DataTableColumnMeta,
	type DataTableInstance,
	type FilterGroup,
	type FilterOperator,
	type FilterRule,
	type FilterVariant,
	type JoinOperator,
} from "@craftdotui/craftui/components/data-table";
import {
	FilterGroupNode,
	type FilterGroupNodeProps,
} from "./filter-group-node";
import { getFilterColumnLabel } from "./filter-rule-row";

export { FilterGroupNode, type FilterGroupNodeProps };

/* -------------------------------------------------------------------------- */
/* Pure Recursive AST Manipulation Helpers (exported for unit testing)        */
/* -------------------------------------------------------------------------- */

function generateRuleId(columnId: string): string {
	return `rule-${columnId}-${Math.random().toString(36).slice(2, 9)}`;
}

function generateGroupId(): string {
	return `group-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Creates a default `FilterRule` for a given column and its `DataTableColumnMeta`.
 */
export function createDefaultFilterRule<TData = unknown>(
	columnId: string,
	meta?: DataTableColumnMeta<TData>,
): FilterRule {
	const variant: FilterVariant = meta?.filterVariant ?? "text";
	const allowedOperators = getOperatorsForColumn(
		meta as DataTableColumnMeta | undefined,
	);
	const defaultOperator = DEFAULT_SIMPLE_OPERATOR_BY_VARIANT[variant];
	const operator: FilterOperator = allowedOperators.includes(defaultOperator)
		? defaultOperator
		: (allowedOperators[0] ?? defaultOperator);

	return {
		id: generateRuleId(columnId),
		columnId,
		operator,
		value: variant === "text" ? "" : undefined,
		variant,
	};
}

/**
 * Creates an empty nested `FilterGroup` with a unique ID.
 */
export function createEmptyNestedGroup(
	joinOperator: JoinOperator = "and",
): FilterGroup {
	return {
		id: generateGroupId(),
		joinOperator,
		rules: [],
	};
}

/**
 * Recursively appends a `FilterRule` or nested `FilterGroup` into the group
 * matching `targetGroupId`. Returns the original reference if not found.
 */
export function addNodeToGroup(
	root: FilterGroup,
	targetGroupId: string,
	node: FilterRule | FilterGroup,
): FilterGroup {
	if (root.id === targetGroupId) {
		return {
			...root,
			rules: [...root.rules, node],
		};
	}

	let changed = false;
	const nextRules = root.rules.map((child) => {
		if (!isFilterGroup(child)) return child;
		const updated = addNodeToGroup(child, targetGroupId, node);
		if (updated !== child) changed = true;
		return updated;
	});

	return changed ? { ...root, rules: nextRules } : root;
}

/**
 * Recursively updates a `FilterRule` or `FilterGroup` matching `nodeId` using
 * `updater`. Returns the original reference if not found or unchanged.
 */
export function updateNodeInGroup(
	root: FilterGroup,
	nodeId: string,
	updater: (node: FilterRule | FilterGroup) => FilterRule | FilterGroup,
): FilterGroup {
	if (root.id === nodeId) {
		const updated = updater(root);
		return isFilterGroup(updated) ? updated : root;
	}

	let changed = false;
	const nextRules = root.rules.map((child) => {
		if (child.id === nodeId) {
			const updated = updater(child);
			if (updated !== child) changed = true;
			return updated;
		}
		if (isFilterGroup(child)) {
			const updated = updateNodeInGroup(child, nodeId, updater);
			if (updated !== child) changed = true;
			return updated;
		}
		return child;
	});

	return changed ? { ...root, rules: nextRules } : root;
}

/**
 * Recursively removes a `FilterRule` or nested `FilterGroup` matching `nodeId`
 * from `root`. Returns the original reference if not found.
 */
export function removeNodeFromGroup(
	root: FilterGroup,
	nodeId: string,
): FilterGroup {
	if (root.id === nodeId) return root;

	let changed = false;
	const nextRules: Array<FilterRule | FilterGroup> = [];

	for (const child of root.rules) {
		if (child.id === nodeId) {
			changed = true;
			continue;
		}
		if (isFilterGroup(child)) {
			const updated = removeNodeFromGroup(child, nodeId);
			if (updated !== child) changed = true;
			nextRules.push(updated);
		} else {
			nextRules.push(child);
		}
	}

	return changed ? { ...root, rules: nextRules } : root;
}

/**
 * Recursively reorders direct child nodes (rules or nested groups) inside the
 * group matching `targetGroupId` by moving `activeId` to `overId`'s position.
 */
export function reorderNodesInGroup(
	root: FilterGroup,
	targetGroupId: string,
	activeId: string,
	overId: string,
): FilterGroup {
	if (activeId === overId) return root;

	if (root.id === targetGroupId) {
		const oldIndex = root.rules.findIndex((node) => node.id === activeId);
		const newIndex = root.rules.findIndex((node) => node.id === overId);
		if (oldIndex === -1 || newIndex === -1) return root;
		return {
			...root,
			rules: arrayMove(root.rules, oldIndex, newIndex),
		};
	}

	let changed = false;
	const nextRules = root.rules.map((child) => {
		if (!isFilterGroup(child)) return child;
		const updated = reorderNodesInGroup(
			child,
			targetGroupId,
			activeId,
			overId,
		);
		if (updated !== child) changed = true;
		return updated;
	});

	return changed ? { ...root, rules: nextRules } : root;
}

/**
 * Reorders top-level rules in a `FilterGroup` by moving `activeId` to `overId`'s
 * position while preserving any nested `FilterGroup` nodes intact.
 */
export function reorderFilterRules(
	group: FilterGroup,
	activeId: string,
	overId: string,
): FilterGroup {
	if (activeId === overId) return group;

	const oldIndex = group.rules.findIndex(
		(node) => !isFilterGroup(node) && node.id === activeId,
	);
	const newIndex = group.rules.findIndex(
		(node) => !isFilterGroup(node) && node.id === overId,
	);

	if (oldIndex === -1 || newIndex === -1) return group;

	return {
		...group,
		rules: arrayMove(group.rules, oldIndex, newIndex),
	};
}

/* -------------------------------------------------------------------------- */
/* Human-Readable Filter Expression Formatter                                 */
/* -------------------------------------------------------------------------- */

const EXPRESSION_OPERATOR_LABELS: Record<FilterOperator, string> = {
	eq: "is",
	neq: "is not",
	contains: "contains",
	notContains: "does not contain",
	startsWith: "starts with",
	endsWith: "ends with",
	gt: ">",
	gte: ">=",
	lt: "<",
	lte: "<=",
	between: "between",
	in: "is any of",
	notIn: "is none of",
	isEmpty: "is empty",
	isNotEmpty: "is not empty",
	fuzzy: "matches",
};

function formatScalarValue(value: unknown, variant: FilterVariant): string {
	if (value === undefined || value === null) return "…";
	if (variant === "date" || variant === "dateRange") {
		if (value instanceof Date && !Number.isNaN(value.getTime())) {
			return value.toISOString().slice(0, 10);
		}
		if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
			return value.slice(0, 10);
		}
	}
	return String(value);
}

function formatRuleExpression(
	rule: FilterRule,
	getColumnLabel: (id: string) => string,
): string {
	const columnLabel = getColumnLabel(rule.columnId);
	const operatorLabel = EXPRESSION_OPERATOR_LABELS[rule.operator];

	if (rule.operator === "isEmpty" || rule.operator === "isNotEmpty") {
		return `${columnLabel} ${operatorLabel}`;
	}

	const { value, variant } = rule;

	if (
		value === undefined ||
		value === null ||
		(typeof value === "string" && value.trim() === "") ||
		(Array.isArray(value) && value.length === 0)
	) {
		return `${columnLabel} ${operatorLabel} …`;
	}

	if (rule.operator === "between") {
		const [rawFrom, rawTo] = Array.isArray(value)
			? value
			: typeof value === "object" && value !== null
				? [
						(value as { from?: unknown }).from,
						(value as { to?: unknown }).to,
					]
				: [undefined, undefined];
		return `${columnLabel} ${operatorLabel} ${formatScalarValue(rawFrom, variant)} and ${formatScalarValue(rawTo, variant)}`;
	}

	if (Array.isArray(value)) {
		const formattedItems = value
			.filter((item) => item !== null && item !== undefined)
			.map((item) => formatScalarValue(item, variant))
			.join(", ");
		return `${columnLabel} ${operatorLabel} ${formattedItems || "…"}`;
	}

	return `${columnLabel} ${operatorLabel} ${formatScalarValue(value, variant)}`;
}

/**
 * Formats a `FilterGroup` AST (including arbitrarily nested AND/OR groups) into
 * a human-readable complex expression string, e.g.:
 * `(Status is any of done, in-progress) AND ((Hours >= 10) OR (Priority is any of high))`
 */
export function formatFilterExpression(
	group: FilterGroup,
	getColumnLabel: (id: string) => string = (id) => id,
): string {
	const parts: string[] = [];

	for (const node of group.rules) {
		if (isFilterGroup(node)) {
			const nested = formatFilterExpression(node, getColumnLabel);
			if (nested) {
				parts.push(nested);
			}
		} else {
			parts.push(formatRuleExpression(node, getColumnLabel));
		}
	}

	if (parts.length === 0) return "";
	if (parts.length === 1) return parts[0] ?? "";

	const joinWord = group.joinOperator.toUpperCase();
	return parts.map((part) => `(${part})`).join(` ${joinWord} `);
}

function hasNestedFilterGroups(group: FilterGroup): boolean {
	return group.rules.some((node) => isFilterGroup(node));
}

/* -------------------------------------------------------------------------- */
/* DataTableFilterBuilder                                                     */
/* -------------------------------------------------------------------------- */

export interface DataTableFilterBuilderProps<TData extends RowData = RowData> {
	/** Optional explicit table instance; defaults to `useOptionalDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Optional additional class names for the trigger button. */
	className?: string;
	/** Popover alignment relative to trigger. Defaults to `"end"`. */
	align?: "start" | "center" | "end";
	/** Trigger button label. Defaults to `"Filter"`. */
	label?: string;
	/** Enable recursive nested filter groups UI. Defaults to `false`. */
	allowNestedGroups?: boolean;
	/** Maximum nesting depth for nested filter groups. Defaults to `3`. */
	maxDepth?: number;
	/**
	 * Show the human-readable filter expression preview banner.
	 * Defaults to `true` when nested groups exist.
	 */
	showExpressionPreview?: boolean;
}

export function DataTableFilterBuilder<TData extends RowData = RowData>({
	table: explicitTable,
	className,
	align = "end",
	label = "Filter",
	allowNestedGroups = false,
	maxDepth = 3,
	showExpressionPreview,
}: DataTableFilterBuilderProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"DataTableFilterBuilder must be used within a <DataTableProvider> or given an explicit `table` prop.",
		);
	}

	const { filterGroup, setFilterGroup, resetFilters } =
		useDataTableFilters(table);

	const filterableColumns = table.getAllLeafColumns().filter((col) => {
		const meta = col.columnDef.meta as
			| DataTableColumnMeta<TData>
			| undefined;
		return Boolean(meta?.filterVariant) && col.getCanFilter();
	});

	const columnLabelMap = React.useMemo(() => {
		const map = new Map<string, string>();
		for (const col of filterableColumns) {
			map.set(col.id, getFilterColumnLabel(col));
		}
		return map;
	}, [filterableColumns]);

	if (!table.config.filtering.enabled || filterableColumns.length === 0) {
		return null;
	}

	const activeCount = countActiveFilterRules(filterGroup);
	const hasFilters = hasActiveFilters(filterGroup);
	const hasAnyNodes = filterGroup.rules.length > 0;
	const hasNested = hasNestedFilterGroups(filterGroup);

	const getColumnLabel = (columnId: string) =>
		columnLabelMap.get(columnId) ?? columnId;

	const expression = formatFilterExpression(filterGroup, getColumnLabel);
	const shouldShowPreview =
		expression.length > 0 && (showExpressionPreview ?? hasNested);

	const createStarterRule = (): FilterRule | null => {
		const firstColumn = filterableColumns[0];
		if (!firstColumn) return null;
		const meta = firstColumn.columnDef.meta as
			| DataTableColumnMeta<TData>
			| undefined;
		return createDefaultFilterRule(firstColumn.id, meta);
	};

	const handleAddRule = (targetGroupId: string) => {
		const nextRule = createStarterRule();
		if (!nextRule) return;
		setFilterGroup((prev) => addNodeToGroup(prev, targetGroupId, nextRule));
	};

	const handleAddGroup = (targetGroupId: string) => {
		const starterRule = createStarterRule();
		setFilterGroup((prev) => {
			const newGroup = createEmptyNestedGroup(
				prev.id === targetGroupId && prev.joinOperator === "and"
					? "or"
					: "and",
			);
			const populatedGroup = starterRule
				? { ...newGroup, rules: [starterRule] }
				: newGroup;
			return addNodeToGroup(prev, targetGroupId, populatedGroup);
		});
	};

	const handleGroupJoinOperatorChange = (
		groupId: string,
		nextJoin: JoinOperator,
	) => {
		setFilterGroup((prev) =>
			updateNodeInGroup(prev, groupId, (node) =>
				isFilterGroup(node) && node.joinOperator !== nextJoin
					? { ...node, joinOperator: nextJoin }
					: node,
			),
		);
	};

	const handleUpdateRule = (nextRule: FilterRule) => {
		setFilterGroup((prev) =>
			updateNodeInGroup(prev, nextRule.id, () => nextRule),
		);
	};

	const handleRemoveNode = (nodeId: string) => {
		setFilterGroup((prev) => removeNodeFromGroup(prev, nodeId));
	};

	const handleReorderNodes = (
		targetGroupId: string,
		activeId: string,
		overId: string,
	) => {
		setFilterGroup((prev) =>
			reorderNodesInGroup(prev, targetGroupId, activeId, overId),
		);
	};

	return (
		<PopoverRoot>
			<PopoverTrigger
				render={
					<Button
						type="button"
						variant="outline"
						size="sm"
						data-slot="data-table-filter-builder-trigger"
						className={cn("gap-1.5", className)}
					/>
				}
			>
				<ListFilterIcon className="size-3.5 text-muted-foreground" />
				<span>{label}</span>
				{activeCount > 0 && (
					<Badge
						variant="secondary"
						size="sm"
						className="px-1.5 font-mono text-[11px]"
					>
						{activeCount}
					</Badge>
				)}
			</PopoverTrigger>

			<PopoverContent
				hasArrow={false}
				positionerProps={{
					align,
					sideOffset: 6,
					className: cn(
						"pointer-events-none flex h-auto",
						allowNestedGroups
							? "w-[min(calc(100vw-2rem),46rem)]"
							: "w-[min(calc(100vw-2rem),44rem)]",
						align === "end" && "justify-end",
						align === "center" && "justify-center",
						align === "start" && "justify-start",
					),
				}}
				data-slot="data-table-filter-builder-content"
				className={cn(
					"pointer-events-auto h-auto space-y-0 p-0 transition-[scale,opacity]",
					!hasAnyNodes ? "w-[min(calc(100vw-2rem),22rem)]" : "w-full",
				)}
			>
				<div className="flex flex-col gap-3 pt-4">
					<div className="flex items-center justify-between px-4">
						<h4 className="text-sm font-medium text-foreground">
							Filters
						</h4>
						{activeCount > 0 && (
							<span className="text-xs text-muted-foreground">
								{activeCount} active
							</span>
						)}
					</div>

					{shouldShowPreview && (
						<div className="px-4">
							<div
								data-slot="data-table-filter-expression"
								className="rounded-md border border-border/70 bg-muted/40 px-2.5 py-1.5 font-mono text-[11px] leading-relaxed text-muted-foreground"
							>
								{expression}
							</div>
						</div>
					)}

					<FilterGroupNode
						table={table}
						group={filterGroup}
						depth={0}
						maxDepth={maxDepth}
						allowNestedGroups={allowNestedGroups}
						filterableColumns={filterableColumns}
						onGroupJoinOperatorChange={
							handleGroupJoinOperatorChange
						}
						onAddRule={handleAddRule}
						onAddGroup={handleAddGroup}
						onUpdateRule={handleUpdateRule}
						onRemoveNode={handleRemoveNode}
						onReorderNodes={handleReorderNodes}
						footerEnd={
							(hasFilters || hasAnyNodes) && (
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={resetFilters}
									className="gap-1.5 text-xs"
								>
									<RotateCcwIcon className="size-3.5" />
									Reset filters
								</Button>
							)
						}
					/>
				</div>
			</PopoverContent>
		</PopoverRoot>
	);
}
