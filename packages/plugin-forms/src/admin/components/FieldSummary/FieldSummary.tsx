import type { SlotComponent } from "@lucidcms/admin/types";
import { createMemo, Show } from "solid-js";
import { brickFields } from "../../../constants.js";
import type fieldSummaryConfig from "./config.js";

/**
 * Shows a field's label in its closed brick's header, with its required mark, so editors can
 * tell fields of the same type apart without opening them. A long label is cut short, so the
 * brick's own name keeps its room.
 */
const FieldSummary: SlotComponent<ReturnType<typeof fieldSummaryConfig>> = (
	props,
) => {
	// ----------------------------------
	// Memos
	const label = createMemo(() => {
		const value = props.brick.fields.get(brickFields.label)?.value;
		return typeof value === "string" ? value.trim() : "";
	});
	const required = createMemo(
		() => props.brick.fields.get(brickFields.required)?.value === true,
	);

	// ----------------------------------
	// Render
	return (
		<Show when={!props.open && label() !== ""}>
			<span
				class="flex min-w-0 text-xs text-body"
				data-testid="form-field-summary"
			>
				<span class="truncate">{label()}</span>
				<Show when={required()}>
					<span aria-hidden="true" class="shrink-0">
						&nbsp;*
					</span>
				</Show>
			</span>
		</Show>
	);
};

export default FieldSummary;
