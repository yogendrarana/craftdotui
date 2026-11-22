import type {
	ColumnOrderState,
	ColumnPinningState,
	ColumnSizingState,
	ColumnVisibilityState,
	GroupingState,
	PaginationState,
	SortingState,
} from "@tanstack/react-table";
import type {
	DataTableDensity,
	DataTableState,
	FilterGroup,
	FilterOperator,
	FilterRule,
	FilterVariant,
	JoinOperator,
	TableViewState,
} from "./types";

export const TABLE_VIEW_STATE_SCHEMA_VERSION = 1 as const;

const VALID_DENSITIES = new Set<DataTableDensity>([
	"compact",
	"default",
	"comfortable",
]);

const VALID_JOIN_OPERATORS = new Set<JoinOperator>(["and", "or"]);

const VALID_FILTER_VARIANTS = new Set<FilterVariant>([
	"text",
	"number",
	"range",
	"date",
	"dateRange",
	"boolean",
	"select",
	"multiSelect",
]);

const VALID_FILTER_OPERATORS = new Set<FilterOperator>([
	"eq",
	"neq",
	"contains",
	"notContains",
	"startsWith",
	"endsWith",
	"gt",
	"gte",
	"lt",
	"lte",
	"between",
	"in",
	"notIn",
	"isEmpty",
	"isNotEmpty",
	"fuzzy",
]);

export function createEmptyFilterGroup(id = "root"): FilterGroup {
	return {
		id,
		joinOperator: "and",
		rules: [],
	};
}

export function isFilterGroup(
	node: FilterRule | FilterGroup,
): node is FilterGroup {
	return (
		typeof node === "object" &&
		node !== null &&
		"joinOperator" in node &&
		"rules" in node &&
		Array.isArray(node.rules)
	);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
	return (
		Array.isArray(value) && value.every((item) => typeof item === "string")
	);
}

function parseColumnVisibility(value: unknown): ColumnVisibilityState | null {
	if (!isPlainRecord(value)) return null;
	const result: ColumnVisibilityState = {};
	for (const [key, entry] of Object.entries(value)) {
		if (typeof entry === "boolean") {
			result[key] = entry;
		}
	}
	return result;
}

function parseColumnPinning(value: unknown): ColumnPinningState | null {
	if (!isPlainRecord(value)) return null;
	const startRaw = value.start ?? value.left;
	const endRaw = value.end ?? value.right;
	const start = isStringArray(startRaw) ? [...startRaw] : [];
	const end = isStringArray(endRaw) ? [...endRaw] : [];
	return { start, end };
}

function parseColumnSizing(value: unknown): ColumnSizingState | null {
	if (!isPlainRecord(value)) return null;
	const result: ColumnSizingState = {};
	for (const [key, entry] of Object.entries(value)) {
		if (typeof entry === "number" && Number.isFinite(entry) && entry >= 0) {
			result[key] = entry;
		}
	}
	return result;
}

function parseSorting(value: unknown): SortingState | null {
	if (!Array.isArray(value)) return null;
	const result: SortingState = [];
	for (const item of value) {
		if (
			isPlainRecord(item) &&
			typeof item.id === "string" &&
			typeof item.desc === "boolean"
		) {
			result.push({ id: item.id, desc: item.desc });
		}
	}
	return result;
}

function parseFilterNode(value: unknown): FilterRule | FilterGroup | null {
	if (!isPlainRecord(value)) return null;
	if (typeof value.id !== "string") return null;

	if (Array.isArray(value.rules)) {
		if (
			typeof value.joinOperator !== "string" ||
			!VALID_JOIN_OPERATORS.has(value.joinOperator as JoinOperator)
		) {
			return null;
		}
		const rules: Array<FilterRule | FilterGroup> = [];
		for (const child of value.rules) {
			const parsed = parseFilterNode(child);
			if (parsed) rules.push(parsed);
		}
		return {
			id: value.id,
			joinOperator: value.joinOperator as JoinOperator,
			rules,
		};
	}

	if (
		typeof value.columnId === "string" &&
		typeof value.operator === "string" &&
		VALID_FILTER_OPERATORS.has(value.operator as FilterOperator) &&
		typeof value.variant === "string" &&
		VALID_FILTER_VARIANTS.has(value.variant as FilterVariant)
	) {
		return {
			id: value.id,
			columnId: value.columnId,
			operator: value.operator as FilterOperator,
			value: value.value,
			variant: value.variant as FilterVariant,
		};
	}

	return null;
}

function parseFilterGroup(value: unknown): FilterGroup | null {
	const parsed = parseFilterNode(value);
	if (!parsed || !isFilterGroup(parsed)) return null;
	return parsed;
}

/**
 * Serializes a `TableViewState` snapshot to a JSON string tagged with
 * `TABLE_VIEW_STATE_SCHEMA_VERSION`.
 */
export function serializeTableViewState(state: TableViewState): string {
	const payload: TableViewState = {
		schemaVersion: TABLE_VIEW_STATE_SCHEMA_VERSION,
		columnVisibility: state.columnVisibility,
		columnOrder: state.columnOrder,
		columnPinning: state.columnPinning,
		columnSizing: state.columnSizing,
		sorting: state.sorting,
		filters: state.filters,
		globalFilter: state.globalFilter,
		grouping: state.grouping,
		density: state.density,
		pageSize: state.pageSize,
	};
	return JSON.stringify(payload);
}

