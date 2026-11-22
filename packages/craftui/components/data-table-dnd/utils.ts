import { arrayMove } from "@dnd-kit/sortable";

/**
 * Computes the next `columnOrder` array after dragging `activeId` onto `overId`.
 *
 * When `currentOrder` is empty (TanStack Table's default before any reordering),
 * it seeds the order from `allColumnIds`. Any column IDs present in `allColumnIds`
 * but missing from `currentOrder` are appended so newly added columns are preserved.
 *
 * Returns `currentOrder` unchanged (same reference) when `activeId === overId`
 * or when either ID cannot be resolved.
 */
export function reorderColumnOrder(
	currentOrder: string[],
	allColumnIds: string[],
	activeId: string,
	overId: string,
): string[] {
	if (activeId === overId) {
		return currentOrder;
	}

	let baseOrder: string[];
	if (currentOrder.length === 0) {
		baseOrder = [...allColumnIds];
	} else {
		const seen = new Set(currentOrder);
		const missing = allColumnIds.filter((id) => !seen.has(id));
		baseOrder =
			missing.length > 0 ? [...currentOrder, ...missing] : currentOrder;
	}

	const oldIndex = baseOrder.indexOf(activeId);
	const newIndex = baseOrder.indexOf(overId);

	if (oldIndex === -1 || newIndex === -1) {
		return currentOrder;
	}

	return arrayMove(baseOrder, oldIndex, newIndex);
}

/**
 * Reorders `rows` by moving the row matching `activeId` to the position of the
 * row matching `overId`, identified via `getId(row, index)`.
 *
 * Returns `rows` unchanged (same reference) when `activeId === overId` or when
 * either ID is not found. Does not mutate the input array.
 */
export function reorderRowsById<TData>(
	rows: ReadonlyArray<TData>,
	getId: (row: TData, index: number) => string,
	activeId: string,
	overId: string,
): TData[] {
	if (activeId === overId) {
		return rows as TData[];
	}

	const oldIndex = rows.findIndex(
		(row, index) => getId(row, index) === activeId,
	);
	const newIndex = rows.findIndex(
		(row, index) => getId(row, index) === overId,
	);

	if (oldIndex === -1 || newIndex === -1) {
		return rows as TData[];
	}

	return arrayMove([...rows], oldIndex, newIndex);
}
