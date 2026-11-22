import type { RowData, TableOptions } from "@tanstack/react-table";
import { createEmptyFilterGroup, isFilterGroup } from "./persistence";
import type {
	DataTableColumnMeta,
	DataTableFeatures,
	DataTableQueryState,
	FilterGroup,
	FilterOperator,
	FilterRule,
	FilterVariant,
	FuzzyMatcherFn,
} from "./types";

/* -------------------------------------------------------------------------- */
/* Operator Registry (by FilterVariant)                                       */
/* -------------------------------------------------------------------------- */

export const DEFAULT_OPERATORS_BY_VARIANT: Record<
	FilterVariant,
	readonly FilterOperator[]
> = {
	text: [
		"contains",
		"notContains",
		"eq",
		"neq",
		"startsWith",
		"endsWith",
		"fuzzy",
		"isEmpty",
		"isNotEmpty",
	],
	number: [
		"eq",
		"neq",
		"gt",
		"gte",
		"lt",
		"lte",
		"between",
		"isEmpty",
		"isNotEmpty",
	],
	range: [
		"between",
		"eq",
		"neq",
		"gt",
		"gte",
		"lt",
		"lte",
		"isEmpty",
		"isNotEmpty",
	],
	date: ["eq", "neq", "lt", "gt", "between", "isEmpty", "isNotEmpty"],
	dateRange: ["between", "eq", "neq", "lt", "gt", "isEmpty", "isNotEmpty"],
	boolean: ["eq", "isEmpty"],
	select: ["in", "notIn", "isEmpty", "isNotEmpty"],
	multiSelect: ["in", "notIn", "isEmpty", "isNotEmpty"],
};

export const DEFAULT_SIMPLE_OPERATOR_BY_VARIANT: Record<
	FilterVariant,
	FilterOperator
> = {
	text: "contains",
	number: "eq",
	range: "between",
	date: "eq",
	dateRange: "between",
	boolean: "eq",
	select: "in",
	multiSelect: "in",
};

export const FILTER_OPERATOR_LABELS: Record<FilterOperator, string> = {
	eq: "is",
	neq: "is not",
	contains: "contains",
	notContains: "does not contain",
	startsWith: "starts with",
	endsWith: "ends with",
	gt: "is greater than",
	gte: "is greater than or equal to",
	lt: "is less than",
	lte: "is less than or equal to",
	between: "is between",
	in: "is any of",
	notIn: "is none of",
	isEmpty: "is empty",
	isNotEmpty: "is not empty",
	fuzzy: "matches",
};

export function getOperatorsForColumn(
	meta?: DataTableColumnMeta,
): readonly FilterOperator[] {
	if (meta?.operators && meta.operators.length > 0) {
		return meta.operators;
	}
	const variant = meta?.filterVariant ?? "text";
	return DEFAULT_OPERATORS_BY_VARIANT[variant];
}

/* -------------------------------------------------------------------------- */
/* Zero-Dependency Default Fuzzy / Token Matcher                              */
/* -------------------------------------------------------------------------- */

/**
 * Default zero-dependency matcher for global search and `fuzzy` text filters.
 * Matches when all whitespace-separated query tokens appear case-insensitively
 * inside the target value (or as a subsequence for single-token queries).
 *
 * Consumers who install `@tanstack/match-sorter-utils` can supply a custom
 * `fuzzyMatcher` via `enableGlobalSearch={{ fuzzyMatcher }}`.
 */
export const defaultFuzzyMatcher: FuzzyMatcherFn = (
	value: string,
	query: string,
): boolean => {
	const normalizedQuery = query.trim().toLowerCase();
	if (!normalizedQuery) return true;

	const normalizedValue = value.toLowerCase();
	if (normalizedValue.includes(normalizedQuery)) return true;

	const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
	if (tokens.length > 1) {
		return tokens.every((token) => normalizedValue.includes(token));
	}

	return false;
};

/* -------------------------------------------------------------------------- */
/* Value Normalization Helpers                                                */
/* -------------------------------------------------------------------------- */

function isEmptyValue(value: unknown): boolean {
	if (value === null || value === undefined) return true;
	if (typeof value === "string") return value.trim().length === 0;
	if (Array.isArray(value)) return value.length === 0;
	return false;
}

function toFiniteNumber(value: unknown): number | null {
	if (typeof value === "number") {
		return Number.isFinite(value) ? value : null;
	}
	if (typeof value === "string" && value.trim() !== "") {
		const parsed = Number(value);
		return Number.isFinite(parsed) ? parsed : null;
	}
	return null;
}

