"use client";

import * as React from "react";
import { toastManager } from "@craftdotui/baseui/components/toast";
import {
	DataTable,
	createDataTableColumnHelper,
} from "@craftdotui/craftui/components/data-table";
import { DataTableEditableCell } from "@craftdotui/craftui/components/data-table/addons/editable";

interface InventoryItem {
	id: string;
	sku: string;
	name: string;
	category: "Hardware" | "Software" | "Accessories";
	price: number;
	stock: number;
}

const INITIAL_ITEMS: InventoryItem[] = [
	{
		id: "inv-1",
		sku: "HW-101",
		name: "Ergonomic Split Keyboard",
		category: "Hardware",
		price: 249,
		stock: 18,
	},
	{
		id: "inv-2",
		sku: "SW-204",
		name: "Telemetry Pro License",
		category: "Software",
		price: 79,
		stock: 120,
	},
	{
		id: "inv-3",
		sku: "AC-309",
		name: "USB-C Thunderbolt Dock",
		category: "Accessories",
		price: 165,
		stock: 9,
	},
	{
		id: "inv-4",
		sku: "HW-412",
		name: "4K Studio Reference Monitor",
		category: "Hardware",
		price: 899,
		stock: 5,
	},
];

const CATEGORIES: InventoryItem["category"][] = [
	"Hardware",
	"Software",
	"Accessories",
];

const columnHelper = createDataTableColumnHelper<InventoryItem>();

export default function Particle() {
	const [items, setItems] = React.useState<InventoryItem[]>(INITIAL_ITEMS);

	const updateCell = React.useCallback(
		async (rowId: string, columnId: string, value: unknown) => {
			const saveRequest = (async () => {
				// Simulate async server persistence with optimistic UI
				await new Promise((resolve) => setTimeout(resolve, 600));

				// Demo rollback: reject prices over $10,000 from "server"
				if (
					columnId === "price" &&
					typeof value === "number" &&
					value > 10000
				) {
					throw new Error(
						"Server limit: price cannot exceed $10,000",
					);
				}

				setItems((prev) =>
					prev.map((item) =>
						item.id === rowId
							? { ...item, [columnId]: value }
							: item,
					),
				);
			})();

			await toastManager.promise(saveRequest, {
				loading: {
					title: `Updating ${columnId}...`,
					description: `Sending ${String(value)} for ${rowId}`,
					type: "loading",
				},
				success: () => ({
					title: "Cell updated",
					description: `Saved ${columnId} = ${String(value)} on ${rowId}`,
					type: "success",
				}),
				error: (err) => ({
					title: "Update failed",
					description:
						err instanceof Error
							? err.message
							: "Failed to update cell",
					type: "error",
				}),
			});
		},
		[],
	);

	const columns = React.useMemo(
		() =>
			columnHelper.columns([
				columnHelper.accessor("sku", {
					header: "SKU",
					size: 110,
					meta: { label: "SKU" },
					cell: (info) => <span>{info.getValue()}</span>,
				}),
				columnHelper.accessor("name", {
					header: "Product Name",
					size: 240,
					meta: { label: "Product Name", editable: true },
					cell: (info) => (
						<DataTableEditableCell
							cell={info.cell}
							placeholder="Untitled product"
							validate={(value) => {
								if (value.trim().length < 2) {
									return "Name must be at least 2 characters";
								}
								return null;
							}}
						/>
					),
				}),
				columnHelper.accessor("category", {
					header: "Category",
					size: 150,
					meta: { label: "Category", editable: true },
					cell: (info) => (
						<DataTableEditableCell
							cell={info.cell}
							renderEditor={({
								value,
								commit,
								cancel,
								isPending,
							}) => (
								<select
									aria-label="Category"
									defaultValue={value}
									disabled={isPending}
									onChange={(e) => {
										void commit(
											e.target
												.value as InventoryItem["category"],
										);
									}}
									onBlur={cancel}
									onKeyDown={(e) => {
										if (e.key === "Escape") cancel();
									}}
									className="h-7 w-full rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
								>
									{CATEGORIES.map((category) => (
										<option key={category} value={category}>
											{category}
										</option>
									))}
								</select>
							)}
						/>
					),
				}),
				columnHelper.accessor("price", {
					header: "Price",
					size: 140,
					meta: { label: "Price", align: "right", editable: true },
					cell: (info) => (
						<DataTableEditableCell
							cell={info.cell}
							format={(val) => `$${val.toLocaleString("en-US")}`}
							parse={(raw) => {
								const cleaned = raw.replace(/[$,\s]/g, "");
								const parsed = Number(cleaned);
								if (
									cleaned.length === 0 ||
									Number.isNaN(parsed)
								) {
									throw new Error("Enter a valid number");
								}
								return parsed;
							}}
							validate={(val) =>
								val <= 0 ? "Price must be greater than 0" : null
							}
						/>
					),
				}),
				columnHelper.accessor("stock", {
					header: "Stock",
					size: 110,
					meta: { label: "Stock", align: "right", editable: true },
					cell: (info) => (
						<DataTableEditableCell
							cell={info.cell}
							parse={(raw) => {
								const parsed = Number.parseInt(raw.trim(), 10);
								if (Number.isNaN(parsed)) {
									throw new Error("Enter a whole number");
								}
								return parsed;
							}}
							validate={(val) =>
								val < 0 ? "Stock cannot be negative" : null
							}
						/>
					),
				}),
			]),
		[],
	);

	return (
		<div className="w-full max-w-4xl space-y-2">
			<p className="text-xs text-muted-foreground">
				Click any Product Name, Category, Price, or Stock cell to edit
				inline. SKU is read-only.
			</p>
			<DataTable
				data={items}
				columns={columns}
				getRowId={(row) => row.id}
				meta={{ updateCell }}
				enablePagination={false}
			/>
		</div>
	);
}
