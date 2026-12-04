"use client";

import * as React from "react";
import { cn } from "cn";
import { AlertCircle, Check, Loader2, X } from "lucide-react";
import type { Cell, RowData } from "@tanstack/react-table";
import { Button } from "@craftdotui/baseui/components/button";
import {
	useOptionalDataTableContext,
	type DataTableFeatures,
	type DataTableInstance,
} from "@craftdotui/craftui/components/data-table";
import { Editable } from "@craftdotui/craftui/components/editable";

/* -------------------------------------------------------------------------- */
/* Pure Commit Helper (Validation, Parsing, Sync/Async Update & Rollback)     */
/* -------------------------------------------------------------------------- */

export interface CommitCellEditParams<TData, TValue> {
	/** Current committed value before the edit. */
	currentValue: TValue;
	/** Next raw string (from text input) or typed value (from custom editor). */
	nextValue: string | TValue;
	/** Original row data passed to `validate`. */
	row: TData;
	/** TanStack Table row ID. */
	rowId: string;
	/** TanStack Table column ID. */
	columnId: string;
	/** Optional parser converting raw string input into `TValue`. */
	parse?: (raw: string) => TValue;
	/** Optional validator returning an error message string when invalid. */
	validate?: (value: TValue, row: TData) => string | null | undefined;
	/** Sync or async cell mutation callback (`onUpdate` or `table.options.meta.updateCell`). */
	updateCell?: (
		rowId: string,
		columnId: string,
		value: TValue,
	) => void | Promise<void>;
	/** Optional hook invoked synchronously right before `updateCell` for optimistic UI updates. */
	onOptimisticUpdate?: (value: TValue) => void;
}

export type CommitCellEditResult<TValue> =
	| { ok: true; value: TValue }
	| { ok: false; error: string };

/**
 * Pure async helper that parses, validates, optimistically notifies, and
 * commits an inline cell edit via sync or async `updateCell`.
 *
 * Returns `{ ok: true, value }` on success or `{ ok: false, error }` on
 * parse failure, validation failure, or rejected update so callers can roll
 * back optimistic state cleanly.
 */