function toDayStartTimestamp(value: unknown): number | null {
	if (value instanceof Date) {
		if (Number.isNaN(value.getTime())) return null;
		return new Date(
			value.getFullYear(),
			value.getMonth(),
			value.getDate(),
		).getTime();
	}
	if (typeof value === "number" && Number.isFinite(value)) {
		const d = new Date(value);
		if (Number.isNaN(d.getTime())) return null;
		return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
	}
	if (typeof value === "string" && value.trim() !== "") {
		const d = new Date(value);
		if (Number.isNaN(d.getTime())) return null;
		return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
	}
	return null;
}

function toBoolean(value: unknown): boolean | null {
	if (typeof value === "boolean") return value;
	if (value === "true" || value === 1 || value === "1") return true;
	if (value === "false" || value === 0 || value === "0") return false;
	return null;
}

function normalizeStringArray(value: unknown): string[] {
	if (Array.isArray(value)) {
		return value
			.filter((item) => item !== null && item !== undefined)
			.map((item) => String(item));
	}
	if (value === null || value === undefined || value === "") return [];
	return [String(value)];
}

/* -------------------------------------------------------------------------- */
/* Recursive FilterGroup AST Evaluator (ADR-003, ADR-008)                     */
/* -------------------------------------------------------------------------- */

/**
 * Evaluates a single `FilterRule` against a cell value.
 */
export function evaluateFilterRule(
	cellValue: unknown,
	rule: FilterRule,
	fuzzyMatcher: FuzzyMatcherFn = defaultFuzzyMatcher,
): boolean {
	const { operator, value, variant } = rule;

	if (operator === "isEmpty") {
		return isEmptyValue(cellValue);
	}
	if (operator === "isNotEmpty") {
		return !isEmptyValue(cellValue);
	}

	// Empty filter value means the rule is inactive (pass-through)
	if (value === undefined || value === null) {
		return true;
	}
	if (typeof value === "string" && value.trim() === "") {
		return true;
	}
	if (Array.isArray(value) && value.length === 0) {
		return true;
	}

	/* Date / DateRange */
	if (variant === "date" || variant === "dateRange") {
		const cellTs = toDayStartTimestamp(cellValue);
		if (cellTs === null) return operator === "neq";

		if (operator === "between") {
			const [rawFrom, rawTo] = Array.isArray(value)
				? value
				: typeof value === "object" && value !== null
					? [
							(value as { from?: unknown }).from,
							(value as { to?: unknown }).to,
						]
					: [undefined, undefined];

			const fromTs = toDayStartTimestamp(rawFrom);
			const toTs = toDayStartTimestamp(rawTo);
			if (fromTs === null && toTs === null) return true;
			if (fromTs !== null && toTs !== null) {
				return cellTs >= fromTs && cellTs <= toTs;
			}
			if (fromTs !== null) return cellTs >= fromTs;
			return toTs !== null ? cellTs <= toTs : true;
		}

		const targetTs = toDayStartTimestamp(value);
		if (targetTs === null) return true;

		switch (operator) {
			case "eq":
				return cellTs === targetTs;
			case "neq":
				return cellTs !== targetTs;
			case "lt":
				return cellTs < targetTs;
			case "lte":
				return cellTs <= targetTs;
			case "gt":
				return cellTs > targetTs;
			case "gte":
				return cellTs >= targetTs;
			default:
				return true;
		}
	}

	/* Number / Range */
	if (variant === "number" || variant === "range") {
		const cellNum = toFiniteNumber(cellValue);
		if (cellNum === null) return operator === "neq";

		if (operator === "between") {
			if (!Array.isArray(value)) return true;
			const minNum = toFiniteNumber(value[0]);
			const maxNum = toFiniteNumber(value[1]);
			if (minNum === null && maxNum === null) return true;
			if (minNum !== null && maxNum !== null) {
				return cellNum >= minNum && cellNum <= maxNum;
			}
			if (minNum !== null) return cellNum >= minNum;
			return maxNum !== null ? cellNum <= maxNum : true;
		}

		const targetNum = toFiniteNumber(value);
		if (targetNum === null) return true;

		switch (operator) {
			case "eq":
				return cellNum === targetNum;
			case "neq":
				return cellNum !== targetNum;
			case "gt":
				return cellNum > targetNum;
			case "gte":
				return cellNum >= targetNum;
			case "lt":
				return cellNum < targetNum;
			case "lte":
				return cellNum <= targetNum;
			default:
				return true;
		}
	}

	/* Boolean */
	if (variant === "boolean") {
		const targetBool = toBoolean(value);
		if (targetBool === null) return true;
		const cellBool = toBoolean(cellValue);
		if (cellBool === null) return operator === "neq";
		return operator === "neq"
			? cellBool !== targetBool
			: cellBool === targetBool;
	}

	/* Select / MultiSelect */
	if (variant === "select" || variant === "multiSelect") {
		const selectedSet = new Set(
			normalizeStringArray(value).map((s) => s.toLowerCase()),
		);
		if (selectedSet.size === 0) return true;

		const cellValues = normalizeStringArray(cellValue).map((s) =>
			s.toLowerCase(),
		);
		const matchesAny = cellValues.some((v) => selectedSet.has(v));

		switch (operator) {
			case "in":
			case "eq":
				return matchesAny;
			case "notIn":
			case "neq":
				return !matchesAny;
			default:
				return matchesAny;
		}
	}

	/* Text (default) */
	const cellStr =
		cellValue === null || cellValue === undefined ? "" : String(cellValue);
	const cellLower = cellStr.toLowerCase();
	const queryStr = String(value);
	const queryLower = queryStr.toLowerCase();

	switch (operator) {
		case "eq":
			return cellLower === queryLower;
		case "neq":
			return cellLower !== queryLower;
		case "contains":
			return cellLower.includes(queryLower);
		case "notContains":
			return !cellLower.includes(queryLower);
		case "startsWith":
			return cellLower.startsWith(queryLower);
		case "endsWith":
			return cellLower.endsWith(queryLower);
		case "fuzzy":
			return fuzzyMatcher(cellStr, queryStr);
		case "in": {
			const set = new Set(
				normalizeStringArray(value).map((s) => s.toLowerCase()),
			);
			return set.has(cellLower);
		}
		case "notIn": {
			const set = new Set(
				normalizeStringArray(value).map((s) => s.toLowerCase()),
			);
			return !set.has(cellLower);
		}
		default:
			return true;
	}
}