/**
 * Safely parses a serialized `TableViewState` string.
 *
 * - Returns `null` on invalid JSON, non-object payloads, or unsupported
 *   `schemaVersion`.
 * - Ignores unknown keys for forward compatibility.
 * - Validates each known field individually.
 */
export function deserializeTableViewState(
	raw: string,
): Partial<TableViewState> | null {
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return null;
	}

	if (!isPlainRecord(parsed)) return null;

	if (
		"schemaVersion" in parsed &&
		parsed.schemaVersion !== TABLE_VIEW_STATE_SCHEMA_VERSION
	) {
		return null;
	}

	const result: Partial<TableViewState> = {
		schemaVersion: TABLE_VIEW_STATE_SCHEMA_VERSION,
	};

	if ("columnVisibility" in parsed) {
		const visibility = parseColumnVisibility(parsed.columnVisibility);
		if (visibility) result.columnVisibility = visibility;
	}

	if ("columnOrder" in parsed && isStringArray(parsed.columnOrder)) {
		result.columnOrder = [...parsed.columnOrder] as ColumnOrderState;
	}

	if ("columnPinning" in parsed) {
		const pinning = parseColumnPinning(parsed.columnPinning);
		if (pinning) result.columnPinning = pinning;
	}

	if ("columnSizing" in parsed) {
		const sizing = parseColumnSizing(parsed.columnSizing);
		if (sizing) result.columnSizing = sizing;
	}

	if ("sorting" in parsed) {
		const sorting = parseSorting(parsed.sorting);
		if (sorting) result.sorting = sorting;
	}

	if ("filters" in parsed) {
		const filters = parseFilterGroup(parsed.filters);
		if (filters) result.filters = filters;
	}

	if ("globalFilter" in parsed && typeof parsed.globalFilter === "string") {
		result.globalFilter = parsed.globalFilter;
	}

	if ("grouping" in parsed && isStringArray(parsed.grouping)) {
		result.grouping = [...parsed.grouping] as GroupingState;
	}

	if (
		"density" in parsed &&
		typeof parsed.density === "string" &&
		VALID_DENSITIES.has(parsed.density as DataTableDensity)
	) {
		result.density = parsed.density as DataTableDensity;
	}

	if (
		"pageSize" in parsed &&
		typeof parsed.pageSize === "number" &&
		Number.isFinite(parsed.pageSize) &&
		parsed.pageSize > 0
	) {
		result.pageSize = parsed.pageSize;
	}

	return result;
}

/**
 * Extracts a serializable `TableViewState` snapshot from full `DataTableState`.
 */
export function extractViewState(state: DataTableState): TableViewState {
	return {
		schemaVersion: TABLE_VIEW_STATE_SCHEMA_VERSION,
		columnVisibility: { ...state.columnVisibility },
		columnOrder: [...state.columnOrder],
		columnPinning: {
			start: [...(state.columnPinning?.start ?? [])],
			end: [...(state.columnPinning?.end ?? [])],
		},
		columnSizing: { ...state.columnSizing },
		sorting: state.sorting.map((sort) => ({ ...sort })),
		filters: state.filters,
		globalFilter: state.globalFilter ?? "",
		grouping: [...state.grouping],
		density: state.density,
		pageSize: state.pagination.pageSize,
	};
}

/**
 * Builds a `Partial<DataTableState>` patch from a partial `TableViewState`
 * snapshot, resetting `pagination.pageIndex` to `0` when `pageSize` is updated.
 */
export function buildViewStatePatch(
	snapshot: Partial<TableViewState>,
	currentPagination?: PaginationState,
): Partial<DataTableState> {
	const patch: Partial<DataTableState> = {};

	if (snapshot.columnVisibility !== undefined) {
		patch.columnVisibility = { ...snapshot.columnVisibility };
	}
	if (snapshot.columnOrder !== undefined) {
		patch.columnOrder = [...snapshot.columnOrder];
	}
	if (snapshot.columnPinning !== undefined) {
		patch.columnPinning = {
			start: [...(snapshot.columnPinning.start ?? [])],
			end: [...(snapshot.columnPinning.end ?? [])],
		};
	}
	if (snapshot.columnSizing !== undefined) {
		patch.columnSizing = { ...snapshot.columnSizing };
	}
	if (snapshot.sorting !== undefined) {
		patch.sorting = snapshot.sorting.map((sort) => ({ ...sort }));
	}
	if (snapshot.filters !== undefined) {
		patch.filters = snapshot.filters;
	}
	if (snapshot.globalFilter !== undefined) {
		patch.globalFilter = snapshot.globalFilter;
	}
	if (snapshot.grouping !== undefined) {
		patch.grouping = [...snapshot.grouping];
	}
	if (snapshot.density !== undefined) {
		patch.density = snapshot.density;
	}
	if (
		snapshot.pageSize !== undefined &&
		Number.isFinite(snapshot.pageSize) &&
		snapshot.pageSize > 0
	) {
		patch.pagination = {
			pageIndex: 0,
			pageSize: snapshot.pageSize,
		};
	} else if (
		currentPagination &&
		(snapshot.sorting !== undefined ||
			snapshot.filters !== undefined ||
			snapshot.globalFilter !== undefined)
	) {
		patch.pagination = {
			pageIndex: 0,
			pageSize: currentPagination.pageSize,
		};
	}

	return patch;
}
