import type { RowData } from "@tanstack/react-table";
import type {
	DataTableInstance,
	TableViewState,
} from "@craftdotui/craftui/components/data-table";

export interface SavedTableView {
	id: string;
	name: string;
	state: TableViewState;
	isDefault?: boolean;
	updatedAt?: string;
}

export interface UseLocalStorageViewsResult {
	views: SavedTableView[];
	activeViewId: string | null;
	setActiveViewId: (viewId: string | null) => void;
	saveView: (name: string, state: TableViewState) => SavedTableView | null;
	updateView: (
		viewId: string,
		state: TableViewState,
		name?: string,
	) => SavedTableView | null;
	deleteView: (viewId: string) => void;
	setDefaultView: (viewId: string | null) => void;
	importViewJson: (
		raw: string,
		name?: string,
	) => { view: SavedTableView | null; error: string | null };
	exportViewJson: (state: TableViewState) => string;
}

export interface DataTableViewManagerProps<TData extends RowData = RowData> {
	/** Optional explicit table instance; defaults to `useOptionalDataTableContext()`. */
	table?: DataTableInstance<TData>;

	/* Controlled saved views props */
	views?: SavedTableView[];
	activeViewId?: string | null;
	defaultViewId?: string | null;
	onSelectView?: (view: SavedTableView | null) => void;
	onSaveView?: (view: SavedTableView) => void;
	onUpdateView?: (view: SavedTableView) => void;
	onDeleteView?: (viewId: string) => void;
	onSetDefaultView?: (viewId: string | null) => void;

	/* Uncontrolled / local-storage saved views props */
	initialViews?: SavedTableView[];
	storageKey?: string;

	/* UI customization */
	/** Whether to show JSON import/export controls. Defaults to `true`. */
	allowImportExport?: boolean;
	/** Label for the trigger button. Defaults to `"View"`. */
	triggerLabel?: string;
	/** Additional class name for the trigger button. */
	className?: string;
	/** Additional class name for the sheet content. */
	contentClassName?: string;
}
