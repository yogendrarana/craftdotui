import type * as React from "react";
import { hasOwn } from "@tanstack/react-table";
import type { Column, RowData, Table } from "@tanstack/react-table";
import type {
	DataTableFeatures,
	DataTableInstance,
	FeatureProp,
} from "./types";

const INTERACTIVE_ELEMENT_SELECTOR = [
	"button",
	"a",
	"input",
	"select",
	"textarea",
	"label",
	'[role="button"]',
	'[role="checkbox"]',
	'[role="menuitem"]',
	'[role="switch"]',
	'[role="tab"]',
	'[contenteditable="true"]',
	"[data-row-click-ignore]",
].join(", ");

/**
 * Normalizes a boolean-or-config feature prop (ADR-014) into a consistent
 * `{ enabled, ...config }` object.
 *
 * - `undefined` -> uses `defaultEnabled` + `defaults`
 * - `false` -> `{ enabled: false, ...defaults }`
 * - `true` -> `{ enabled: true, ...defaults }`
 * - `object` -> `{ enabled: true, ...defaults, ...prop }`
 */
export function normalizeFeatureConfig<
	TConfig extends object,
	TDefaults extends TConfig = TConfig,
>(
	prop: FeatureProp<TConfig> | undefined,
	defaultEnabled: boolean,
	defaults: TDefaults,
): { enabled: boolean } & TDefaults {
	if (prop === undefined) {
		return { enabled: defaultEnabled, ...defaults };
	}
	if (typeof prop === "boolean") {
		return { enabled: prop, ...defaults };
	}
	const merged: Record<string, unknown> = {
		...(defaults as Record<string, unknown>),
	};
	for (const [key, value] of Object.entries(prop)) {
		if (value !== undefined) {
			merged[key] = value;
		}
	}
	return { enabled: true, ...(merged as TDefaults) };
}

/**
 * Click guard for `onRowClick` (ADR-009).
 *
 * Returns `true` when the click target originated inside an interactive control
 * (buttons, links, inputs, checkboxes, menus, editable elements, or any element
 * marked with `data-row-click-ignore`).
 */
export function isInteractiveElement(target: EventTarget | null): boolean {
	if (!target || typeof Element === "undefined") {
		return false;
	}
	if (!(target instanceof Element)) {
		return false;
	}
	return target.closest(INTERACTIVE_ELEMENT_SELECTOR) !== null;
}

/**
 * Computes CSS custom properties (`--header-<id>-size` and `--col-<id>-size`)
 * once on the table root for 60fps column resizing (ADR-010).
 *
 * Consumers apply `width: var(--header-<id>-size)` on `<th>` and
 * `width: var(--col-<id>-size)` on `<td>`.
 */
export function getColumnSizingVars<TData extends RowData>(
	table: Table<DataTableFeatures, TData> | DataTableInstance<TData>,
): React.CSSProperties {
	const headers = table.getFlatHeaders();
	const vars: Record<string, string> = {};

	for (const header of headers) {
		vars[`--header-${header.id}-size`] = `${header.getSize()}px`;
		vars[`--col-${header.column.id}-size`] = `${header.column.getSize()}px`;
	}

	return vars as React.CSSProperties;
}

/**
 * Returns sticky inline-positioning styles for a TanStack Table v9 pinned column
 * (`"start" | "end" | false`).
 */
export function getColumnPinningStyles<TData extends RowData, TValue = unknown>(
	column: Column<DataTableFeatures, TData, TValue>,
): React.CSSProperties {
	const isPinned = column.getIsPinned();
	if (!isPinned) {
		return {};
	}

	return {
		position: "sticky",
		insetInlineStart:
			isPinned === "start" ? `${column.getStart("start")}px` : undefined,
		insetInlineEnd:
			isPinned === "end" ? `${column.getAfter("end")}px` : undefined,
		zIndex: 1,
	};
}

/**
 * Shallow equality check for selector memoization in `useDataTableSelector`.
 */
export function shallowEqual<T>(a: T, b: T): boolean {
	if (Object.is(a, b)) return true;
	if (
		typeof a !== "object" ||
		a === null ||
		typeof b !== "object" ||
		b === null
	) {
		return false;
	}
	if (Array.isArray(a) && Array.isArray(b)) {
		if (a.length !== b.length) return false;
		for (let i = 0; i < a.length; i++) {
			if (!Object.is(a[i], b[i])) return false;
		}
		return true;
	}
	const keysA = Object.keys(a) as Array<keyof T>;
	const keysB = Object.keys(b) as Array<keyof T>;
	if (keysA.length !== keysB.length) return false;
	for (const key of keysA) {
		if (!hasOwn(b, key) || !Object.is(a[key], b[key])) {
			return false;
		}
	}
	return true;
}
