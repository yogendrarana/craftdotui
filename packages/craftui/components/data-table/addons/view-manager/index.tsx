"use client";

import * as React from "react";
import type { Column, RowData } from "@tanstack/react-table";
import {
	ArrowLeftToLineIcon,
	ArrowRightToLineIcon,
	CheckIcon,
	ChevronDownIcon,
	ChevronUpIcon,
	CopyIcon,
	DownloadIcon,
	EyeIcon,
	EyeOffIcon,
	PinOffIcon,
	PlusIcon,
	RefreshCwIcon,
	RotateCcwIcon,
	SlidersHorizontalIcon,
	StarIcon,
	Trash2Icon,
	UploadIcon,
} from "lucide-react";
import { cn } from "cn";
import { Button } from "@craftdotui/baseui/components/button";
import { Input } from "@craftdotui/baseui/components/input";
import { Separator } from "@craftdotui/baseui/components/separator";
import { Switch } from "@craftdotui/baseui/components/switch";
import { Badge } from "@craftdotui/craftui/components/badge";
import {
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetPanel,
	SheetRoot,
	SheetTitle,
	SheetTrigger,
} from "@craftdotui/craftui/components/sheet";
import {
	countActiveFilterRules,
	serializeTableViewState,
	useDataTableSelector,
	useOptionalDataTableContext,
	type DataTableColumnMeta,
	type DataTableDensity,
	type DataTableFeatures,
} from "@craftdotui/craftui/components/data-table";
import {
	createSavedView,
	parseSavedViewJson,
	useLocalStorageViews,
} from "./persistence-adapters";
import type { DataTableViewManagerProps, SavedTableView } from "./types";

/* -------------------------------------------------------------------------- */
/* Internal Helpers                                                           */
/* -------------------------------------------------------------------------- */

const DENSITY_OPTIONS: ReadonlyArray<{
	value: DataTableDensity;
	label: string;
}> = [
	{ value: "compact", label: "Compact" },
	{ value: "default", label: "Default" },
	{ value: "comfortable", label: "Comfortable" },
];

function getColumnLabel<TData extends RowData>(
	column: Column<DataTableFeatures, TData, unknown>,
): string {
	const meta = column.columnDef.meta as
		| DataTableColumnMeta<TData>
		| undefined;
	if (meta?.label) return meta.label;
	if (typeof column.columnDef.header === "string") {
		return column.columnDef.header;
	}
	return column.id;
}

/* -------------------------------------------------------------------------- */
/* DataTableViewManager                                                       */
/* -------------------------------------------------------------------------- */

