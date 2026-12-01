import classNames from "classnames";
import { type Component, For, Show, useContext } from "solid-js";
import TableCell from "@/components/Table/parts/TableCell";
import { TableContext } from "@/components/Table/TableContext";

interface TableLoadingRowProps {
	/** Head keys, so hidden columns are skipped the same way real rows skip them. */
	columns: string[];
	hasReorderColumn: boolean;
	/** The row's height in pixels, matching the table's real rows. */
	height: number;
}

const TableLoadingRow: Component<TableLoadingRowProps> = (props) => {
	// ----------------------------------------
	// State & Hooks
	const table = useContext(TableContext);

	// ----------------------------------------
	// Render
	return (
		<tr
			aria-hidden="true"
			style={{ height: `${props.height}px` }}
			class={classNames({
				"bg-background":
					table.variant() === "primary" || table.variant() === undefined,
				"bg-card":
					table.variant() === "secondary" || table.variant() === "contained",
			})}
		>
			<Show when={props.hasReorderColumn}>
				<TableCell width={40} minWidth={false}>
					<div class="w-full h-5 skeleton" />
				</TableCell>
			</Show>
			<Show when={table.isSelectable()}>
				<TableCell width={65}>
					<div class="w-full h-5 skeleton" />
				</TableCell>
			</Show>
			<For each={props.columns}>
				{(column) => (
					<TableCell column={column}>
						<div class="w-full h-5 skeleton" />
					</TableCell>
				)}
			</For>
			<TableCell minWidth={false}>
				<div class="w-full h-5 skeleton" />
			</TableCell>
		</tr>
	);
};

export default TableLoadingRow;
