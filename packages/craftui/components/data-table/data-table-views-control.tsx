"use client";

import * as React from "react";
import type { RowData } from "@tanstack/react-table";
import {
	CheckIcon,
	PencilIcon,
	PlusIcon,
	RefreshCwIcon,
	RotateCcwIcon,
	Settings2Icon,
	StarIcon,
	Trash2Icon,
	XIcon,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { Input } from "@craftdotui/baseui/components/input";
import {
	PopoverContent,
	PopoverRoot,
	PopoverTrigger,
} from "@craftdotui/baseui/components/popover";
import {
	TooltipContent,
	TooltipProvider,
	TooltipRoot,
	TooltipTrigger,
} from "@craftdotui/baseui/components/tooltip";
import { Badge } from "@craftdotui/craftui/components/badge";
import { useDataTableSelector, useOptionalDataTableContext } from "./context";
import { countActiveFilterRules } from "./filters";
import {
	areViewStatesEqual,
	clearLocalStoragePersistence,
	DEFAULT_VIEWS_STORAGE_KEY,
	loadActiveViewId,
	loadSavedViews,
	persistActiveViewId,
	persistSavedViews,
	createSavedView,
} from "./persistence";
import type { DataTableInstance, SavedTableView } from "./types";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function buildChangeSummary(
	state: ReturnType<DataTableInstance<RowData>["getViewState"]>,
): string[] {
	const parts: string[] = [];

	const hiddenCount = Object.values(state.columnVisibility).filter(
		(visible) => visible === false,
	).length;
	if (hiddenCount > 0) {
		parts.push(`${hiddenCount} hidden`);
	}

	const pinnedCount =
		(state.columnPinning.start?.length ?? 0) +
		(state.columnPinning.end?.length ?? 0);
	if (pinnedCount > 0) {
		parts.push(`${pinnedCount} pinned`);
	}

	if (state.columnOrder.length > 0) {
		parts.push("reordered");
	}

	if (Object.keys(state.columnSizing).length > 0) {
		parts.push("resized");
	}

	if (state.sorting.length > 0) {
		parts.push(`${state.sorting.length} sorted`);
	}

	const filterCount = countActiveFilterRules(state.filters);
	if (filterCount > 0) {
		parts.push(`${filterCount} filtered`);
	}

	if (state.grouping.length > 0) {
		parts.push(`${state.grouping.length} grouped`);
	}

	if (state.density !== "default") {
		parts.push(state.density);
	}

	return parts;
}

/* -------------------------------------------------------------------------- */
/* DataTableViewsControl                                                      */
/* -------------------------------------------------------------------------- */

export interface DataTableViewsControlProps<TData extends RowData = RowData> {
	/** Optional explicit table instance; defaults to `useOptionalDataTableContext()`. */
	table?: DataTableInstance<TData>;
	/** Optional `localStorage` key prefix override. */
	storageKey?: string;
	/** Trigger button label. Defaults to `"Views"`. */
	label?: string;
	/** Popover alignment relative to the trigger. Defaults to `"end"`. */
	align?: "start" | "center" | "end";
	/** Additional class name for the trigger button. */
	className?: string;
}

/**
 * First-class toolbar popover control for saving, switching, updating,
 * deleting, and resetting named table configurations in `localStorage`.
 */
export function DataTableViewsControl<TData extends RowData = RowData>({
	table: explicitTable,
	storageKey: explicitStorageKey,
	label = "Views",
	align = "end",
	className,
}: DataTableViewsControlProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"DataTableViewsControl must be used within a <DataTableProvider> or given an explicit `table` prop.",
		);
	}

	const resolvedStorageKey =
		explicitStorageKey ??
		table.config.views.storageKey ??
		DEFAULT_VIEWS_STORAGE_KEY;
	const defaultViews = table.config.views.defaultViews;

	// Subscribe to reactive slices so dirty-state & summary stay current
	const columnVisibility = useDataTableSelector(
		(state) => state.columnVisibility,
		table,
	);
	const columnOrder = useDataTableSelector(
		(state) => state.columnOrder,
		table,
	);
	const columnPinning = useDataTableSelector(
		(state) => state.columnPinning,
		table,
	);
	const columnSizing = useDataTableSelector(
		(state) => state.columnSizing,
		table,
	);
	const sorting = useDataTableSelector((state) => state.sorting, table);
	const filters = useDataTableSelector((state) => state.filters, table);
	const globalFilter = useDataTableSelector(
		(state) => state.globalFilter,
		table,
	);
	const grouping = useDataTableSelector((state) => state.grouping, table);
	const density = useDataTableSelector((state) => state.density, table);
	const pagination = useDataTableSelector((state) => state.pagination, table);

	// Keep deps used so memo re-evaluates on any view-relevant change
	void columnVisibility;
	void columnOrder;
	void columnPinning;
	void columnSizing;
	void sorting;
	void filters;
	void globalFilter;
	void grouping;
	void density;
	void pagination;

	const currentViewState = table.getViewState();

	const [views, setViews] = React.useState<SavedTableView[]>(defaultViews);
	const [activeViewId, setActiveViewId] = React.useState<string | null>(null);
	const [newViewName, setNewViewName] = React.useState("");
	const [editingViewId, setEditingViewId] = React.useState<string | null>(
		null,
	);
	const [editingName, setEditingName] = React.useState("");

	// Hydrate saved views & activeViewId on client after mount (SSR-safe)
	React.useEffect(() => {
		const storedViews = loadSavedViews(resolvedStorageKey, defaultViews);
		setViews(storedViews);
		const storedActiveId = loadActiveViewId(resolvedStorageKey);
		if (
			storedActiveId &&
			storedViews.some((v) => v.id === storedActiveId)
		) {
			setActiveViewId(storedActiveId);
		} else {
			const defaultView = storedViews.find((v) => v.isDefault);
			setActiveViewId(defaultView?.id ?? null);
		}
	}, [resolvedStorageKey, defaultViews]);

	const activeView = React.useMemo(
		() => views.find((v) => v.id === activeViewId) ?? null,
		[views, activeViewId],
	);

	const isDirty = React.useMemo(() => {
		if (!activeView) return false;
		return !areViewStatesEqual(currentViewState, activeView.state);
	}, [activeView, currentViewState]);

	const changeSummary = React.useMemo(
		() =>
			buildChangeSummary(
				currentViewState as ReturnType<
					DataTableInstance<RowData>["getViewState"]
				>,
			),
		[currentViewState],
	);

	const handleSelectDefault = () => {
		table.resetAll();
		clearLocalStoragePersistence(resolvedStorageKey);
		setActiveViewId(null);
		persistActiveViewId(resolvedStorageKey, null);
	};

	const handleSelectView = (view: SavedTableView) => {
		table.applyViewState(view.state);
		setActiveViewId(view.id);
		persistActiveViewId(resolvedStorageKey, view.id);
	};

	const handleSaveNewView = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		const trimmed = newViewName.trim();
		if (!trimmed) return;

		const created = createSavedView(trimmed, table.getViewState(), {
			existingIds: views.map((v) => v.id),
		});
		const nextViews = [...views, created];
		setViews(nextViews);
		persistSavedViews(resolvedStorageKey, nextViews);
		setActiveViewId(created.id);
		persistActiveViewId(resolvedStorageKey, created.id);
		setNewViewName("");
	};

	const handleUpdateView = (viewId: string) => {
		const snapshot = table.getViewState();
		const now = new Date().toISOString();
		const nextViews = views.map((v) =>
			v.id === viewId ? { ...v, state: snapshot, updatedAt: now } : v,
		);
		setViews(nextViews);
		persistSavedViews(resolvedStorageKey, nextViews);
	};

	const handleStartRename = (view: SavedTableView) => {
		setEditingViewId(view.id);
		setEditingName(view.name);
	};

	const handleCancelRename = () => {
		setEditingViewId(null);
		setEditingName("");
	};

	const handleCommitRename = (viewId: string) => {
		const trimmed = editingName.trim();
		if (!trimmed) return;
		const now = new Date().toISOString();
		const nextViews = views.map((v) =>
			v.id === viewId ? { ...v, name: trimmed, updatedAt: now } : v,
		);
		setViews(nextViews);
		persistSavedViews(resolvedStorageKey, nextViews);
		setEditingViewId(null);
		setEditingName("");
	};

	const handleToggleDefault = (viewId: string) => {
		const nextViews = views.map((v) => ({
			...v,
			isDefault: v.id === viewId ? !v.isDefault : false,
		}));
		setViews(nextViews);
		persistSavedViews(resolvedStorageKey, nextViews);
	};

	const handleDeleteView = (viewId: string) => {
		const nextViews = views.filter((v) => v.id !== viewId);
		setViews(nextViews);
		persistSavedViews(resolvedStorageKey, nextViews);
		if (activeViewId === viewId) {
			setActiveViewId(null);
			persistActiveViewId(resolvedStorageKey, null);
		}
	};

	return (
		<PopoverRoot>
			<PopoverTrigger
				render={
					<Button
						type="button"
						variant="outline"
						size="sm"
						data-slot="data-table-views-control-trigger"
						className={cn("gap-1.5", className)}
					/>
				}
			>
				<Settings2Icon className="size-3.5 text-muted-foreground" />
				<span>{label}</span>
				{activeView && (
					<Badge
						variant="secondary"
						size="sm"
						className="max-w-28 truncate px-1.5 text-[11px]"
					>
						{activeView.name}
					</Badge>
				)}
			</PopoverTrigger>

			<PopoverContent
				hasArrow={false}
				positionerProps={{ align, sideOffset: 6 }}
				data-slot="data-table-views-control-content"
				className="w-80 max-w-[calc(100vw-2rem)] space-y-0 p-0"
			>
				<div className="flex flex-col gap-3 pt-4">
					{/* Header */}
					<div className="flex items-center justify-between gap-2 px-4">
						<h4 className="text-sm font-medium text-foreground">
							Views
						</h4>
						<Button
							type="button"
							variant="ghost"
							size="xs"
							onClick={handleSelectDefault}
							className="h-6 gap-1 px-1.5 text-xs text-muted-foreground hover:text-foreground"
						>
							<RotateCcwIcon className="size-3" />
							<span>Reset</span>
						</Button>
					</div>

					{/* Saved Views List */}
					<TooltipProvider>
						<div className="flex flex-col gap-1 px-4">
							<button
								type="button"
								onClick={handleSelectDefault}
								className={cn(
									"flex w-full cursor-pointer items-center gap-2 py-1 text-left text-xs transition-colors hover:text-foreground",
									activeViewId === null
										? "font-medium text-foreground"
										: "text-muted-foreground",
								)}
							>
								<span className="truncate">
									Default (original)
								</span>
								{activeViewId === null && (
									<span
										aria-hidden="true"
										className="size-1.5 shrink-0 rounded-full bg-emerald-500"
									/>
								)}
							</button>

							{views.map((view) => {
								const isActive = view.id === activeViewId;
								const isEditing = editingViewId === view.id;

								if (isEditing) {
									return (
										<form
											key={view.id}
											onSubmit={(e) => {
												e.preventDefault();
												handleCommitRename(view.id);
											}}
											className="flex items-center gap-1 py-0.5"
										>
											<Input
												size="xs"
												autoFocus
												value={editingName}
												aria-label={`Rename ${view.name}`}
												onChange={(e) =>
													setEditingName(
														e.target.value,
													)
												}
												onKeyDown={(e) => {
													if (e.key === "Escape") {
														e.stopPropagation();
														handleCancelRename();
													}
												}}
												className="flex-1 text-xs"
											/>
											<TooltipRoot>
												<TooltipTrigger
													render={
														<Button
															type="submit"
															variant="ghost"
															size="icon-xs"
															aria-label="Save name"
															disabled={
																editingName.trim()
																	.length ===
																0
															}
															className="size-6 shrink-0 text-foreground"
														>
															<CheckIcon className="size-3" />
														</Button>
													}
												/>
												<TooltipContent>
													Save name
												</TooltipContent>
											</TooltipRoot>
											<TooltipRoot>
												<TooltipTrigger
													render={
														<Button
															type="button"
															variant="ghost"
															size="icon-xs"
															aria-label="Cancel rename"
															onClick={
																handleCancelRename
															}
															className="size-6 shrink-0 text-muted-foreground hover:text-foreground"
														>
															<XIcon className="size-3" />
														</Button>
													}
												/>
												<TooltipContent>
													Cancel
												</TooltipContent>
											</TooltipRoot>
										</form>
									);
								}

								return (
									<div
										key={view.id}
										data-slot="data-table-views-control-item"
										data-active={isActive ? "" : undefined}
										className="flex items-center justify-between gap-1 py-0.5 text-xs"
									>
										<button
											type="button"
											onClick={() =>
												handleSelectView(view)
											}
											className={cn(
												"flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left transition-colors hover:text-foreground",
												isActive
													? "font-medium text-foreground"
													: "text-muted-foreground",
											)}
										>
											<span className="truncate">
												{view.name}
											</span>
											{isActive && (
												<span
													aria-hidden="true"
													className="size-1.5 shrink-0 rounded-full bg-emerald-500"
												/>
											)}
										</button>

										<div className="flex shrink-0 items-center gap-0.5">
											<TooltipRoot>
												<TooltipTrigger
													render={
														<Button
															type="button"
															variant="ghost"
															size="icon-xs"
															aria-label={
																view.isDefault
																	? `Unset ${view.name} as default`
																	: `Set ${view.name} as default`
															}
															onClick={() =>
																handleToggleDefault(
																	view.id,
																)
															}
															className={cn(
																"size-6",
																view.isDefault
																	? "text-amber-500"
																	: "text-muted-foreground",
															)}
														>
															<StarIcon
																className={cn(
																	"size-3",
																	view.isDefault &&
																		"fill-current",
																)}
															/>
														</Button>
													}
												/>
												<TooltipContent>
													{view.isDefault
														? "Default on load"
														: "Set as default"}
												</TooltipContent>
											</TooltipRoot>

											<TooltipRoot>
												<TooltipTrigger
													render={
														<Button
															type="button"
															variant="ghost"
															size="icon-xs"
															aria-label={`Rename ${view.name}`}
															onClick={() =>
																handleStartRename(
																	view,
																)
															}
															className="size-6 text-muted-foreground hover:text-foreground"
														>
															<PencilIcon className="size-3" />
														</Button>
													}
												/>
												<TooltipContent>
													Rename view
												</TooltipContent>
											</TooltipRoot>

											<TooltipRoot>
												<TooltipTrigger
													render={
														<Button
															type="button"
															variant="ghost"
															size="icon-xs"
															aria-label={`Update ${view.name}`}
															onClick={() =>
																handleUpdateView(
																	view.id,
																)
															}
															className="size-6 text-muted-foreground hover:text-foreground"
														>
															<RefreshCwIcon className="size-3" />
														</Button>
													}
												/>
												<TooltipContent>
													Overwrite with current state
												</TooltipContent>
											</TooltipRoot>

											<TooltipRoot>
												<TooltipTrigger
													render={
														<Button
															type="button"
															variant="ghost"
															size="icon-xs"
															aria-label={`Delete ${view.name}`}
															onClick={() =>
																handleDeleteView(
																	view.id,
																)
															}
															className="size-6 text-muted-foreground hover:text-destructive"
														>
															<Trash2Icon className="size-3" />
														</Button>
													}
												/>
												<TooltipContent>
													Delete view
												</TooltipContent>
											</TooltipRoot>
										</div>
									</div>
								);
							})}
						</div>
					</TooltipProvider>

					{/* Active Changes Summary & Quick Update */}
					{(changeSummary.length > 0 || isDirty) && (
						<div className="flex flex-col gap-2 border-t border-border px-4 pt-3">
							{changeSummary.length > 0 && (
								<p className="text-[11px] text-muted-foreground">
									Active: {changeSummary.join(" · ")}
								</p>
							)}
							{isDirty && activeView && (
								<Button
									type="button"
									variant="outline"
									size="xs"
									onClick={() =>
										handleUpdateView(activeView.id)
									}
									className="w-full gap-1.5 text-xs"
								>
									<RefreshCwIcon className="size-3" />
									<span className="truncate">
										Update &ldquo;{activeView.name}&rdquo;
									</span>
								</Button>
							)}
						</div>
					)}

					{/* Save Current View Form */}
					<form
						onSubmit={handleSaveNewView}
						className="flex items-center gap-2 border-t border-border px-4 py-3"
					>
						<Input
							size="sm"
							value={newViewName}
							onChange={(event) =>
								setNewViewName(event.target.value)
							}
							placeholder="Save view as..."
							aria-label="New view name"
							className="flex-1 text-xs"
						/>
						<Button
							type="submit"
							size="sm"
							variant="default"
							disabled={newViewName.trim().length === 0}
							className="gap-1 text-xs"
						>
							<PlusIcon className="size-3.5" />
							<span>Save</span>
						</Button>
					</form>
				</div>
			</PopoverContent>
		</PopoverRoot>
	);
}