export function DataTableViewManager<TData extends RowData = RowData>({
	table: explicitTable,
	views: controlledViews,
	activeViewId: controlledActiveViewId,
	defaultViewId,
	onSelectView,
	onSaveView,
	onUpdateView,
	onDeleteView,
	onSetDefaultView,
	initialViews = [],
	storageKey,
	allowImportExport = true,
	triggerLabel = "View",
	className,
	contentClassName,
}: DataTableViewManagerProps<TData>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const table = explicitTable ?? contextTable;

	if (!table) {
		throw new Error(
			"DataTableViewManager must be used within a <DataTableProvider> or <DataTable>, or given an explicit `table` prop.",
		);
	}

	const isViewsControlled = controlledViews !== undefined;
	const localViewsState = useLocalStorageViews(storageKey, initialViews);

	const views = isViewsControlled ? controlledViews : localViewsState.views;
	const activeViewId =
		controlledActiveViewId !== undefined
			? controlledActiveViewId
			: localViewsState.activeViewId;

	const resolvedDefaultViewId =
		defaultViewId !== undefined
			? defaultViewId
			: (views.find((view) => view.isDefault)?.id ?? null);

	const activeView = React.useMemo(
		() => views.find((view) => view.id === activeViewId) ?? null,
		[views, activeViewId],
	);

	// Fine-grained reactive subscriptions
	const density = useDataTableSelector((state) => state.density, table);
	const sorting = useDataTableSelector((state) => state.sorting, table);
	const filters = useDataTableSelector((state) => state.filters, table);
	const grouping = useDataTableSelector((state) => state.grouping, table);
	const columnVisibility = useDataTableSelector(
		(state) => state.columnVisibility,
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

	// Local UI state for forms and import/export
	const [newViewName, setNewViewName] = React.useState("");
	const [showImportExport, setShowImportExport] = React.useState(false);
	const [jsonPayload, setJsonPayload] = React.useState("");
	const [jsonError, setJsonError] = React.useState<string | null>(null);
	const [copiedJson, setCopiedJson] = React.useState(false);

	const activeFilterCount = React.useMemo(
		() => countActiveFilterRules(filters),
		[filters],
	);
	const hasAnySizing = Object.keys(columnSizing).length > 0;
	const hasActiveState =
		activeFilterCount > 0 || sorting.length > 0 || grouping.length > 0;

	const hideableColumns = React.useMemo(() => {
		// Read columnVisibility & columnPinning so this list stays synced on state changes
		void columnVisibility;
		void columnPinning;
		return table
			.getAllLeafColumns()
			.filter((column) => column.getCanHide());
	}, [table, columnVisibility, columnPinning]);

	/* View Handlers */
	const handleSelectView = React.useCallback(
		(view: SavedTableView) => {
			table.applyViewState(view.state);
			if (controlledActiveViewId === undefined) {
				localViewsState.setActiveViewId(view.id);
			}
			onSelectView?.(view);
		},
		[table, controlledActiveViewId, localViewsState, onSelectView],
	);

	const handleSaveView = React.useCallback(
		(event: React.FormEvent<HTMLFormElement>) => {
			event.preventDefault();
			const trimmed = newViewName.trim();
			if (!trimmed) return;

			const snapshot = table.getViewState();
			if (isViewsControlled) {
				const created = createSavedView(trimmed, snapshot);
				onSaveView?.(created);
			} else {
				const created = localViewsState.saveView(trimmed, snapshot);
				if (created) {
					onSaveView?.(created);
				}
			}
			setNewViewName("");
		},
		[newViewName, table, isViewsControlled, onSaveView, localViewsState],
	);

	const handleUpdateView = React.useCallback(
		(view: SavedTableView) => {
			const snapshot = table.getViewState();
			if (isViewsControlled) {
				onUpdateView?.({
					...view,
					state: snapshot,
					updatedAt: new Date().toISOString(),
				});
			} else {
				const updated = localViewsState.updateView(view.id, snapshot);
				if (updated) {
					onUpdateView?.(updated);
				}
			}
		},
		[table, isViewsControlled, onUpdateView, localViewsState],
	);

	const handleDeleteView = React.useCallback(
		(viewId: string) => {
			if (!isViewsControlled) {
				localViewsState.deleteView(viewId);
			}
			onDeleteView?.(viewId);
		},
		[isViewsControlled, localViewsState, onDeleteView],
	);

	const handleToggleDefaultView = React.useCallback(
		(viewId: string) => {
			const nextDefaultId =
				resolvedDefaultViewId === viewId ? null : viewId;
			if (!isViewsControlled) {
				localViewsState.setDefaultView(nextDefaultId);
			}
			onSetDefaultView?.(nextDefaultId);
		},
		[
			resolvedDefaultViewId,
			isViewsControlled,
			localViewsState,
			onSetDefaultView,
		],
	);

	/* Import / Export Handlers */
	const handleExportJson = React.useCallback(() => {
		const serialized = serializeTableViewState(table.getViewState());
		setJsonPayload(serialized);
		setJsonError(null);

		if (
			typeof navigator !== "undefined" &&
			navigator.clipboard &&
			typeof navigator.clipboard.writeText === "function"
		) {
			void navigator.clipboard.writeText(serialized).then(
				() => {
					setCopiedJson(true);
					setTimeout(() => setCopiedJson(false), 1800);
				},
				() => {
					// Clipboard access denied; payload is still shown in textarea
				},
			);
		}
	}, [table]);

	const handleImportJson = React.useCallback(() => {
		const { state, error } = parseSavedViewJson(jsonPayload);
		if (error || !state) {
			setJsonError(error ?? "Invalid view JSON.");
			return;
		}
		setJsonError(null);
		table.applyViewState(state);
		if (controlledActiveViewId === undefined) {
			localViewsState.setActiveViewId(null);
		}
		onSelectView?.(null);
	}, [
		jsonPayload,
		table,
		controlledActiveViewId,
		localViewsState,
		onSelectView,
	]);

	/* Column Bulk Handlers */
	const handleShowAllColumns = React.useCallback(() => {
		table.toggleAllColumnsVisible(true);
	}, [table]);

	const handleHideAllColumns = React.useCallback(() => {
		const nextVisibility: Record<string, boolean> = {
			...table.state.columnVisibility,
		};
		for (const column of hideableColumns) {
			nextVisibility[column.id] = false;
		}
		table.setColumnVisibility(nextVisibility);
	}, [table, hideableColumns]);

	const handleResetWidths = React.useCallback(() => {
		table.resetColumnSizing();
	}, [table]);

	const handleResetAll = React.useCallback(() => {
		table.resetAll();
		if (controlledActiveViewId === undefined) {
			localViewsState.setActiveViewId(null);
		}
		onSelectView?.(null);
	}, [table, controlledActiveViewId, localViewsState, onSelectView]);

	return (
		<SheetRoot>
			<SheetTrigger
				render={
					<Button
						variant="outline"
						size="sm"
						data-slot="data-table-view-manager-trigger"
						className={cn("h-8 gap-1.5", className)}
					/>
				}
			>
				<SlidersHorizontalIcon className="size-3.5 text-muted-foreground" />
				<span>{triggerLabel}</span>
				{activeView && (
					<Badge
						variant="secondary"
						size="sm"
						data-slot="data-table-view-manager-active-view"
						className="max-w-28 truncate px-1.5 text-[11px]"
					>
						{activeView.name}
					</Badge>
				)}
			</SheetTrigger>

			<SheetContent
				side="right"
				data-slot="data-table-view-manager-content"
				className={cn("w-full max-w-md", contentClassName)}
			>
				<SheetHeader className="border-b border-border pb-4">
					<SheetTitle>Manage View</SheetTitle>
					<SheetDescription>
						Customize saved views, row density, and column layout.
					</SheetDescription>
				</SheetHeader>

				<SheetPanel className="gap-5">
					{/* ---------------------------------------------------------------- */}
					{/* Saved Views Section                                              */}
					{/* ---------------------------------------------------------------- */}
					<section
						aria-label="Saved views"
						data-slot="data-table-view-manager-saved-views"
						className="space-y-3"
					>
						<div className="flex items-center justify-between gap-2">
							<h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
								Saved Views
							</h3>
							{allowImportExport && (
								<Button
									variant="ghost"
									size="xs"
									className="h-6 gap-1 px-1.5 text-xs text-muted-foreground"
									onClick={() =>
										setShowImportExport((prev) => !prev)
									}
									aria-expanded={showImportExport}
								>
									<span>Import / Export</span>
									{showImportExport ? (
										<ChevronUpIcon className="size-3.5" />
									) : (
										<ChevronDownIcon className="size-3.5" />
									)}
								</Button>
							)}
						</div>

						{views.length === 0 ? (
							<div className="rounded-md border border-dashed border-border px-3 py-3 text-center text-xs text-muted-foreground">
								No saved views yet. Save the current layout
								below.
							</div>
						) : (
							<ul className="m-0 flex list-none flex-col gap-1.5 p-0">
								{views.map((view) => {
									const isActive = view.id === activeViewId;
									const isDefault =
										view.id === resolvedDefaultViewId;

									return (
										<li
											key={view.id}
											data-slot="data-table-view-manager-view-item"
											data-active={
												isActive ? "" : undefined
											}
											className={cn(
												"flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-sm transition-colors",
												isActive
													? "border-primary/40 bg-accent/60"
													: "border-border bg-background hover:bg-muted/50",
											)}
										>
											<button
												type="button"
												onClick={() =>
													handleSelectView(view)
												}
												className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left focus-visible:outline-none"
											>
												<span className="truncate font-medium">
													{view.name}
												</span>
												{isDefault && (
													<Badge
														variant="secondary"
														size="sm"
														className="h-4 px-1 text-[10px]"
													>
														Default
													</Badge>
												)}
											</button>

											<div className="flex shrink-0 items-center gap-0.5">
												<Button
													variant="ghost"
													size="icon-xs"
													aria-label={
														isDefault
															? `Unset ${view.name} as default view`
															: `Set ${view.name} as default view`
													}
													title={
														isDefault
															? "Unset default"
															: "Set as default"
													}
													className={cn(
														"size-7",
														isDefault
															? "text-amber-500"
															: "text-muted-foreground",
													)}
													onClick={() =>
														handleToggleDefaultView(
															view.id,
														)
													}
												>
													<StarIcon
														className={cn(
															"size-3.5",
															isDefault &&
																"fill-current",
														)}
													/>
												</Button>

												<Button
													variant="ghost"
													size="icon-xs"
													aria-label={`Update ${view.name} with current view`}
													title="Update view with current state"
													className="size-7 text-muted-foreground hover:text-foreground"
													onClick={() =>
														handleUpdateView(view)
													}
												>
													<RefreshCwIcon className="size-3.5" />
												</Button>

												<Button
													variant="ghost"
													size="icon-xs"
													aria-label={`Delete ${view.name}`}
													title="Delete view"
													className="size-7 text-muted-foreground hover:text-destructive"
													onClick={() =>
														handleDeleteView(
															view.id,
														)
													}
												>
													<Trash2Icon className="size-3.5" />
												</Button>
											</div>
										</li>
									);
								})}
							</ul>
						)}

						{/* Inline Save Current View Form */}
						<form
							onSubmit={handleSaveView}
							className="flex items-center gap-2"
						>
							<Input
								size="sm"
								value={newViewName}
								onChange={(event) =>
									setNewViewName(event.target.value)
								}
								placeholder="Save current view as..."
								aria-label="New view name"
								className="flex-1"
							/>
							<Button
								type="submit"
								size="sm"
								variant="secondary"
								disabled={newViewName.trim().length === 0}
								className="h-8 gap-1 px-2.5 text-xs"
							>
								<PlusIcon className="size-3.5" />
								<span>Save</span>
							</Button>
						</form>

						{/* Import / Export JSON Panel */}
						{allowImportExport && showImportExport && (
							<div
								data-slot="data-table-view-manager-import-export"
								className="space-y-2 rounded-md border border-border bg-muted/30 p-2.5"
							>
								<div className="flex items-center justify-between gap-2">
									<span className="text-xs font-medium text-muted-foreground">
										View State JSON
									</span>
									<Button
										variant="outline"
										size="xs"
										className="h-6 gap-1 px-2 text-xs"
										onClick={handleExportJson}
									>
										{copiedJson ? (
											<>
												<CheckIcon className="size-3" />
												<span>Copied</span>
											</>
										) : (
											<>
												<CopyIcon className="size-3" />
												<span>Export JSON</span>
											</>
										)}
									</Button>
								</div>

								<textarea
									value={jsonPayload}
									onChange={(event) => {
										setJsonPayload(event.target.value);
										if (jsonError) setJsonError(null);
									}}
									rows={4}
									placeholder='{"schemaVersion":1,"density":"compact",...}'
									aria-label="View state JSON payload"
									className="w-full resize-y rounded-md border border-border bg-background p-2 font-mono text-xs text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-ring/20"
								/>

								{jsonError && (
									<p
										role="alert"
										className="text-xs text-destructive"
									>
										{jsonError}
									</p>
								)}

								<div className="flex items-center justify-end gap-2">
									<Button
										variant="outline"
										size="xs"
										className="h-7 gap-1 text-xs"
										onClick={handleExportJson}
									>
										<DownloadIcon className="size-3" />
										<span>Load Current</span>
									</Button>
									<Button
										variant="default"
										size="xs"
										className="h-7 gap-1 text-xs"
										disabled={
											jsonPayload.trim().length === 0
										}
										onClick={handleImportJson}
									>
										<UploadIcon className="size-3" />
										<span>Apply JSON</span>
									</Button>
								</div>
							</div>
						)}
					</section>

					<Separator className="my-0" />

					{/* ---------------------------------------------------------------- */}
					{/* Row Density Section                                              */}
					{/* ---------------------------------------------------------------- */}
					<section
						aria-label="Row density"
						data-slot="data-table-view-manager-density"
						className="space-y-2.5"
					>
						<h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
							Row Density
						</h3>
						<div className="grid grid-cols-3 gap-1.5">
							{DENSITY_OPTIONS.map((option) => {
								const isSelected = density === option.value;
								return (
									<Button
										key={option.value}
										variant={
											isSelected ? "default" : "outline"
										}
										size="xs"
										aria-pressed={isSelected}
										className="h-8 text-xs"
										onClick={() =>
											table.setDensity(option.value)
										}
									>
										{option.label}
									</Button>
								);
							})}
						</div>
					</section>

					<Separator className="my-0" />

					{/* ---------------------------------------------------------------- */}
					{/* Columns Section                                                  */}
					{/* ---------------------------------------------------------------- */}
					<section
						aria-label="Columns"
						data-slot="data-table-view-manager-columns"
						className="space-y-3"
					>
						<div className="flex flex-wrap items-center justify-between gap-2">
							<h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
								Columns
							</h3>
							<div className="flex items-center gap-1">
								<Button
									variant="ghost"
									size="xs"
									className="h-6 gap-1 px-1.5 text-xs"
									onClick={handleShowAllColumns}
								>
									<EyeIcon className="size-3" />
									<span>Show All</span>
								</Button>
								<Button
									variant="ghost"
									size="xs"
									className="h-6 gap-1 px-1.5 text-xs"
									onClick={handleHideAllColumns}
								>
									<EyeOffIcon className="size-3" />
									<span>Hide All</span>
								</Button>
								{table.config.columnResizing.enabled && (
									<Button
										variant="ghost"
										size="xs"
										disabled={!hasAnySizing}
										className="h-6 gap-1 px-1.5 text-xs"
										onClick={handleResetWidths}
									>
										<RotateCcwIcon className="size-3" />
										<span>Reset Widths</span>
									</Button>
								)}
							</div>
						</div>

						{hideableColumns.length === 0 ? (
							<div className="rounded-md border border-dashed border-border px-3 py-3 text-center text-xs text-muted-foreground">
								No configurable columns available.
							</div>
						) : (
							<ul className="m-0 flex list-none flex-col gap-1.5 p-0">
								{hideableColumns.map((column) => {
									const label = getColumnLabel(column);
									const isVisible = column.getIsVisible();
									const pinned = column.getIsPinned();
									const canPin =
										table.config.columnPinning.enabled &&
										column.getCanPin();

									return (
										<li
											key={column.id}
											data-slot="data-table-view-manager-column-item"
											className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-background px-2.5 py-1.5"
										>
											<span className="min-w-0 flex-1 truncate text-sm">
												{label}
											</span>

											<div className="flex shrink-0 items-center gap-1">
												{canPin && (
													<div className="flex items-center gap-0.5 pr-1">
														<Button
															variant={
																pinned ===
																"start"
																	? "secondary"
																	: "ghost"
															}
															size="icon-xs"
															aria-label={`Pin ${label} to start`}
															aria-pressed={
																pinned ===
																"start"
															}
															title="Pin to start"
															className="size-6"
															onClick={() =>
																column.pin(
																	pinned ===
																		"start"
																		? false
																		: "start",
																)
															}
														>
															<ArrowLeftToLineIcon className="size-3" />
														</Button>

														<Button
															variant={
																pinned === "end"
																	? "secondary"
																	: "ghost"
															}
															size="icon-xs"
															aria-label={`Pin ${label} to end`}
															aria-pressed={
																pinned === "end"
															}
															title="Pin to end"
															className="size-6"
															onClick={() =>
																column.pin(
																	pinned ===
																		"end"
																		? false
																		: "end",
																)
															}
														>
															<ArrowRightToLineIcon className="size-3" />
														</Button>

														{pinned !== false && (
															<Button
																variant="ghost"
																size="icon-xs"
																aria-label={`Unpin ${label}`}
																title="Unpin column"
																className="size-6 text-muted-foreground"
																onClick={() =>
																	column.pin(
																		false,
																	)
																}
															>
																<PinOffIcon className="size-3" />
															</Button>
														)}
													</div>
												)}

												<Switch
													checked={isVisible}
													aria-label={`Toggle ${label} visibility`}
													onCheckedChange={(
														checked,
													) =>
														column.toggleVisibility(
															Boolean(checked),
														)
													}
												/>
											</div>
										</li>
									);
								})}
							</ul>
						)}
					</section>

					<Separator className="my-0" />

					{/* ---------------------------------------------------------------- */}
					{/* Active State Summary                                             */}
					{/* ---------------------------------------------------------------- */}
					<section
						aria-label="Active state summary"
						data-slot="data-table-view-manager-summary"
						className="space-y-3"
					>
						<div className="flex items-center justify-between gap-2">
							<h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
								Active State
							</h3>
							<Button
								variant="ghost"
								size="xs"
								disabled={!hasActiveState && !hasAnySizing}
								className="h-6 gap-1 px-1.5 text-xs text-muted-foreground hover:text-foreground"
								onClick={handleResetAll}
							>
								<RotateCcwIcon className="size-3" />
								<span>Reset All</span>
							</Button>
						</div>

						<div className="grid grid-cols-3 gap-2">
							<div className="rounded-md border border-border bg-muted/30 px-2.5 py-2 text-center">
								<div className="font-mono text-sm font-semibold">
									{activeFilterCount}
								</div>
								<div className="text-[11px] text-muted-foreground">
									Filters
								</div>
							</div>
							<div className="rounded-md border border-border bg-muted/30 px-2.5 py-2 text-center">
								<div className="font-mono text-sm font-semibold">
									{sorting.length}
								</div>
								<div className="text-[11px] text-muted-foreground">
									Sorting
								</div>
							</div>
							<div className="rounded-md border border-border bg-muted/30 px-2.5 py-2 text-center">
								<div className="font-mono text-sm font-semibold">
									{grouping.length}
								</div>
								<div className="text-[11px] text-muted-foreground">
									Grouping
								</div>
							</div>
						</div>
					</section>
				</SheetPanel>
			</SheetContent>
		</SheetRoot>
	);
}

/* -------------------------------------------------------------------------- */
/* Re-exports                                                                 */
/* -------------------------------------------------------------------------- */

export {
	createEmptyTableViewState,
	createLocalStoragePersistenceAdapter,
	createSavedView,
	createUrlPersistenceAdapter,
	deleteSavedViewFromList,
	parseSavedViewJson,
	parseStoredViewsList,
	setDefaultSavedViewInList,
	updateSavedViewInList,
	useLocalStorageTableState,
	useLocalStorageViews,
} from "./persistence-adapters";

export type {
	DataTableViewManagerProps,
	SavedTableView,
	UseLocalStorageViewsResult,
} from "./types";