export async function commitCellEdit<TData, TValue>({
	currentValue,
	nextValue,
	row,
	rowId,
	columnId,
	parse,
	validate,
	updateCell,
	onOptimisticUpdate,
}: CommitCellEditParams<TData, TValue>): Promise<CommitCellEditResult<TValue>> {
	let parsedValue: TValue;
	if (parse && typeof nextValue === "string") {
		try {
			parsedValue = parse(nextValue);
		} catch (err) {
			return {
				ok: false,
				error:
					err instanceof Error && err.message
						? err.message
						: "Invalid value",
			};
		}
	} else {
		parsedValue = nextValue as TValue;
	}

	if (validate) {
		try {
			const validationError = validate(parsedValue, row);
			if (
				typeof validationError === "string" &&
				validationError.length > 0
			) {
				return { ok: false, error: validationError };
			}
		} catch (err) {
			return {
				ok: false,
				error:
					err instanceof Error && err.message
						? err.message
						: "Validation failed",
			};
		}
	}

	if (Object.is(parsedValue, currentValue)) {
		return { ok: true, value: parsedValue };
	}

	onOptimisticUpdate?.(parsedValue);

	if (updateCell) {
		try {
			await updateCell(rowId, columnId, parsedValue);
		} catch (err) {
			return {
				ok: false,
				error:
					err instanceof Error && err.message
						? err.message
						: "Failed to update cell",
			};
		}
	}

	return { ok: true, value: parsedValue };
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function toEditableString(value: unknown): string {
	if (value === null || value === undefined) {
		return "";
	}
	return String(value);
}

/* -------------------------------------------------------------------------- */
/* DataTableEditableCell                                                      */
/* -------------------------------------------------------------------------- */

export interface DataTableCellEditorContext<TValue> {
	/** Current displayed value (reflects optimistic state while pending). */
	value: TValue;
	/** Current string draft value for text-based custom editors. */
	draftValue: string;
	/** Update the string draft value. */
	setDraftValue: (next: string) => void;
	/** Whether the cell is currently in edit mode. */
	isEditing: boolean;
	/** Whether an async `updateCell` / `onUpdate` call is in flight. */
	isPending: boolean;
	/** Current validation or mutation error message, if any. */
	error: string | null;
	/** Commit a new value (runs parse -> validate -> optimistic update -> updateCell). */
	commit: (nextValue: string | TValue) => Promise<void>;
	/** Cancel editing and discard unsaved draft changes. */
	cancel: () => void;
}

export interface DataTableEditableCellProps<
	TData extends RowData,
	TValue = unknown,
> {
	/** TanStack Table v9 cell instance. */
	cell: Cell<DataTableFeatures, TData, TValue>;
	/** Optional explicit table instance when used outside `<DataTableProvider>`. */
	table?: DataTableInstance<TData>;
	/** Optional validator returning an error message string when invalid. */
	validate?: (value: TValue, row: TData) => string | null | undefined;
	/** Optional parser converting raw input strings into `TValue`. */
	parse?: (raw: string) => TValue;
	/** Optional formatter for read-only / preview display. */
	format?: (value: TValue) => string;
	/** Optional cell update handler (overrides `table.options.meta.updateCell`). */
	onUpdate?: (
		rowId: string,
		columnId: string,
		value: TValue,
	) => void | Promise<void>;
	/** Optional custom editor renderer (e.g., select, number, date). */
	renderEditor?: (ctx: DataTableCellEditorContext<TValue>) => React.ReactNode;
	/** How edit mode is activated from preview. Defaults to `"click"`. */
	activationMode?: "click" | "dblclick";
	/** Placeholder displayed when the cell value is empty. */
	placeholder?: string;
	/** Show inline Submit / Cancel icon buttons while editing. Defaults to `true`. */
	showActions?: boolean;
	/** Additional CSS classes for the cell wrapper. */
	className?: string;
}

export function DataTableEditableCell<TData extends RowData, TValue = unknown>({
	cell,
	table,
	validate,
	parse,
	format,
	onUpdate,
	renderEditor,
	activationMode = "click",
	placeholder,
	showActions = true,
	className,
}: DataTableEditableCellProps<TData, TValue>) {
	const contextTable = useOptionalDataTableContext<TData>();
	const resolvedTable = table ?? contextTable;

	const columnMeta = cell.column.columnDef.meta;
	const isReadOnly = columnMeta?.editable === false;
	const columnLabel = columnMeta?.label ?? cell.column.id;
	const align = columnMeta?.align;
	const alignTextClass =
		align === "right"
			? "text-right"
			: align === "center"
				? "text-center"
				: "text-left";
	const alignJustifyClass =
		align === "right"
			? "justify-end"
			: align === "center"
				? "justify-center"
				: "justify-start";

	const serverValue = cell.getValue();

	const [optimisticState, setOptimisticState] = React.useState<{
		active: boolean;
		value: TValue;
	}>({
		active: false,
		value: serverValue,
	});
	const [isEditing, setIsEditing] = React.useState(false);
	const [isPending, setIsPending] = React.useState(false);
	const [error, setError] = React.useState<string | null>(null);

	const displayValue = optimisticState.active
		? optimisticState.value
		: serverValue;

	const rawStringValue = toEditableString(displayValue);
	const [draftValue, setDraftValue] = React.useState(rawStringValue);

	const requestIdRef = React.useRef(0);

	// Sync optimistic state when authoritative row data changes
	React.useEffect(() => {
		setOptimisticState({ active: false, value: serverValue });
	}, [serverValue]);

	// Keep draft synchronized when not actively editing
	React.useEffect(() => {
		if (!isEditing) {
			setDraftValue(rawStringValue);
		}
	}, [isEditing, rawStringValue]);

	const resolvedUpdateCell = React.useMemo(() => {
		if (onUpdate) {
			return onUpdate;
		}
		const metaUpdateCell = resolvedTable?.options.meta?.updateCell;
		if (!metaUpdateCell) {
			return undefined;
		}
		return (rowId: string, columnId: string, value: TValue) =>
			metaUpdateCell(rowId, columnId, value) as void | Promise<void>;
	}, [onUpdate, resolvedTable]);

	const formattedDisplay = format
		? format(displayValue)
		: toEditableString(displayValue);
	const isEmpty = formattedDisplay.length === 0;

	const handleCancel = React.useCallback(() => {
		setDraftValue(toEditableString(displayValue));
		setError(null);
		setIsEditing(false);
	}, [displayValue]);

	const handleCommit = React.useCallback(
		async (nextValue: string | TValue) => {
			if (isReadOnly) return;

			const previousValue = displayValue;
			const requestId = ++requestIdRef.current;

			setError(null);

			let optimisticApplied = false;
			const result = await commitCellEdit<TData, TValue>({
				currentValue: previousValue,
				nextValue,
				row: cell.row.original,
				rowId: cell.row.id,
				columnId: cell.column.id,
				parse,
				validate,
				updateCell: resolvedUpdateCell,
				onOptimisticUpdate: (optimisticVal) => {
					optimisticApplied = true;
					setOptimisticState({ active: true, value: optimisticVal });
					setIsPending(true);
				},
			});

			if (requestId !== requestIdRef.current) {
				return;
			}

			setIsPending(false);

			if (!result.ok) {
				if (optimisticApplied) {
					setOptimisticState({ active: false, value: previousValue });
				}
				setError(result.error);
				return;
			}

			setIsEditing(false);
			setError(null);
		},
		[
			isReadOnly,
			displayValue,
			cell.row.original,
			cell.row.id,
			cell.column.id,
			parse,
			validate,
			resolvedUpdateCell,
		],
	);

	// Respect `column.columnDef.meta?.editable === false`
	if (isReadOnly) {
		return (
			<span
				data-slot="data-table-editable-cell"
				data-readonly=""
				className={cn(
					"-mx-2 inline-flex min-h-7 w-[calc(100%+1rem)] min-w-0 items-center truncate px-2 text-sm text-foreground",
					alignJustifyClass,
					alignTextClass,
					isEmpty && "text-muted-foreground",
					className,
				)}
			>
				{isEmpty ? (placeholder ?? "") : formattedDisplay}
			</span>
		);
	}

	const startCustomEditing = () => {
		if (isPending) return;
		setDraftValue(rawStringValue);
		setError(null);
		setIsEditing(true);
	};

	return (
		<div
			data-slot="data-table-editable-cell"
			data-row-click-ignore="true"
			data-editing={isEditing ? "" : undefined}
			data-pending={isPending ? "" : undefined}
			data-invalid={error ? "" : undefined}
			aria-busy={isPending || undefined}
			className={cn("-mx-2 w-[calc(100%+1rem)] min-w-0", className)}
		>
			{renderEditor ? (
				isEditing ? (
					<div
						data-slot="data-table-editable-custom-editor"
						className="flex min-w-0 items-center gap-1"
					>
						{renderEditor({
							value: displayValue,
							draftValue,
							setDraftValue,
							isEditing,
							isPending,
							error,
							commit: handleCommit,
							cancel: handleCancel,
						})}
					</div>
				) : (
					<button
						type="button"
						disabled={isPending}
						aria-label={`Edit ${columnLabel}`}
						data-slot="data-table-editable-preview"
						data-placeholder-shown={isEmpty ? "" : undefined}
						onClick={
							activationMode === "click"
								? startCustomEditing
								: undefined
						}
						onDoubleClick={
							activationMode === "dblclick"
								? startCustomEditing
								: undefined
						}
						onKeyDown={(e) => {
							if (isPending) return;
							if (
								e.key === "F2" ||
								(activationMode === "dblclick" &&
									(e.key === "Enter" || e.key === " "))
							) {
								e.preventDefault();
								startCustomEditing();
							}
						}}
						className={cn(
							"flex min-h-7 w-full min-w-0 cursor-text items-center gap-1.5 rounded-md border border-transparent bg-transparent px-2 py-0.5 text-sm text-foreground transition-colors outline-none",
							isPending ? "justify-between" : alignJustifyClass,
							alignTextClass,
							"hover:border-input hover:bg-muted/40",
							"focus-visible:ring-2 focus-visible:ring-ring/50",
							isEmpty && "text-muted-foreground",
							isPending && "cursor-wait opacity-70",
						)}
					>
						<span className="truncate">
							{isEmpty ? placeholder : formattedDisplay}
						</span>
						{isPending ? (
							<Loader2
								className="size-3.5 shrink-0 animate-spin text-muted-foreground"
								aria-hidden="true"
							/>
						) : null}
					</button>
				)
			) : (
				<Editable.Root
					value={rawStringValue}
					editing={isEditing}
					onEditingChange={(nextEditing) => {
						if (nextEditing) {
							setError(null);
						}
						setIsEditing(nextEditing);
					}}
					onDraftChange={setDraftValue}
					onValueChange={(nextRaw) => {
						void handleCommit(nextRaw);
					}}
					onCancel={() => {
						setError(null);
					}}
					activationMode={activationMode}
					disabled={isPending}
					invalid={Boolean(error)}
					placeholder={placeholder}
					className="gap-1"
				>
					<Editable.Area>
						<Editable.Preview
							size="sm"
							className={cn(
								"px-2 text-sm",
								alignTextClass,
								isPending && "cursor-wait opacity-70",
							)}
						>
							<span
								className={cn(
									"flex w-full min-w-0 items-center gap-1.5",
									isPending
										? "justify-between"
										: alignJustifyClass,
								)}
							>
								<span className="truncate">
									{isEmpty ? placeholder : formattedDisplay}
								</span>
								{isPending ? (
									<Loader2
										className="size-3.5 shrink-0 animate-spin text-muted-foreground"
										aria-hidden="true"
									/>
								) : null}
							</span>
						</Editable.Preview>
						<Editable.Input
							size="sm"
							aria-label={`Edit ${columnLabel}`}
							className={cn("px-2 text-sm", alignTextClass)}
						/>
					</Editable.Area>
					{showActions ? (
						<Editable.Control>
							<Editable.SubmitTrigger
								aria-label="Save edit"
								render={
									<Button
										variant="ghost"
										size="icon-xs"
										className="size-6"
									/>
								}
							>
								<Check
									className="size-3.5"
									aria-hidden="true"
								/>
							</Editable.SubmitTrigger>
							<Editable.CancelTrigger
								aria-label="Cancel edit"
								render={
									<Button
										variant="ghost"
										size="icon-xs"
										className="size-6"
									/>
								}
							>
								<X className="size-3.5" aria-hidden="true" />
							</Editable.CancelTrigger>
						</Editable.Control>
					) : null}
				</Editable.Root>
			)}

			{error ? (
				<p
					role="alert"
					aria-live="assertive"
					data-slot="data-table-editable-error"
					className="mt-1 flex items-center gap-1 text-xs text-destructive"
				>
					<AlertCircle
						className="size-3 shrink-0"
						aria-hidden="true"
					/>
					<span>{error}</span>
				</p>
			) : null}
		</div>
	);
}
