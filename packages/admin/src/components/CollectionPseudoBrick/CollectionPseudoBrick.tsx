import type { Collection } from "@types";
import classNames from "classnames";
import { type Component, createMemo, Show } from "solid-js";
import { BrickBody } from "@/components/BrickBody/BrickBody";
import { useBrickStore } from "@/hooks/useBrickStore/useBrickStore";
import type { BrickData } from "@/store/brickStore/brickStore";
import type { CollectionFieldConfig } from "@/types/collection-config";

interface CollectionPseudoBrickProps {
	fields: CollectionFieldConfig[];
	collectionMigrationStatus: Collection["migrationStatus"];
	collectionKey?: string;
	documentId?: number;
	hasFollowingSection: boolean;
}

export const CollectionPseudoBrick: Component<CollectionPseudoBrickProps> = (
	props,
) => {
	// ------------------------------
	// Memos
	const brickStore = useBrickStore();
	const collectionPseudoBrick = createMemo(() => {
		return brickStore.get.bricks.find((b) => b.type === "collection-fields");
	});
	const brickIndexByRef = createMemo(() => {
		const map = new Map<string, number>();
		for (let i = 0; i < brickStore.get.bricks.length; i++) {
			map.set(brickStore.get.bricks[i].ref, i);
		}
		return map;
	});
	const brickIndex = createMemo(() => {
		const ref = collectionPseudoBrick()?.ref;
		if (!ref) return -1;
		return brickIndexByRef().get(ref) ?? -1;
	});
	const fieldErrors = createMemo(() => {
		return brickStore.get.fieldsErrors;
	});
	const missingFieldColumns = createMemo(() => {
		return (
			props.collectionMigrationStatus?.missingColumns["document-fields"] || []
		);
	});

	// ----------------------------------
	// Render
	return (
		<Show when={collectionPseudoBrick() !== undefined}>
			<div
				class={classNames("group/collection-fields p-4 md:p-6", {
					"border-b border-border": props.hasFollowingSection,
				})}
			>
				<BrickBody
					open={true}
					brick={collectionPseudoBrick() as BrickData}
					brickIndex={brickIndex()}
					configFields={props.fields}
					fieldErrors={fieldErrors()}
					missingFieldColumns={missingFieldColumns()}
					collectionKey={props.collectionKey}
					documentId={props.documentId}
					options={{ edgeTabs: true }}
				/>
			</div>
		</Show>
	);
};