/**
 * Recursively evaluates a `FilterGroup` AST against a row accessor function.
 * Supports arbitrary nesting (`AND` / `OR`) from day one (ADR-003).
 */
export function evaluateFilterGroup(
	getValue: (columnId: string) => unknown,
	group: FilterGroup,
	fuzzyMatcher: FuzzyMatcherFn = defaultFuzzyMatcher,
): boolean {
	if (group.rules.length === 0) {
		return true;
	}

	if (group.joinOperator === "or") {
		return group.rules.some((node) =>
			isFilterGroup(node)
				? evaluateFilterGroup(getValue, node, fuzzyMatcher)
				: evaluateFilterRule(
						getValue(node.columnId),
						node,
						fuzzyMatcher,
					),
		);
	}

	return group.rules.every((node) =>
		isFilterGroup(node)
			? evaluateFilterGroup(getValue, node, fuzzyMatcher)
			: evaluateFilterRule(getValue(node.columnId), node, fuzzyMatcher),
	);
}

/* -------------------------------------------------------------------------- */
/* FilterGroup Introspection Helpers                                          */
/* -------------------------------------------------------------------------- */

export function countActiveFilterRules(group: FilterGroup): number {
	let count = 0;
	for (const node of group.rules) {
		if (isFilterGroup(node)) {
			count += countActiveFilterRules(node);
		} else {
			count += 1;
		}
	}
	return count;
}

export function hasActiveFilters(group: FilterGroup): boolean {
	return countActiveFilterRules(group) > 0;
}

/* -------------------------------------------------------------------------- */
/* Column Value Extractor for Client-Side AST Evaluation                      */
/* -------------------------------------------------------------------------- */

type ColumnAccessorMap<TData extends RowData> = Map<
	string,
	(row: TData, index: number) => unknown
>;

function getByDotPath(obj: unknown, path: string): unknown {
	if (obj === null || obj === undefined || typeof obj !== "object") {
		return undefined;
	}
	if (path in (obj as Record<string, unknown>)) {
		return (obj as Record<string, unknown>)[path];
	}
	const parts = path.split(".");
	let current: unknown = obj;
	for (const part of parts) {
		if (
			current === null ||
			current === undefined ||
			typeof current !== "object"
		) {
			return undefined;
		}
		current = (current as Record<string, unknown>)[part];
	}
	return current;
}

/**
 * Builds a fast `columnId -> valueGetter` map from TanStack `ColumnDef`s
 * (including nested group columns, `accessorFn`, and dot-path `accessorKey`).
 */
