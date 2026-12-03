export interface CellCoord {
	rowIndex: number;
	columnIndex: number;
}

export interface CellCoordBounds {
	minRow: number;
	maxRow: number;
	minCol: number;
	maxCol: number;
}

export type CellNavigationKey =
	| "ArrowUp"
	| "ArrowDown"
	| "ArrowLeft"
	| "ArrowRight"
	| "Home"
	| "End";

/**
 * Moves a grid cell coordinate by one keyboard navigation step, clamped cleanly
 * to the table's `[0, rowCount - 1] × [0, colCount - 1]` bounds.
 */
export function moveCellCoord(
	coord: CellCoord,
	key: CellNavigationKey,
	rowCount: number,
	colCount: number,
): CellCoord {
	if (rowCount <= 0 || colCount <= 0) {
		return { rowIndex: 0, columnIndex: 0 };
	}

	const maxRow = rowCount - 1;
	const maxCol = colCount - 1;
	const rowIndex = Math.min(Math.max(coord.rowIndex, 0), maxRow);
	const columnIndex = Math.min(Math.max(coord.columnIndex, 0), maxCol);

	switch (key) {
		case "ArrowUp":
			return { rowIndex: Math.max(0, rowIndex - 1), columnIndex };
		case "ArrowDown":
			return { rowIndex: Math.min(maxRow, rowIndex + 1), columnIndex };
		case "ArrowLeft":
			return { rowIndex, columnIndex: Math.max(0, columnIndex - 1) };
		case "ArrowRight":
			return {
				rowIndex,
				columnIndex: Math.min(maxCol, columnIndex + 1),
			};
		case "Home":
			return { rowIndex, columnIndex: 0 };
		case "End":
			return { rowIndex, columnIndex: maxCol };
	}
}

function serializeTsvCell(value: unknown): string {
	if (value === null || value === undefined) {
		return "";
	}

	let raw: string;
	if (value instanceof Date) {
		raw = value.toISOString();
	} else if (Array.isArray(value)) {
		raw = value.map((item) => String(item ?? "")).join(", ");
	} else if (typeof value === "object") {
		raw = JSON.stringify(value);
	} else {
		raw = String(value);
	}

	if (
		raw.includes("\t") ||
		raw.includes("\n") ||
		raw.includes("\r") ||
		raw.includes('"')
	) {
		return `"${raw.replace(/"/g, '""')}"`;
	}

	return raw;
}

/**
 * Serializes a 2D cell matrix into a Tab-Separated Values (TSV) string with
 * `\n` row separators for direct Excel and Google Sheets clipboard paste.
 */
export function formatCellGridToTsv(matrix: unknown[][]): string {
	if (matrix.length === 0) {
		return "";
	}

	return matrix
		.map((row) => row.map((cell) => serializeTsvCell(cell)).join("\t"))
		.join("\n");
}

/**
 * Serializes one or more disjoint selected cell regions (as returned by
 * TanStack Table v9's `table.getSelectedCellRangesData()`) into TSV text.
 */
export function formatSelectedRangesToTsv(ranges: unknown[][][]): string {
	if (ranges.length === 0) {
		return "";
	}

	return ranges
		.map((region) => formatCellGridToTsv(region))
		.filter((block) => block.length > 0)
		.join("\n\n");
}

/**
 * Computes the inclusive bounding rectangle enclosing a set of cell coordinates.
 * Returns `null` when `coords` is empty.
 */
export function getSelectionBounds(
	coords: CellCoord[],
): CellCoordBounds | null {
	if (coords.length === 0) {
		return null;
	}

	let minRow = Number.POSITIVE_INFINITY;
	let maxRow = Number.NEGATIVE_INFINITY;
	let minCol = Number.POSITIVE_INFINITY;
	let maxCol = Number.NEGATIVE_INFINITY;

	for (const coord of coords) {
		if (coord.rowIndex < minRow) minRow = coord.rowIndex;
		if (coord.rowIndex > maxRow) maxRow = coord.rowIndex;
		if (coord.columnIndex < minCol) minCol = coord.columnIndex;
		if (coord.columnIndex > maxCol) maxCol = coord.columnIndex;
	}

	return { minRow, maxRow, minCol, maxCol };
}

/**
 * Checks whether `(rowIndex, colIndex)` lies inside the inclusive rectangle
 * defined by `start` and `end` (in any corner orientation).
 */
export function isCellInRange(
	rowIndex: number,
	colIndex: number,
	start: CellCoord,
	end: CellCoord,
): boolean {
	const minRow = Math.min(start.rowIndex, end.rowIndex);
	const maxRow = Math.max(start.rowIndex, end.rowIndex);
	const minCol = Math.min(start.columnIndex, end.columnIndex);
	const maxCol = Math.max(start.columnIndex, end.columnIndex);

	return (
		rowIndex >= minRow &&
		rowIndex <= maxRow &&
		colIndex >= minCol &&
		colIndex <= maxCol
	);
}
