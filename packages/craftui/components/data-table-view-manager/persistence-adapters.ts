"use client";

import * as React from "react";
import {
	TABLE_VIEW_STATE_SCHEMA_VERSION,
	createEmptyFilterGroup,
	deserializeQueryState,
	deserializeTableViewState,
	serializeQueryState,
	serializeTableViewState,
	type StatePersistenceAdapter,
	type TableViewState,
} from "@craftdotui/craftui/components/data-table";
import type { SavedTableView, UseLocalStorageViewsResult } from "./types";

/* -------------------------------------------------------------------------- */
/* Pure Saved View CRUD & JSON Helpers                                        */
/* -------------------------------------------------------------------------- */

function generateViewId(): string {
	if (
		typeof crypto !== "undefined" &&
		typeof crypto.randomUUID === "function"
	) {
		return crypto.randomUUID();
	}
	return `view-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyTableViewState(
	partial?: Partial<TableViewState>,
): TableViewState {
	return {
		schemaVersion: TABLE_VIEW_STATE_SCHEMA_VERSION,
		columnVisibility: { ...(partial?.columnVisibility ?? {}) },
		columnOrder: [...(partial?.columnOrder ?? [])],
		columnPinning: {
			start: [...(partial?.columnPinning?.start ?? [])],
			end: [...(partial?.columnPinning?.end ?? [])],
		},
		columnSizing: { ...(partial?.columnSizing ?? {}) },
		sorting: (partial?.sorting ?? []).map((sort) => ({ ...sort })),
		filters: partial?.filters ?? createEmptyFilterGroup(),
		globalFilter: partial?.globalFilter ?? "",
		grouping: [...(partial?.grouping ?? [])],
		density: partial?.density ?? "default",
		pageSize: partial?.pageSize ?? 10,
	};
}

export function createSavedView(
	name: string,
	state: TableViewState,
	options?: { id?: string; isDefault?: boolean; updatedAt?: string },
): SavedTableView {
	const trimmed = name.trim();
	return {
		id: options?.id ?? generateViewId(),
		name: trimmed || "Untitled View",
		state: createEmptyTableViewState(state),
		isDefault: options?.isDefault ?? false,
		updatedAt: options?.updatedAt ?? new Date().toISOString(),
	};
}

export function updateSavedViewInList(
	views: SavedTableView[],
	viewId: string,
	state: TableViewState,
	name?: string,
): SavedTableView[] {
	let changed = false;
	const updatedAt = new Date().toISOString();

	const next = views.map((view) => {
		if (view.id !== viewId) return view;
		changed = true;
		const nextName =
			name !== undefined && name.trim().length > 0
				? name.trim()
				: view.name;
		return {
			...view,
			name: nextName,
			state: createEmptyTableViewState(state),
			updatedAt,
		};
	});

	return changed ? next : views;
}

export function deleteSavedViewFromList(
	views: SavedTableView[],
	viewId: string,
): SavedTableView[] {
	if (!views.some((view) => view.id === viewId)) return views;
	return views.filter((view) => view.id !== viewId);
}

export function setDefaultSavedViewInList(
	views: SavedTableView[],
	viewId: string | null,
): SavedTableView[] {
	return views.map((view) => ({
		...view,
		isDefault: viewId !== null && view.id === viewId,
	}));
}

export function parseSavedViewJson(raw: string): {
	state: Partial<TableViewState> | null;
	error: string | null;
} {
	const trimmed = raw.trim();
	if (!trimmed) {
		return { state: null, error: "Paste a view JSON payload to import." };
	}

	let rawObj: unknown;
	try {
		rawObj = JSON.parse(trimmed);
	} catch {
		return { state: null, error: "Invalid JSON syntax." };
	}

	if (
		typeof rawObj !== "object" ||
		rawObj === null ||
		Array.isArray(rawObj)
	) {
		return { state: null, error: "View JSON must be an object." };
	}

	const parsed = deserializeTableViewState(trimmed);
	if (!parsed) {
		return {
			state: null,
			error: "Unsupported or invalid table view schema.",
		};
	}

	const keys = Object.keys(parsed).filter((key) => key !== "schemaVersion");
	if (keys.length === 0) {
		return {
			state: null,
			error: "JSON does not contain any recognized view state fields.",
		};
	}

	return { state: parsed, error: null };
}

export function parseStoredViewsList(raw: string | null): SavedTableView[] {
	if (!raw) return [];
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return [];
	}

	if (!Array.isArray(parsed)) return [];

	const result: SavedTableView[] = [];
	for (const entry of parsed) {
		if (
			typeof entry !== "object" ||
			entry === null ||
			Array.isArray(entry)
		) {
			continue;
		}
		const record = entry as Record<string, unknown>;
		if (typeof record.id !== "string" || typeof record.name !== "string") {
			continue;
		}
		const stateRaw =
			typeof record.state === "object" && record.state !== null
				? deserializeTableViewState(JSON.stringify(record.state))
				: null;
		if (!stateRaw) continue;

		result.push({
			id: record.id,
			name: record.name,
			state: createEmptyTableViewState(stateRaw),
			isDefault: Boolean(record.isDefault),
			updatedAt:
				typeof record.updatedAt === "string"
					? record.updatedAt
					: undefined,
		});
	}

	return result;
}

/* -------------------------------------------------------------------------- */
/* LocalStorage StatePersistenceAdapter                                       */
/* -------------------------------------------------------------------------- */

function getBrowserLocalStorage(): Storage | null {
	if (typeof window === "undefined") return null;
	try {
		return window.localStorage ?? null;
	} catch {
		return null;
	}
}

/**
 * Creates a `StatePersistenceAdapter` backed by `window.localStorage` using
 * core's `serializeTableViewState` and `deserializeTableViewState`.
 *
 * Safe to call during SSR (`typeof window === "undefined"`).
 */
export function createLocalStoragePersistenceAdapter(
	storageKey: string,
): StatePersistenceAdapter {
	return {
		read: () => {
			const storage = getBrowserLocalStorage();
			if (!storage) return null;
			try {
				const raw = storage.getItem(storageKey);
				if (!raw) return null;
				return deserializeTableViewState(raw);
			} catch {
				return null;
			}
		},
		write: (state: TableViewState) => {
			const storage = getBrowserLocalStorage();
			if (!storage) return;
			try {
				storage.setItem(storageKey, serializeTableViewState(state));
			} catch {
				// Ignore quota / private-mode storage errors
			}
		},
		subscribe: (listener) => {
			if (
				typeof window === "undefined" ||
				typeof window.addEventListener !== "function"
			) {
				return () => {};
			}
			const handleStorage = (event: StorageEvent) => {
				if (event.key !== storageKey) return;
				if (event.newValue === null) {
					listener(null);
					return;
				}
				listener(deserializeTableViewState(event.newValue));
			};
			window.addEventListener("storage", handleStorage);
			return () => {
				window.removeEventListener("storage", handleStorage);
			};
		},
	};
}

/**
 * Memoized React hook returning a `StatePersistenceAdapter` backed by
 * `window.localStorage`.
 */
export function useLocalStorageTableState(
	storageKey: string,
): StatePersistenceAdapter {
	return React.useMemo(
		() => createLocalStoragePersistenceAdapter(storageKey),
		[storageKey],
	);
}

/* -------------------------------------------------------------------------- */
/* Saved Views LocalStorage Hook                                              */
/* -------------------------------------------------------------------------- */

/**
 * Manages a named list of `SavedTableView` snapshots in React state with
 * optional `window.localStorage` persistence.
 */
export function useLocalStorageViews(
	storageKey?: string,
	initialViews: SavedTableView[] = [],
): UseLocalStorageViewsResult {
	const [views, setViews] = React.useState<SavedTableView[]>(() => {
		if (!storageKey) return initialViews;
		const storage = getBrowserLocalStorage();
		if (!storage) return initialViews;
		try {
			const raw = storage.getItem(storageKey);
			if (raw === null) return initialViews;
			return parseStoredViewsList(raw);
		} catch {
			return initialViews;
		}
	});

	const [activeViewId, setActiveViewId] = React.useState<string | null>(
		() => views.find((view) => view.isDefault)?.id ?? null,
	);

	React.useEffect(() => {
		if (!storageKey) return;
		const storage = getBrowserLocalStorage();
		if (!storage) return;
		try {
			storage.setItem(storageKey, JSON.stringify(views));
		} catch {
			// Ignore quota / private-mode storage errors
		}
	}, [storageKey, views]);

	const saveView = React.useCallback(
		(name: string, state: TableViewState): SavedTableView | null => {
			const trimmed = name.trim();
			if (!trimmed) return null;
			const created = createSavedView(trimmed, state);
			setViews((prev) => [...prev, created]);
			setActiveViewId(created.id);
			return created;
		},
		[],
	);

	const updateView = React.useCallback(
		(
			viewId: string,
			state: TableViewState,
			name?: string,
		): SavedTableView | null => {
			let updated: SavedTableView | null = null;
			setViews((prev) => {
				const next = updateSavedViewInList(prev, viewId, state, name);
				updated = next.find((item) => item.id === viewId) ?? null;
				return next;
			});
			return updated;
		},
		[],
	);

	const deleteView = React.useCallback((viewId: string) => {
		setViews((prev) => deleteSavedViewFromList(prev, viewId));
		setActiveViewId((prev) => (prev === viewId ? null : prev));
	}, []);

	const setDefaultView = React.useCallback((viewId: string | null) => {
		setViews((prev) => setDefaultSavedViewInList(prev, viewId));
	}, []);

	const importViewJson = React.useCallback(
		(
			raw: string,
			name?: string,
		): { view: SavedTableView | null; error: string | null } => {
			const { state, error } = parseSavedViewJson(raw);
			if (error || !state) {
				return { view: null, error: error ?? "Invalid view JSON." };
			}
			const created = createSavedView(
				name?.trim() || "Imported View",
				createEmptyTableViewState(state),
			);
			setViews((prev) => [...prev, created]);
			setActiveViewId(created.id);
			return { view: created, error: null };
		},
		[],
	);

	const exportViewJson = React.useCallback(
		(state: TableViewState): string => {
			return serializeTableViewState(state);
		},
		[],
	);

	return {
		views,
		activeViewId,
		setActiveViewId,
		saveView,
		updateView,
		deleteView,
		setDefaultView,
		importViewJson,
		exportViewJson,
	};
}

/* -------------------------------------------------------------------------- */
/* Framework-Agnostic URL StatePersistenceAdapter                             */
/* -------------------------------------------------------------------------- */

const MANAGED_QUERY_KEYS = [
	"page",
	"pageSize",
	"sort",
	"q",
	"filters",
] as const;

/**
 * Creates a framework-agnostic URL `StatePersistenceAdapter` backed by core's
 * `serializeQueryState` and `deserializeQueryState`.
 *
 * Works with Next.js (`useSearchParams` + `router.replace`), TanStack Router,
 * React Router, or `window.history.replaceState`.
 */
export function createUrlPersistenceAdapter(
	getSearchParams: () => URLSearchParams,
	onNavigate: (nextQueryString: string) => void,
): StatePersistenceAdapter {
	return {
		read: () => {
			const params = getSearchParams();
			const query = deserializeQueryState(params);
			const snapshot: Partial<TableViewState> = {};
			let hasData = false;

			if (query.pagination !== undefined) {
				snapshot.pageSize = query.pagination.pageSize;
				hasData = true;
			}
			if (query.sorting !== undefined) {
				snapshot.sorting = query.sorting;
				hasData = true;
			}
			if (query.globalFilter !== undefined) {
				snapshot.globalFilter = query.globalFilter;
				hasData = true;
			}
			if (query.filters !== undefined) {
				snapshot.filters = query.filters;
				hasData = true;
			}

			return hasData ? snapshot : null;
		},
		write: (state: TableViewState) => {
			const current = getSearchParams();
			const nextParams = new URLSearchParams(current.toString());

			for (const key of MANAGED_QUERY_KEYS) {
				nextParams.delete(key);
			}

			const serialized = serializeQueryState({
				pagination: {
					pageIndex: 0,
					pageSize: state.pageSize,
				},
				sorting: state.sorting,
				filters: state.filters,
				globalFilter: state.globalFilter,
			});

			for (const [key, value] of Object.entries(serialized)) {
				nextParams.set(key, value);
			}

			onNavigate(nextParams.toString());
		},
	};
}