export function buildColumnAccessorMap<TData extends RowData>(
	columns: TableOptions<DataTableFeatures, TData>["columns"],
): ColumnAccessorMap<TData> {
	const map: ColumnAccessorMap<TData> = new Map();

	const visit = (defs: TableOptions<DataTableFeatures, TData>["columns"]) => {
		for (const def of defs) {
			const record = def as unknown as Record<string, unknown>;
			if (Array.isArray(record.columns)) {
				visit(
					record.columns as TableOptions<
						DataTableFeatures,
						TData
					>["columns"],
				);
				continue;
			}

			const accessorFn = record.accessorFn as
				| ((row: TData, index: number) => unknown)
				| undefined;
			const accessorKey =
				typeof record.accessorKey === "string"
					? record.accessorKey
					: undefined;
			const id =
				typeof record.id === "string"
					? record.id
					: accessorKey?.replace(/\./g, "_");

			if (accessorFn && id) {
				map.set(id, accessorFn);
			} else if (accessorKey) {
				const getter = (row: TData) => getByDotPath(row, accessorKey);
				if (id) map.set(id, getter);
				if (id !== accessorKey) map.set(accessorKey, getter);
			}
		}
	};

	visit(columns);
	return map;
}

export function resolveRowValue<TData extends RowData>(
	row: TData,
	index: number,
	columnId: string,
	accessorMap: ColumnAccessorMap<TData>,
): unknown {
	const getter = accessorMap.get(columnId);
	if (getter) return getter(row, index);
	return getByDotPath(row, columnId);
}

/* -------------------------------------------------------------------------- */
/* Framework-Agnostic Query State Serializer                                  */
/* -------------------------------------------------------------------------- */

/**
 * Serializes `DataTableQueryState` into flat string key/value pairs suitable
 * for URL query strings or REST API requests.
 */
export function serializeQueryState(
	query: DataTableQueryState,
): Record<string, string> {
	const params: Record<string, string> = {
		page: String(query.pagination.pageIndex + 1),
		pageSize: String(query.pagination.pageSize),
	};

	if (query.sorting.length > 0) {
		params.sort = query.sorting
			.map((s) => `${s.id}:${s.desc ? "desc" : "asc"}`)
			.join(",");
	}

	if (query.globalFilter.trim() !== "") {
		params.q = query.globalFilter;
	}

	if (hasActiveFilters(query.filters)) {
		params.filters = JSON.stringify(query.filters);
	}

	return params;
}

/**
 * Deserializes flat query parameters (object or `URLSearchParams`) back into a
 * partial `DataTableQueryState`. Malformed values are safely ignored.
 */
export function deserializeQueryState(
	input: Record<string, string | undefined> | URLSearchParams,
): Partial<DataTableQueryState> {
	const getParam = (key: string): string | undefined => {
		if (input instanceof URLSearchParams) {
			return input.get(key) ?? undefined;
		}
		return input[key];
	};

	const result: Partial<DataTableQueryState> = {};

	const pageRaw = getParam("page");
	const pageSizeRaw = getParam("pageSize");
	if (pageRaw !== undefined || pageSizeRaw !== undefined) {
		const parsedPage = pageRaw ? Number.parseInt(pageRaw, 10) : 1;
		const parsedSize = pageSizeRaw ? Number.parseInt(pageSizeRaw, 10) : 10;
		result.pagination = {
			pageIndex:
				Number.isFinite(parsedPage) && parsedPage >= 1
					? parsedPage - 1
					: 0,
			pageSize:
				Number.isFinite(parsedSize) && parsedSize >= 1
					? parsedSize
					: 10,
		};
	}

	const sortRaw = getParam("sort");
	if (sortRaw !== undefined && sortRaw.trim() !== "") {
		result.sorting = sortRaw
			.split(",")
			.map((entry) => entry.trim())
			.filter(Boolean)
			.map((entry) => {
				const [id, dir] = entry.split(":");
				return { id: id ?? "", desc: dir === "desc" };
			})
			.filter((s) => s.id.length > 0);
	}

	const qRaw = getParam("q");
	if (qRaw !== undefined) {
		result.globalFilter = qRaw;
	}

	const filtersRaw = getParam("filters");
	if (filtersRaw !== undefined && filtersRaw.trim() !== "") {
		try {
			const parsed = JSON.parse(filtersRaw);
			if (isFilterGroup(parsed)) {
				result.filters = parsed;
			}
		} catch {
			result.filters = createEmptyFilterGroup();
		}
	}

	return result;
}
