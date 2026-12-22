"use client";

import type * as React from "react";
import type { Column, RowData } from "@tanstack/react-table";
import { DragDropProvider, type DragDropEventHandlers } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import { RestrictToVerticalAxis } from "@dnd-kit/abstract/modifiers";
import {
	FolderPlusIcon,
	GripVerticalIcon,
	PlusIcon,
	Trash2Icon,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import {
	isFilterGroup,
	type DataTableFeatures,
	type DataTableInstance,
	type FilterGroup,
	type FilterRule,
	type JoinOperator,
} from "@craftdotui/craftui/components/data-table";
import { FilterRuleRow } from "./filter-rule-row";

/* -------------------------------------------------------------------------- */
/* Per-Group AND / OR Toggle                                                  */
/* -------------------------------------------------------------------------- */

function JoinOperatorToggle({
	value,
	onChange,
	ariaLabel = "Group join operator",
}: {
	value: JoinOperator;
	onChange: (next: JoinOperator) => void;
	ariaLabel?: string;
}) {
	return (
		<fieldset
			aria-label={ariaLabel}
			data-slot="data-table-filter-join-toggle"
			className="inline-flex items-center rounded-md border border-border bg-background p-0.5"
		>
			<button
				type="button"
				aria-pressed={value === "and"}
				onClick={() => onChange("and")}
				className={cn(
					"rounded-sm px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide transition-colors",
					value === "and"
						? "bg-primary text-primary-foreground"
						: "text-muted-foreground hover:text-foreground",
				)}
			>
				AND
			</button>
			<button
				type="button"
				aria-pressed={value === "or"}
				onClick={() => onChange("or")}
				className={cn(
					"rounded-sm px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide transition-colors",
					value === "or"
						? "bg-primary text-primary-foreground"
						: "text-muted-foreground hover:text-foreground",
				)}
			>
				OR
			</button>
		</fieldset>
	);
}

/* -------------------------------------------------------------------------- */
/* Recursive FilterGroupNode                                                  */
/* -------------------------------------------------------------------------- */

export interface FilterGroupNodeProps<TData extends RowData> {
	table: DataTableInstance<TData>;
	group: FilterGroup;
	depth: number;
	maxDepth: number;
	allowNestedGroups: boolean;
	index?: number;
	parentJoinOperator?: JoinOperator;
	filterableColumns: Column<DataTableFeatures, TData, unknown>[];
	onGroupJoinOperatorChange: (groupId: string, next: JoinOperator) => void;
	onAddRule: (groupId: string) => void;
	onAddGroup: (groupId: string) => void;
	onUpdateRule: (rule: FilterRule) => void;
	onRemoveNode: (nodeId: string) => void;
	onReorderNodes: (groupId: string, activeId: string, overId: string) => void;
	footerEnd?: React.ReactNode;
}

export function FilterGroupNode<TData extends RowData>({
	table,
	group,
	depth,
	maxDepth,
	allowNestedGroups,
	index,
	parentJoinOperator,
	filterableColumns,
	onGroupJoinOperatorChange,
	onAddRule,
	onAddGroup,
	onUpdateRule,
	onRemoveNode,
	onReorderNodes,
	footerEnd,
}: FilterGroupNodeProps<TData>) {
	const isRoot = depth === 0;
	const canAddNestedGroup = allowNestedGroups && depth < maxDepth;

	const { ref, handleRef, isDragging } = useSortable({
		id: group.id,
		index: index ?? 0,
		disabled: isRoot,
		modifiers: [RestrictToVerticalAxis],
	});

	const handleDragEnd: NonNullable<DragDropEventHandlers["onDragEnd"]> = (
		event,
	) => {
		if (event.canceled) return;
		const { source, target } = event.operation;
		if (!source) return;

		let targetId: string | undefined;
		if (isSortable(source) && source.initialIndex !== source.index) {
			targetId = group.rules[source.index]?.id;
		} else if (target && source.id !== target.id) {
			targetId = String(target.id);
		}

		if (!targetId || String(source.id) === targetId) return;
		onReorderNodes(group.id, String(source.id), targetId);
	};

	const showRootJoinToggle =
		isRoot &&
		allowNestedGroups &&
		group.rules.some((n) => isFilterGroup(n));

	return (
		<div
			ref={isRoot ? undefined : ref}
			data-slot="data-table-filter-group"
			data-depth={depth}
			data-dragging={isDragging ? "" : undefined}
			className={cn(
				"flex flex-col",
				isRoot
					? "gap-3"
					: "gap-2.5 rounded-md border border-border/80 border-l-2 border-l-primary/40 bg-muted/25 p-3",
				isDragging && "z-10 bg-popover opacity-70 shadow-sm",
			)}
		>
			{/* Group header: shown for nested groups or root with multiple items */}
			{(!isRoot || showRootJoinToggle) && (
				<div
					className={cn(
						"flex items-center justify-between gap-2",
						isRoot && "px-4",
					)}
				>
					<div className="flex items-center gap-2">
						{!isRoot && index !== undefined && (
							<span className="text-xs font-medium text-muted-foreground">
								{index === 0
									? "Where"
									: (parentJoinOperator ?? "and")}
							</span>
						)}
						<span className="text-xs font-medium text-muted-foreground">
							{isRoot ? "Match" : "Group"}
						</span>
						<JoinOperatorToggle
							value={group.joinOperator}
							onChange={(next) =>
								onGroupJoinOperatorChange(group.id, next)
							}
							ariaLabel={
								isRoot
									? "Root group join operator"
									: `Nested group join operator (depth ${depth})`
							}
						/>
					</div>

					{!isRoot && (
						<div className="flex items-center gap-0.5">
							<Button
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label="Remove group"
								onClick={() => onRemoveNode(group.id)}
								className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
							>
								<Trash2Icon className="size-3.5" />
							</Button>
							<Button
								ref={handleRef}
								type="button"
								variant="ghost"
								size="icon-sm"
								aria-label="Reorder group"
								className="size-7 shrink-0 cursor-grab text-muted-foreground hover:text-foreground active:cursor-grabbing"
							>
								<GripVerticalIcon className="size-3.5" />
							</Button>
						</div>
					)}
				</div>
			)}

			{/* Rules & nested groups */}
			{group.rules.length === 0 ? (
				<p
					className={cn(
						"rounded-md text-sm text-muted-foreground",
						isRoot && "px-4",
					)}
				>
					{isRoot
						? allowNestedGroups
							? "No filters applied. Add a filter or group to refine your results."
							: "No filters applied. Add a filter to refine your results."
						: "Empty group. Add a filter to this group."}
				</p>
			) : (
				<DragDropProvider onDragEnd={handleDragEnd}>
					<div
						className={cn(
							"flex flex-col gap-2.5",
							isRoot && "max-h-80 overflow-y-auto px-4 py-1",
						)}
					>
						{group.rules.map((node, childIndex) =>
							isFilterGroup(node) ? (
								<FilterGroupNode
									key={node.id}
									table={table}
									group={node}
									depth={depth + 1}
									maxDepth={maxDepth}
									allowNestedGroups={allowNestedGroups}
									index={childIndex}
									parentJoinOperator={group.joinOperator}
									filterableColumns={filterableColumns}
									onGroupJoinOperatorChange={
										onGroupJoinOperatorChange
									}
									onAddRule={onAddRule}
									onAddGroup={onAddGroup}
									onUpdateRule={onUpdateRule}
									onRemoveNode={onRemoveNode}
									onReorderNodes={onReorderNodes}
								/>
							) : (
								<FilterRuleRow
									key={node.id}
									table={table}
									rule={node}
									index={childIndex}
									joinOperator={group.joinOperator}
									filterableColumns={filterableColumns}
									onJoinOperatorChange={(next) =>
										onGroupJoinOperatorChange(
											group.id,
											next,
										)
									}
									onUpdateRule={onUpdateRule}
									onRemoveRule={onRemoveNode}
								/>
							),
						)}
					</div>
				</DragDropProvider>
			)}

			{/* Group footer actions */}
			<div
				className={cn(
					"flex items-center gap-2",
					isRoot ? "border-t border-border px-4 py-3" : "pt-0.5",
				)}
			>
				<Button
					type="button"
					variant={isRoot ? "default" : "outline"}
					size="sm"
					onClick={() => onAddRule(group.id)}
					className="gap-1.5 text-xs"
				>
					<PlusIcon className="size-3.5" />
					Add filter
				</Button>

				{canAddNestedGroup && (
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => onAddGroup(group.id)}
						className="gap-1.5 text-xs"
					>
						<FolderPlusIcon className="size-3.5" />
						Add group
					</Button>
				)}

				{footerEnd}
			</div>
		</div>
	);
}
