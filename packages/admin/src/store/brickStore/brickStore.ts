import type {
	BrickError,
	Collection,
	DocumentVersionCheckResponse,
	FieldError,
	FieldValue,
	InternalCollectionDocument,
	InternalDocumentField,
	RefResource,
	RefResourceMap,
	Refs,
	TranslationChange,
	TranslationSource,
} from "@types";
import { nanoid } from "nanoid";
import { createStore, snapshot, untrack } from "solid-js";
import { mergeDraftCheckFields } from "@/store/brickStore/utils/draft-check-helpers";
import type {
	CollectionBrickConfig,
	CollectionDataFieldConfig,
	CollectionFieldConfig,
	CollectionLeafFieldConfig,
	CollectionNonTabFieldConfig,
} from "@/types/collection-config";
import brickHelpers, { clearTargetFieldErrors } from "@/utils/brick-helpers";
import { upsertRefs } from "@/utils/document-ref-helpers";
import safeDeepEqual from "@/utils/safe-deep-equal";
import { flattenStructuralScopeConfigs } from "@/utils/structural-field-helpers";
import {
	type BrickLayoutItem,
	type BricksEditState,
	createEditStack,
	type EditEntry,
	type EditSource,
	type FieldEditTarget,
} from "./utils/edit-stack";
import {
	type BrickFieldIndex,
	type BrickFieldPath,
	createBrickFieldIndex,
	getFieldAtPath,
	getIndexedFieldPath,
} from "./utils/field-index";
import { createInternalField, ensureFieldsForConfigs } from "./utils/fields";
import { createRefRequests } from "./utils/ref-requests";
import {
	type BrickSnapshot,
	createBricksSnapshot,
	createBuilderBrickStructureSnapshot,
	createContentComparisonSnapshot,
	normalizeGroupOpenState,
} from "./utils/snapshots";

/**
 * Fields-column drag indexes among siblings. Repeater groups also identify their brick index and
 * field path.
 */
export type StructureDrag = {
	repeater?: { brickIndex: number; path: Array<string | number> };
	from: number;
	over: number;
};

export interface BrickData {
	ref: string;
	key: string;
	order: number;
	type: "builder" | "fixed" | "embedded" | "collection-fields";
	open: boolean;
	fields: Array<InternalDocumentField>;
}

interface BrickSnapshotPayload {
	bricks?: Array<BrickData>;
	fields?: Array<InternalDocumentField>;
}

/** Resources that field pickers can add, excluding agents supplied through responses. */
type FieldRefResource = Exclude<RefResource, "agents">;

type AddRefInput = {
	[TResource in FieldRefResource]: {
		resource: TResource;
		ref: RefResourceMap[TResource] | RefResourceMap[TResource][];
	};
}[FieldRefResource];

/** Initializes defaults before a new brick is ever expanded or saved. */
const createBrickFields = (props: {
	brickConfig: CollectionBrickConfig;
	locales: string[];
	collectionLocalized: boolean;
}) => {
	const fields: InternalDocumentField[] = [];
	ensureFieldsForConfigs({
		fields,
		fieldConfigs: props.brickConfig.fields,
		locales: props.locales,
		collectionLocalized: props.collectionLocalized,
	});
	return fields;
};

/**
 * Each document pane owns its content, refs and dirty-state caches. Methods share a draft so reads
 * see writes made before the next flush.
 */
export const createBrickStore = (idPrefix = "") => {
	const [get, set] = createStore<{
		bricks: Array<BrickData>;
		fieldsErrors: Array<FieldError>;
		brickErrors: Array<BrickError>;
		initialSnapshot: BrickSnapshot[] | null;
		autoSaveCounter: number;
		autoSavePaused: boolean;
		relationFieldDragCount: number;
		/** Active fields-column drag shown in the preview. */
		structureDrag: StructureDrag | null;
		locked: boolean;
		/** The saved content the editor's state is based on, sent with saves so one based on content saved since is refused. Null until loaded, or after a save whose content the next load brings. */
		baseContentId: string | null;
		/** The saved content moved on while there were unsaved edits, eg. the agent changed it. Autosave waits until the reader chooses. */
		contentChanged: boolean;
		/** The agent's builder tools or an AI translation changed the content. Autosave waits until the person saves, so they review the changes first. */
		reviewPending: boolean;
		refs: Refs;
		collectionLocalized: boolean;
		documentRevision: number;
		contentRevision: number;
		structureRevision: number;
		snapshotRevision: number;
		/** Advances whenever the undo or redo steps change. */
		editRevision: number;
		reset: () => void;
		setBricks: (
			document?: InternalCollectionDocument,
			collection?: Collection,
		) => void;
		syncBricks: (
			document?: Pick<InternalCollectionDocument, "bricks" | "fields">,
			collection?: Collection,
		) => void;
		applyContent: (props: {
			content: Pick<InternalCollectionDocument, "bricks" | "fields">;
			refs: Refs;
			collection?: Collection;
			/** The agent run making the change, so its reply can offer to undo it. */
			runId: string;
		}) => void;
		/**
		 * Fills in translated values and their sources as one undoable step, pausing autosave until the person saves.
		 * Fields that changed since `submitted`, the content sent for translation, keep their edits.
		 */
		applyTranslations: (
			changes: TranslationChange[],
			submitted: {
				bricks: Array<Pick<BrickData, "ref" | "fields">>;
				fields: InternalDocumentField[];
			},
		) => void;
		/** Records what a field's translation into a locale was made from, eg. when someone marks it as checked. */
		setTranslationSource: (params: {
			brickIndex: number;
			key: string;
			ref?: string;
			repeaterKey?: string;
			contentLocale: string;
			source: TranslationSource;
		}) => void;
		captureInitialSnapshot: (baseline?: BrickSnapshot[]) => void;
		createSnapshotFromPayload: (
			payload: BrickSnapshotPayload,
		) => BrickSnapshot[];
		addBrick: (props: {
			brickConfig: CollectionBrickConfig;
			locales: string[];
			/** The order to insert the brick at, moving later builder bricks down. Appends without one. */
			order?: number;
		}) => string;
		addEmbeddedBrick: (props: {
			brickConfig: CollectionBrickConfig;
			locales: string[];
		}) => string;
		replaceBrickFields: (props: {
			brickIndex: number;
			fields: InternalDocumentField[];
		}) => void;
		removeBrick: (brickIndex: number) => void;
		toggleBrickOpen: (brickIndex: number) => void;
		moveBrick: (props: { brickRef: string; index: number }) => void;
		setFieldValue: (params: {
			brickIndex: number;
			key: string;
			fieldConfig: CollectionLeafFieldConfig;
			repeaterKey?: string;
			ref?: string;
			value: FieldValue;
			contentLocale: string;
			clearFromItemIndex?: number;
		}) => void;
		clearFieldErrors: (params: {
			brickIndex: number;
			key: string;
			fieldConfig: CollectionLeafFieldConfig;
			ref?: string;
			contentLocale: string;
			clearFromItemIndex?: number;
		}) => void;
		addField: (params: {
			brickIndex: number;
			fieldConfig: CollectionDataFieldConfig;
			ref?: string;
			repeaterKey?: string;
			locales: string[];
		}) => InternalDocumentField;
		ensureFields: (params: {
			brickIndex: number;
			fieldConfig: CollectionFieldConfig[];
			locales: string[];
		}) => void;
		addRepeaterGroup: (params: {
			brickIndex: number;
			fieldConfig: CollectionNonTabFieldConfig[];
			key: string;
			ref?: string;
			parentRepeaterKey?: string;
			locales: string[];
			/** The position to insert the group at, moving later groups down. Appends without one. */
			index?: number;
		}) => string | undefined;
		removeRepeaterGroup: (params: {
			brickIndex: number;
			repeaterKey: string;
			targetRef: string;
			ref?: string;
			parentRepeaterKey?: string;
		}) => void;
		moveRepeaterGroup: (params: {
			brickIndex: number;
			repeaterKey: string;
			groupRef: string;
			index: number;
			ref?: string;
			parentRepeaterKey?: string;
		}) => void;
		toggleGroupOpen: (_props: {
			brickIndex: number;
			repeaterKey: string;
			ref: string;
			parentRepeaterKey: string | undefined;
			parentRef: string | undefined;
		}) => void;
		setRefs: (refs?: Refs) => void;
		addRef: (input: AddRefInput) => void;
		addRefs: (refs: Refs) => void;
		mergeDraftCheckResponse: (response: DocumentVersionCheckResponse) => void;
		startRelationFieldDrag: () => void;
		endRelationFieldDrag: () => void;
	}>({
		bricks: [],
		fieldsErrors: [],
		brickErrors: [],
		initialSnapshot: null,
		locked: false,
		baseContentId: null,
		contentChanged: false,
		reviewPending: false,
		autoSaveCounter: 0,
		autoSavePaused: false,
		relationFieldDragCount: 0,
		structureDrag: null,
		collectionLocalized: false,
		documentRevision: 0,
		contentRevision: 0,
		structureRevision: 0,
		snapshotRevision: 0,
		editRevision: 0,
		refs: {},
		/** Clears all document, validation, lookup, dirty-state and undo data between builder sessions. */
		reset() {
			brickFieldIndexes.clear();
			clearInitialSnapshotCaches();
			batchDepth = 0;
			batchBefore = undefined;
			refRequests.reset();
			set((state) => {
				clearEdits(state);
				state.bricks = [];
				state.fieldsErrors = [];
				state.brickErrors = [];
				state.initialSnapshot = null;
				state.autoSaveCounter = 0;
				state.autoSavePaused = false;
				state.relationFieldDragCount = 0;
				state.structureDrag = null;
				state.collectionLocalized = false;
				state.baseContentId = null;
				state.contentChanged = false;
				state.reviewPending = false;
				state.refs = {};
				markDocumentChange(state, { content: true, structure: true });
				state.snapshotRevision += 1;
			});
		},
		/** Records the saved baseline before notifying dirty-state consumers so a successful save becomes clean immediately. */
		captureInitialSnapshot(baseline) {
			set((state) => {
				const nextSnapshot = baseline ?? createBricksSnapshot(state.bricks);
				cacheInitialSnapshots(nextSnapshot);
				//* supplied snapshots may predate current edits, so leave step save status unchanged
				if (!baseline) editStack.markSaved();
				state.initialSnapshot = nextSnapshot;
				state.snapshotRevision += 1;
			});
		},
		/** Creates the canonical baseline shape from a save payload so responses can be compared without rehydrating the store. */
		createSnapshotFromPayload(payload) {
			return createBricksSnapshot([
				{
					ref: "collection-pseudo-brick",
					key: "collection-pseudo-brick",
					order: -1,
					type: "collection-fields",
					open: false,
					fields: structuredClone(snapshot(payload.fields ?? [])),
				},
				...structuredClone(snapshot(payload.bricks ?? [])),
			]);
		},
		applyTranslations(changes, submitted) {
			if (changes.length === 0) return;

			const submittedField = (change: TranslationChange) => {
				const fields =
					change.brick === null
						? submitted.fields
						: submitted.bricks.find((brick) => brick.ref === change.brick)
								?.fields;
				return brickHelpers.getFieldAtContentPath(fields ?? [], change.path);
			};

			set((state) => {
				recordBricks(state, { source: { type: "translation" } }, () => {
					for (const change of changes) {
						const brick = state.bricks.find(
							(item) =>
								item.ref === (change.brick ?? brickHelpers.pseudoBrickRef),
						);
						const field = brick
							? brickHelpers.getFieldAtContentPath(brick.fields, change.path)
							: undefined;
						//* edited or checked while the translation was being made
						const before = submittedField(change);
						if (
							!field ||
							!safeDeepEqual(
								field.translations?.[change.locale] ?? null,
								before?.translations?.[change.locale] ?? null,
							) ||
							!safeDeepEqual(
								field.translationSources?.[change.locale] ?? null,
								before?.translationSources?.[change.locale] ?? null,
							)
						) {
							continue;
						}

						field.translations = {
							...field.translations,
							[change.locale]: change.value,
						};
						field.translationSources = {
							...field.translationSources,
							[change.locale]: change.source,
						};
					}
					state.autoSaveCounter += 1;
					state.reviewPending = true;
					markDocumentChange(state, { content: true });
					rebuildAllBrickFieldIndexes(state);
				});
			});
		},
		setTranslationSource(params) {
			set((state) => {
				recordBricks(state, { brickIndex: params.brickIndex }, () => {
					const field = brickHelpers.findFieldRecursive({
						fields: state.bricks[params.brickIndex].fields,
						targetKey: params.key,
						groupRef: params.ref,
						repeaterKey: params.repeaterKey,
					});
					if (field) {
						field.translationSources = {
							...field.translationSources,
							[params.contentLocale]: params.source,
						};
					}
					state.autoSaveCounter += 1;
					markDocumentChange(state, { content: true });
				});
			});
		},
		// Bricks
		/** Hydrates every brick from the document and collection config, then indexes fields for fast builder access. */
		setBricks(document, collection) {
			set((state) => {
				clearEdits(state);
				state.bricks = brickHelpers.buildBricks({
					document: structuredClone(snapshot(document)),
					collection: structuredClone(snapshot(collection)),
				});
				markDocumentChange(state, { content: true, structure: true });
				rebuildAllBrickFieldIndexes(state);
			});
		},
		/** Reconciles server bricks while preserving open repeater groups so background refreshes do not disrupt editing. */
		syncBricks(document, collection) {
			set((state) => {
				writeSyncedBricks(state, document, collection);
			});
		},
		/** Applies the agent's content as one undoable step while preserving open bricks and groups and pausing autosave until the person saves. */
		applyContent(props) {
			set((state) => {
				recordBricks(
					state,
					{ source: { type: "agent", runId: props.runId } },
					() => {
						writeSyncedBricks(state, props.content, props.collection);
					},
				);
				writeRefs(state, props.refs);
				state.autoSaveCounter += 1;
				state.reviewPending = true;
			});
		},
		/** Adds an initialized builder brick, at the end or at an order, and schedules autosave for the structural change. Returns its ref. */
		addBrick(props) {
			const ref = nanoid();
			set((state) => {
				recordBricks(state, {}, () => {
					const largestOrder = state.bricks.reduce((prev, current) => {
						return prev.order > current.order ? prev : current;
					});
					if (props.order !== undefined) {
						for (const brick of state.bricks) {
							if (brick.type === "builder" && brick.order >= props.order) {
								brick.order += 1;
							}
						}
					}

					state.bricks.push({
						ref,
						key: props.brickConfig.key,
						order: props.order ?? (largestOrder ? largestOrder.order + 1 : 0),
						type: "builder",
						open: false,
						fields: createBrickFields({
							...props,
							collectionLocalized: state.collectionLocalized,
						}),
					});
					state.autoSaveCounter += 1;
					markDocumentChange(state, { content: true, structure: true });
					rebuildBrickFieldIndex(state, state.bricks.length - 1);
				});
			});
			return ref;
		},
		/**
		 * Creates an embedded brick and seeds its fields immediately, since its edit drawer may never open
		 * before saving or previewing.
		 */
		addEmbeddedBrick(props) {
			const ref = nanoid();
			set((state) => {
				const fields = createBrickFields({
					...props,
					collectionLocalized: state.collectionLocalized,
				});

				recordBricks(state, {}, () => {
					state.bricks.push({
						ref,
						key: props.brickConfig.key,
						order: 0,
						type: "embedded",
						open: false,
						fields,
					});
					state.autoSaveCounter += 1;
					markDocumentChange(state, { content: true, structure: true });
					rebuildBrickFieldIndex(state, state.bricks.length - 1);
				});
			});
			return ref;
		},
		/** Replaces one brick's fields and refreshes the derived state used by editing and autosave. */
		replaceBrickFields(props) {
			set((state) => {
				const brick = state.bricks[props.brickIndex];
				if (!brick || safeDeepEqual(brick.fields, props.fields)) return;

				recordBricks(state, { brickIndex: props.brickIndex }, () => {
					brick.fields = structuredClone(snapshot(props.fields));
					state.autoSaveCounter += 1;
					markDocumentChange(state, { content: true });
					rebuildBrickFieldIndex(state, props.brickIndex);
				});
			});
		},
		/** Removes a builder brick and its field index so autosave and dirty checks reflect the structural deletion. */
		removeBrick(brickIndex) {
			set((state) => {
				let brickRemoved = false;
				const removedBrickRef = state.bricks[brickIndex]?.ref;

				recordBricks(state, {}, () => {
					if (state.bricks[brickIndex].type !== "builder") return;
					state.bricks.splice(brickIndex, 1);
					brickRemoved = true;
					state.autoSaveCounter += 1;
					markDocumentChange(state, { content: true, structure: true });
				});
				if (brickRemoved && removedBrickRef) {
					brickFieldIndexes.delete(removedBrickRef);
				}
			});
		},
		/** Toggles a brick's editor-only expansion state without treating it as persisted content. */
		toggleBrickOpen(brickIndex) {
			set((state) => {
				state.bricks[brickIndex].open = state.bricks[brickIndex].open !== true;
			});
		},
		/** Moves a builder brick to a position among the builder bricks, renumbering their order. */
		moveBrick(props) {
			set((state) => {
				const ordered = state.bricks
					.filter((brick) => brick.type === "builder")
					.sort((a, b) => a.order - b.order)
					.map((brick) => brick.ref);
				const from = ordered.indexOf(props.brickRef);
				const index = Math.min(Math.max(props.index, 0), ordered.length - 1);
				if (from === -1 || from === index) return;
				ordered.splice(from, 1);
				ordered.splice(index, 0, props.brickRef);

				recordBricks(state, {}, () => {
					for (const brick of state.bricks) {
						const order = ordered.indexOf(brick.ref);
						if (brick.type === "builder" && order !== -1) {
							brick.order = order;
						}
					}
					state.bricks.sort((a, b) => a.order - b.order);
					state.autoSaveCounter += 1;
					markDocumentChange(state, { content: true, structure: true });
				});
			});
		},
		// Fields
		/** Updates a localized or shared field only when its value changes, recording the step, then clears stale errors and schedules autosave. */
		setFieldValue(params) {
			set((state) => {
				const brickRef = state.bricks[params.brickIndex]?.ref;
				if (brickRef === undefined) return;

				const target: FieldEditTarget = {
					brickRef,
					key: params.key,
					groupRef: params.ref,
					repeaterKey: params.repeaterKey,
					locale:
						params.fieldConfig.localized === true &&
						state.collectionLocalized === true
							? params.contentLocale
							: undefined,
				};
				const written = writeFieldValue(state, {
					brickIndex: params.brickIndex,
					target,
					value: params.value,
					clearFromItemIndex: params.clearFromItemIndex,
				});
				if (!written || batchDepth > 0) return;

				pushEdit(state, {
					kind: "field",
					target,
					before: written.previous,
					after: structuredClone(snapshot(params.value)),
					sourceBefore: written.previousSource,
					source: { type: "user" },
					at: Date.now(),
				});
			});
		},
		/** Clears validation errors for the edited field while retaining errors that belong to other fields or groups. */
		clearFieldErrors(params) {
			set((state) => {
				clearErrors(state, {
					brickIndex: params.brickIndex,
					key: params.key,
					localeCode:
						params.fieldConfig.localized === true &&
						state.collectionLocalized === true
							? params.contentLocale
							: undefined,
					groupRef: params.ref,
					clearFromItemIndex: params.clearFromItemIndex,
				});
			});
		},
		/**
		 * Creates a missing field and refreshes the edit index. The draft may already contain it
		 * before the store flushes.
		 */
		addField(params) {
			let newField!: InternalDocumentField;
			set((state) => {
				newField = createInternalField({
					fieldConfig: params.fieldConfig,
					locales: params.locales,
					collectionLocalized: state.collectionLocalized,
				});
				const isNew = (fields: InternalDocumentField[]) =>
					!fields.some((field) => field.key === newField.key);

				// Field belongs on the brick level
				if (params.ref === undefined) {
					const fields = state.bricks[params.brickIndex].fields;
					if (!isNew(fields)) return;
					fields.push(newField);
					markDocumentChange(state, { content: true });
					rebuildBrickFieldIndex(state, params.brickIndex);
					return;
				}

				const repeaterKey = params.repeaterKey;
				if (repeaterKey === undefined) return;

				const repeaterField = brickHelpers.findFieldRecursive({
					fields: state.bricks[params.brickIndex].fields,
					targetKey: repeaterKey,
					groupRef: params.ref,
				});
				if (repeaterField?.type !== "repeater") return;

				const group = repeaterField.groups?.find(
					(candidate) => candidate.ref === params.ref,
				);
				if (!group || !isNew(group.fields)) return;

				group.fields.push(newField);
				markDocumentChange(state, { content: true });
				rebuildBrickFieldIndex(state, params.brickIndex);
			});
			return newField;
		},
		/** Adds config-defined fields missing from a brick so older documents remain editable after schema changes. */
		ensureFields(params) {
			set((state) => {
				const fieldsAdded = ensureFieldsForConfigs({
					fields: state.bricks[params.brickIndex].fields,
					fieldConfigs: params.fieldConfig,
					locales: params.locales,
					collectionLocalized: state.collectionLocalized,
				});
				if (!fieldsAdded) return;
				markDocumentChange(state, { content: true });
				rebuildBrickFieldIndex(state, params.brickIndex);
			});
		},
		// Groups
		/** Appends an initialized repeater group and refreshes field paths so nested fields stay fast to locate. */
		addRepeaterGroup(params) {
			let groupAdded = false;
			const groupRef = nanoid();

			set((state) => {
				const fieldPath = getBrickFieldPath(state, {
					brickIndex: params.brickIndex,
					key: params.key,
					groupRef: params.ref,
				});

				recordBricks(state, { brickIndex: params.brickIndex }, () => {
					const fields = state.bricks[params.brickIndex].fields;
					const field =
						(fieldPath && getFieldAtPath(fields, fieldPath)) ||
						brickHelpers.findFieldRecursive({
							fields,
							targetKey: params.key,
							groupRef: params.ref,
							repeaterKey: params.parentRepeaterKey,
						});

					if (!field) return;
					if (field.type !== "repeater") return;
					if (field.groups === undefined) field.groups = [];

					const groupFields: InternalDocumentField[] = [];

					for (const field of flattenStructuralScopeConfigs(
						params.fieldConfig,
					)) {
						groupFields.push(
							createInternalField({
								fieldConfig: field,
								locales: params.locales,
								collectionLocalized: state.collectionLocalized,
							}),
						);
					}

					if (field.groups.length === 0) {
						field.groups = [
							{
								ref: groupRef,
								order: 0,
								open: false,
								fields: groupFields,
							},
						];
					} else if (params.index !== undefined) {
						//* groups are renumbered in their current order, with a gap for the new one
						field.groups.sort((a, b) => a.order - b.order);
						field.groups.forEach((group, index) => {
							group.order = index < (params.index ?? 0) ? index : index + 1;
						});
						field.groups.splice(params.index, 0, {
							ref: groupRef,
							order: Math.min(params.index, field.groups.length),
							open: false,
							fields: groupFields,
						});
					} else {
						const largestOrder = field.groups.reduce((prev, current) => {
							return prev.order > current.order ? prev : current;
						});

						field.groups.push({
							ref: groupRef,
							order: largestOrder.order + 1,
							open: false,
							fields: groupFields,
						});
					}
					groupAdded = true;

					state.autoSaveCounter += 1;
					markDocumentChange(state, { content: true });
					rebuildBrickFieldIndex(state, params.brickIndex);
				});
			});
			return groupAdded ? groupRef : undefined;
		},
		/** Removes a repeater group and rebuilds indexed paths so deleted nested fields cannot be resolved later. */
		removeRepeaterGroup(params) {
			set((state) => {
				const fieldPath = getBrickFieldPath(state, {
					brickIndex: params.brickIndex,
					key: params.repeaterKey,
					groupRef: params.ref,
				});

				recordBricks(state, { brickIndex: params.brickIndex }, () => {
					const fields = state.bricks[params.brickIndex].fields;
					const field =
						(fieldPath && getFieldAtPath(fields, fieldPath)) ||
						brickHelpers.findFieldRecursive({
							fields,
							targetKey: params.repeaterKey,
							groupRef: params.ref,
							repeaterKey: params.parentRepeaterKey,
						});

					if (!field) return;
					if (field.type !== "repeater") return;
					if (field.groups === undefined) return;

					const targetGroupIndex = field.groups.findIndex(
						(g) => g.ref === params.targetRef,
					);
					if (targetGroupIndex === -1) return;

					field.groups.splice(targetGroupIndex, 1);
					state.autoSaveCounter += 1;
					markDocumentChange(state, { content: true });
					rebuildBrickFieldIndex(state, params.brickIndex);
				});
			});
		},
		/** Moves a repeater group to a position in its repeater, renumbering the groups' order. */
		moveRepeaterGroup(params) {
			set((state) => {
				const fieldPath = getBrickFieldPath(state, {
					brickIndex: params.brickIndex,
					key: params.repeaterKey,
					groupRef: params.ref,
				});

				recordBricks(state, { brickIndex: params.brickIndex }, () => {
					const fields = state.bricks[params.brickIndex].fields;
					const field =
						(fieldPath && getFieldAtPath(fields, fieldPath)) ||
						brickHelpers.findFieldRecursive({
							fields,
							targetKey: params.repeaterKey,
							groupRef: params.ref,
							repeaterKey: params.parentRepeaterKey,
						});
					if (field?.type !== "repeater" || !field.groups) return;

					field.groups.sort((a, b) => a.order - b.order);
					const from = field.groups.findIndex(
						(group) => group.ref === params.groupRef,
					);
					const index = Math.min(
						Math.max(params.index, 0),
						field.groups.length - 1,
					);
					const [group] = from === -1 ? [] : field.groups.splice(from, 1);
					if (!group) return;
					field.groups.splice(index, 0, group);
					field.groups.forEach((item, order) => {
						item.order = order;
					});
					if (from === index) return;

					state.autoSaveCounter += 1;
					markDocumentChange(state, { content: true });
					rebuildBrickFieldIndex(state, params.brickIndex);
				});
			});
		},
		/** Toggles a repeater group's UI expansion and advances only the revision that tracks editor state. */
		toggleGroupOpen: (props) => {
			set((state) => {
				const fieldPath = getBrickFieldPath(state, {
					brickIndex: props.brickIndex,
					key: props.repeaterKey,
					groupRef: props.parentRef,
				});
				const fields = state.bricks[props.brickIndex].fields;
				const field =
					(fieldPath && getFieldAtPath(fields, fieldPath)) ||
					brickHelpers.findFieldRecursive({
						fields,
						targetKey: props.repeaterKey,
						groupRef: props.parentRef,
						repeaterKey: props.parentRepeaterKey,
					});

				if (!field?.groups) return;

				const group = field.groups.find((g) => g.ref === props.ref);
				if (!group) return;

				group.open = group.open !== true;
				markDocumentChange(state);
			});
		},
		setRefs(responseRefs) {
			refRequests.reset();
			set((state) => {
				state.refs = structuredClone(snapshot(responseRefs ?? {}));
			});
		},
		/** Upserts resolved references by stable identity so newly selected records are available without a refetch. */
		addRef(input) {
			set((state) => {
				writeRef(state, input);
			});
		},
		/** Upserts every resource in a refs response, eg. the media an agent's changes link to. */
		addRefs(refs) {
			set((state) => {
				writeRefs(state, refs);
			});
		},
		/** Merges draft-check field data into existing bricks so validation feedback does not reset editor UI state. */
		mergeDraftCheckResponse(response) {
			set((state) => {
				const collectionFieldsPseudoBrickIndex = state.bricks.findIndex(
					(brick) => brick.type === "collection-fields",
				);
				let fieldsMerged = false;

				if (
					collectionFieldsPseudoBrickIndex !== -1 &&
					response.fields.length > 0
				) {
					mergeDraftCheckFields(
						state.bricks[collectionFieldsPseudoBrickIndex].fields,
						response.fields,
					);
					fieldsMerged = true;
				}

				for (const responseBrick of response.bricks) {
					const responseBrickFields = responseBrick.fields ?? [];
					const brickIndex = state.bricks.findIndex((brick) => {
						if (brick.type === "collection-fields") return false;
						if (brick.type !== responseBrick.type) return false;
						if (brick.key !== responseBrick.key) return false;
						if (brick.type === "builder" || brick.type === "embedded") {
							return brick.ref === responseBrick.ref;
						}
						return true;
					});

					if (brickIndex === -1 || responseBrickFields.length === 0) continue;

					mergeDraftCheckFields(
						state.bricks[brickIndex].fields,
						responseBrickFields,
					);
					fieldsMerged = true;
				}

				if (!fieldsMerged) return;
				markDocumentChange(state, { content: true });
				rebuildAllBrickFieldIndexes(state);
			});
		},
		/** Increments active relation drags so overlapping drag lifecycles keep navigation protection enabled. */
		startRelationFieldDrag() {
			set((state) => {
				state.relationFieldDragCount += 1;
			});
		},
		endRelationFieldDrag() {
			set((state) => {
				state.relationFieldDragCount = Math.max(
					0,
					state.relationFieldDragCount - 1,
				);
			});
		},
	});

	/** The store's draft, which the methods read and write through. */
	type BrickStoreState = typeof get;

	const brickFieldIndexes = new Map<string, BrickFieldIndex>();

	/**
	 * Advances only the dirty-state revisions affected by a mutation. Consumers
	 * can then depend on a small scalar instead of tracking every field read made
	 * while a deep comparison is calculated.
	 */
	const markDocumentChange = (
		state: BrickStoreState,
		props: { content?: boolean; structure?: boolean } = {},
	) => {
		state.documentRevision += 1;
		if (props.content) state.contentRevision += 1;
		if (props.structure) state.structureRevision += 1;
	};

	/** Clears validation errors for one field, at brick level or inside a repeater group, keeping the rest. */
	const clearErrors = (
		state: BrickStoreState,
		target: {
			brickIndex: number;
			key: string;
			localeCode?: string;
			groupRef?: string;
			clearFromItemIndex?: number;
		},
	) => {
		const brick = state.bricks[target.brickIndex];
		if (!brick) return;

		if (brick.type === "collection-fields") {
			const nextErrors = clearTargetFieldErrors(state.fieldsErrors, target);
			state.fieldsErrors = nextErrors;
			return;
		}

		const brickErrorIndex = state.brickErrors.findIndex(
			(error) => error.ref === brick.ref && error.key === brick.key,
		);
		if (brickErrorIndex === -1) return;

		const nextFields = clearTargetFieldErrors(
			state.brickErrors[brickErrorIndex].fields,
			target,
		);
		if (nextFields.length === 0) {
			state.brickErrors.splice(brickErrorIndex, 1);
			return;
		}

		state.brickErrors[brickErrorIndex].fields = nextFields;
	};

	/** Writes shared or localized values without recording undo steps, returning what they replaced on a change or nothing for missing or unchanged fields. */
	const writeFieldValue = (
		state: BrickStoreState,
		props: {
			brickIndex: number;
			target: FieldEditTarget;
			value: InternalDocumentField["value"];
			clearFromItemIndex?: number;
			/** Translation record to preserve, such as on undo. Editing normally clears it. */
			source?: TranslationSource;
		},
	):
		| {
				previous: InternalDocumentField["value"];
				previousSource?: TranslationSource;
		  }
		| undefined => {
		const fieldPath = getBrickFieldPath(state, {
			brickIndex: props.brickIndex,
			key: props.target.key,
			groupRef: props.target.groupRef,
		});
		const fields = state.bricks[props.brickIndex].fields;
		const field =
			(fieldPath && getFieldAtPath(fields, fieldPath)) ||
			brickHelpers.findFieldRecursive({
				fields,
				targetKey: props.target.key,
				groupRef: props.target.groupRef,
				repeaterKey: props.target.repeaterKey,
			});
		if (!field) return undefined;

		const locale = props.target.locale;
		const previous =
			locale !== undefined ? field.translations?.[locale] : field.value;
		if (safeDeepEqual(previous, props.value)) return undefined;

		const previousSource =
			locale !== undefined ? field.translationSources?.[locale] : undefined;
		const written = {
			previous: structuredClone(snapshot(previous)),
			previousSource: previousSource
				? structuredClone(snapshot(previousSource))
				: undefined,
		};
		if (locale !== undefined) {
			if (!field.translations) field.translations = {};
			field.translations[locale] = props.value;
			//* an edited translation is the person's own, which saving records
			if (field.translationSources || props.source) {
				const { [locale]: _edited, ...sources } =
					field.translationSources ?? {};
				field.translationSources = props.source
					? { ...sources, [locale]: props.source }
					: sources;
			}
		} else {
			field.value = props.value;
		}

		clearErrors(state, {
			brickIndex: props.brickIndex,
			key: props.target.key,
			localeCode: props.target.locale,
			groupRef: props.target.groupRef,
			clearFromItemIndex: props.clearFromItemIndex,
		});
		state.autoSaveCounter += 1;
		markDocumentChange(state, { content: true });
		return written;
	};

	/** Reconciles server bricks into the current ones, keeping open repeater groups, without recording undo steps. */
	const writeSyncedBricks = (
		state: BrickStoreState,
		document?: Pick<InternalCollectionDocument, "bricks" | "fields">,
		collection?: Collection,
	) => {
		const nextBricks = brickHelpers.buildBricks({
			document: structuredClone(snapshot(document)),
			collection: structuredClone(snapshot(collection)),
		});
		const currentBySyncKey = new Map(
			state.bricks.map((brick) => [brickHelpers.getBrickSyncKey(brick), brick]),
		);
		const mergedBricks: BrickData[] = [];

		for (const nextBrick of nextBricks) {
			const currentBrick = currentBySyncKey.get(
				brickHelpers.getBrickSyncKey(nextBrick),
			);
			if (!currentBrick) {
				mergedBricks.push(nextBrick);
				continue;
			}

			currentBrick.key = nextBrick.key;
			currentBrick.order = nextBrick.order;
			currentBrick.type = nextBrick.type;
			if (nextBrick.type === "builder" || nextBrick.type === "embedded") {
				currentBrick.ref = nextBrick.ref;
			}
			currentBrick.fields = brickHelpers.preserveRepeaterGroupOpenState(
				nextBrick.fields || [],
				currentBrick.fields || [],
			);
			mergedBricks.push(currentBrick);
		}

		state.bricks = mergedBricks;
		markDocumentChange(state, { content: true, structure: true });
		rebuildAllBrickFieldIndexes(state);
	};

	/** Upserts one resource's references by stable identity. */
	const writeRef = (state: BrickStoreState, input: AddRefInput) => {
		if (input.resource === "documents") {
			state.refs.documents = upsertRefs(
				state.refs.documents,
				input.ref,
				(existing, next) => {
					return (
						existing.collectionKey === next.collectionKey &&
						existing.id === next.id
					);
				},
			);
			return;
		}

		if (input.resource === "media") {
			state.refs.media = upsertRefs(
				state.refs.media,
				input.ref,
				(existing, next) => {
					return existing.id === next.id;
				},
			);
			return;
		}

		if (input.resource === "emails") {
			state.refs.emails = upsertRefs(
				state.refs.emails,
				input.ref,
				(existing, next) => {
					return existing.id === next.id;
				},
			);
			return;
		}

		state.refs.users = upsertRefs(
			state.refs.users,
			input.ref,
			(existing, next) => {
				return existing.id === next.id;
			},
		);
	};

	/** Upserts every resource in a refs response. */
	const writeRefs = (state: BrickStoreState, refs: Refs) => {
		if (refs.documents) {
			writeRef(state, { resource: "documents", ref: refs.documents });
		}
		if (refs.media) writeRef(state, { resource: "media", ref: refs.media });
		if (refs.users) writeRef(state, { resource: "users", ref: refs.users });
		if (refs.emails) writeRef(state, { resource: "emails", ref: refs.emails });
	};

	// ----------------------------------------
	// Edits
	const editStack = createEditStack();
	//* edits made inside a batch are recorded as one step when it ends
	let batchDepth = 0;
	let batchBefore: BricksCapture | undefined;
	const refRequests = createRefRequests({
		refs: () => get.refs,
		locked: () => get.locked,
		addRefs: (refs) => get.addRefs(refs),
	});

	type BricksCapture = {
		layout: BrickLayoutItem[];
		/** The fields a step may change, serialised to tell afterwards whether it did. */
		fields: Map<string, string>;
	};

	/** Notes every brick's position, and the fields of one brick or all of them. */
	const captureBricks = (
		state: BrickStoreState,
		brickIndex?: number,
	): BricksCapture => {
		const fields = new Map<string, string>();
		const layout = state.bricks.map((brick, index): BrickLayoutItem => {
			if (brickIndex === undefined || brickIndex === index) {
				fields.set(brick.ref, JSON.stringify(snapshot(brick.fields)));
			}
			return {
				ref: brick.ref,
				key: brick.key,
				type: brick.type,
				order: brick.order,
			};
		});
		return { layout, fields };
	};

	/** Works out which bricks a step changed, added or removed, or nothing when it changed none. */
	const diffBricks = (
		before: BricksCapture,
		after: BricksCapture,
	):
		| Pick<Extract<EditEntry, { kind: "bricks" }>, "before" | "after">
		| undefined => {
		const beforeFields: BricksEditState["fields"] = {};
		const afterFields: BricksEditState["fields"] = {};
		for (const ref of new Set([
			...before.fields.keys(),
			...after.fields.keys(),
		])) {
			const previous = before.fields.get(ref);
			const next = after.fields.get(ref);
			if (previous === next) continue;

			const previousFields: InternalDocumentField[] | undefined =
				previous === undefined ? undefined : JSON.parse(previous);
			const nextFields: InternalDocumentField[] | undefined =
				next === undefined ? undefined : JSON.parse(next);
			//* repeater items that only opened or closed changed no content
			if (
				previousFields &&
				nextFields &&
				safeDeepEqual(
					normalizeGroupOpenState(previousFields),
					normalizeGroupOpenState(nextFields),
				)
			) {
				continue;
			}
			if (previousFields) beforeFields[ref] = previousFields;
			if (nextFields) afterFields[ref] = nextFields;
		}

		if (
			Object.keys(beforeFields).length === 0 &&
			Object.keys(afterFields).length === 0 &&
			safeDeepEqual(before.layout, after.layout)
		) {
			return undefined;
		}
		return {
			before: { layout: before.layout, fields: beforeFields },
			after: { layout: after.layout, fields: afterFields },
		};
	};

	const pushEdit = (state: BrickStoreState, entry: EditEntry) => {
		editStack.push(entry);
		state.editRevision += 1;
	};

	/** Records the edits made since the batch began as one step, and stops collecting. */
	const commitBatch = (state: BrickStoreState) => {
		if (!batchBefore) return;
		const change = diffBricks(batchBefore, captureBricks(state));
		batchBefore = undefined;
		if (!change) return;
		pushEdit(state, {
			kind: "bricks",
			...change,
			source: { type: "user" },
			at: Date.now(),
		});
	};

	const clearEdits = (state: BrickStoreState) => {
		editStack.clear();
		state.editRevision += 1;
	};

	/** Records structural changes as one step, optionally comparing one brick, with user changes joining batches and agent changes staying separate for chat undo. */
	const recordBricks = (
		state: BrickStoreState,
		props: { source?: EditSource; brickIndex?: number },
		mutate: () => void,
	) => {
		const batching = batchDepth > 0;
		if (batching && (props.source?.type ?? "user") === "user") {
			mutate();
			return;
		}
		//* what the batch collected so far goes first, and it carries on collecting after the agent's or translation's step
		if (batching) commitBatch(state);

		const before = captureBricks(state, props.brickIndex);
		mutate();
		const change = diffBricks(before, captureBricks(state, props.brickIndex));
		if (change) {
			pushEdit(state, {
				kind: "bricks",
				...change,
				source: props.source ?? { type: "user" },
				at: Date.now(),
			});
		}
		if (batching) batchBefore = captureBricks(state);
	};

	/** Puts the bricks back as a step left them, keeping whichever bricks and groups are open now. */
	const applyBricksState = (state: BrickStoreState, edit: BricksEditState) => {
		const current = new Map(state.bricks.map((brick) => [brick.ref, brick]));
		const next = edit.layout.map((item): BrickData => {
			const existing = current.get(item.ref);
			const fields = edit.fields[item.ref];
			return {
				...item,
				open: existing?.open ?? false,
				fields: fields
					? brickHelpers.preserveRepeaterGroupOpenState(
							structuredClone(fields),
							existing?.fields ?? [],
						)
					: (existing?.fields ?? []),
			};
		});
		state.bricks = next;
		state.autoSaveCounter += 1;
		markDocumentChange(state, { content: true, structure: true });
		rebuildAllBrickFieldIndexes(state);
	};

	/** Applies the side of a step that undoing or redoing it leads to. */
	const applyEdit = (
		state: BrickStoreState,
		entry: EditEntry,
		direction: "undo" | "redo",
	) => {
		if (entry.kind === "bricks") {
			applyBricksState(
				state,
				direction === "undo" ? entry.before : entry.after,
			);
			return;
		}

		const brickIndex = state.bricks.findIndex(
			(brick) => brick.ref === entry.target.brickRef,
		);
		if (brickIndex === -1) return;
		writeFieldValue(state, {
			brickIndex,
			target: entry.target,
			value: structuredClone(direction === "undo" ? entry.before : entry.after),
			source: direction === "undo" ? entry.sourceBefore : undefined,
		});
	};

	const stepEdits = (direction: "undo" | "redo") => {
		let entry: EditEntry | undefined;
		set((state) => {
			if (state.locked) return;
			entry = direction === "undo" ? editStack.undo() : editStack.redo();
			if (!entry) return;

			applyEdit(state, entry, direction);
			//* redoing unsaved agent or translation edits requires review before autosave resumes
			if (
				direction === "redo" &&
				entry.source.type !== "user" &&
				!entry.saved
			) {
				state.reviewPending = true;
			}
			state.editRevision += 1;
		});
		return entry;
	};

	/** Undo and redo for the pane's content, with steps the builder and the agent's tools record as they edit. */
	const edits = {
		/** Steps back and returns the step for the builder to show, or nothing when there is none or the pane is locked. */
		undo: () => stepEdits("undo"),
		redo: () => stepEdits("redo"),
		canUndo: () => {
			get.editRevision;
			return editStack.peekUndo() !== undefined;
		},
		canRedo: () => {
			get.editRevision;
			return editStack.peekRedo() !== undefined;
		},
		/** The step undo would take next. */
		peekUndo: () => {
			get.editRevision;
			return editStack.peekUndo();
		},
		/** Drops every step, eg. once content saved elsewhere replaces what they were made against. */
		clear: () => {
			set((state) => {
				clearEdits(state);
			});
		},
		/** Holds the steps made until `endBatch`, which records them as one, eg. edits made in a drawer. */
		beginBatch: () => {
			if (batchDepth++ !== 0) return;
			//* read through the draft, so edits made just before are part of the starting point
			set((state) => {
				batchBefore = captureBricks(state);
			});
		},
		endBatch: () => {
			if (batchDepth === 0) return;
			if (--batchDepth !== 0) return;
			set((state) => {
				commitBatch(state);
			});
		},
	};

	const rebuildBrickFieldIndex = (
		state: BrickStoreState,
		brickIndex: number,
	) => {
		const brick = state.bricks[brickIndex];
		if (!brick) return;
		brickFieldIndexes.set(brick.ref, createBrickFieldIndex(brick.fields));
	};

	const rebuildAllBrickFieldIndexes = (state: BrickStoreState) => {
		brickFieldIndexes.clear();
		for (const brick of state.bricks) {
			brickFieldIndexes.set(brick.ref, createBrickFieldIndex(brick.fields));
		}
	};

	/**
	 * Returns a validated field path, lazily rebuilding the brick index when the
	 * store was populated through a lower-level test or development helper.
	 */
	const getBrickFieldPath = (
		state: BrickStoreState,
		props: {
			brickIndex: number;
			key: string;
			groupRef?: string;
		},
	): BrickFieldPath | undefined => {
		const brick = state.bricks[props.brickIndex];
		if (!brick) return undefined;

		let index = brickFieldIndexes.get(brick.ref);
		if (!index) {
			index = createBrickFieldIndex(brick.fields);
			brickFieldIndexes.set(brick.ref, index);
		}

		let path = getIndexedFieldPath(index, props.key, props.groupRef);
		let indexedField = path ? getFieldAtPath(brick.fields, path) : undefined;
		if (indexedField?.key === props.key) return path;

		index = createBrickFieldIndex(brick.fields);
		brickFieldIndexes.set(brick.ref, index);
		path = getIndexedFieldPath(index, props.key, props.groupRef);
		indexedField = path ? getFieldAtPath(brick.fields, path) : undefined;
		return indexedField?.key === props.key ? path : undefined;
	};

	let cachedInitialSnapshot: BrickSnapshot[] | null = null;
	let cachedInitialContentSnapshot: ReturnType<
		typeof createContentComparisonSnapshot
	> | null = null;
	let cachedInitialStructureSnapshot: ReturnType<
		typeof createBuilderBrickStructureSnapshot
	> | null = null;

	/** Drops saved baselines when the builder resets so dirty checks cannot reuse another document's state. */
	const clearInitialSnapshotCaches = () => {
		cachedInitialSnapshot = null;
		cachedInitialContentSnapshot = null;
		cachedInitialStructureSnapshot = null;
	};

	/** Precomputes each baseline representation once when a save completes. */
	const cacheInitialSnapshots = (baseline: BrickSnapshot[]) => {
		cachedInitialSnapshot = baseline;
		cachedInitialContentSnapshot = createContentComparisonSnapshot(baseline);
		cachedInitialStructureSnapshot =
			createBuilderBrickStructureSnapshot(baseline);
	};

	interface DirtyComparisonCache {
		revision: number;
		snapshotRevision: number;
		value: boolean;
	}

	/** Creates an invalidated comparison cache so the first read always computes the current dirty state. */
	const createEmptyDirtyComparisonCache = (): DirtyComparisonCache => ({
		revision: -1,
		snapshotRevision: -1,
		value: false,
	});

	const documentDirtyCache = createEmptyDirtyComparisonCache();
	const contentDirtyCache = createEmptyDirtyComparisonCache();
	const structureDirtyCache = createEmptyDirtyComparisonCache();

	/** Lazily restores derived saved baselines when callers provide the initial snapshot through lower-level store access. */
	const ensureInitialSnapshotCaches = () => {
		if (get.initialSnapshot === null) {
			clearInitialSnapshotCaches();
			return;
		}
		if (cachedInitialSnapshot !== null) return;

		cacheInitialSnapshots(
			JSON.parse(
				JSON.stringify(snapshot(get.initialSnapshot)),
			) as BrickSnapshot[],
		);
	};

	/** Compares the complete current builder state with its saved baseline for navigation and status indicators. */
	const calculateDocumentMutated = (): boolean => {
		ensureInitialSnapshotCaches();
		if (cachedInitialSnapshot === null) {
			return get.bricks.some(
				(brick) => brick.type === "builder" || brick.fields.length > 0,
			);
		}
		return !safeDeepEqual(
			createBricksSnapshot(get.bricks),
			cachedInitialSnapshot,
		);
	};

	/**
	 * Runs one deep document comparison per mutation revision, then shares the
	 * result across the save button, navigation guard, autosave, and preview.
	 */
	const getDocumentMutated = (): boolean => {
		const revision = get.documentRevision;
		const snapshotRevision = get.snapshotRevision;
		if (
			documentDirtyCache.revision === revision &&
			documentDirtyCache.snapshotRevision === snapshotRevision
		) {
			return documentDirtyCache.value;
		}

		documentDirtyCache.revision = revision;
		documentDirtyCache.snapshotRevision = snapshotRevision;
		documentDirtyCache.value = untrack(calculateDocumentMutated);
		return documentDirtyCache.value;
	};

	/** Detects unsaved content while ignoring UI-only repeater state. */
	const getDocumentContentMutated = (): boolean => {
		const hasInitialSnapshot = get.initialSnapshot !== null;
		const revision = hasInitialSnapshot
			? get.contentRevision
			: get.documentRevision;
		const snapshotRevision = get.snapshotRevision;
		if (
			contentDirtyCache.revision === revision &&
			contentDirtyCache.snapshotRevision === snapshotRevision
		) {
			return contentDirtyCache.value;
		}

		contentDirtyCache.revision = revision;
		contentDirtyCache.snapshotRevision = snapshotRevision;
		contentDirtyCache.value = untrack(() => {
			ensureInitialSnapshotCaches();
			if (cachedInitialContentSnapshot === null) {
				return calculateDocumentMutated();
			}
			return !safeDeepEqual(
				createContentComparisonSnapshot(createBricksSnapshot(get.bricks)),
				cachedInitialContentSnapshot,
			);
		});
		return contentDirtyCache.value;
	};

	/** Detects unsaved builder additions, removals, or order changes. */
	const getBuilderBrickStructureMutated = (): boolean => {
		const revision = get.structureRevision;
		const snapshotRevision = get.snapshotRevision;
		if (
			structureDirtyCache.revision === revision &&
			structureDirtyCache.snapshotRevision === snapshotRevision
		) {
			return structureDirtyCache.value;
		}

		structureDirtyCache.revision = revision;
		structureDirtyCache.snapshotRevision = snapshotRevision;
		structureDirtyCache.value = untrack(() => {
			ensureInitialSnapshotCaches();
			const current = createBuilderBrickStructureSnapshot(get.bricks);
			if (cachedInitialStructureSnapshot === null) return current.length > 0;
			return !safeDeepEqual(current, cachedInitialStructureSnapshot);
		});
		return structureDirtyCache.value;
	};

	const brickStore = {
		idPrefix,
		get,
		set,
		edits,
		/** Fetches missing display data for linked field values. */
		requestRefs: refRequests.request,
		getDocumentMutated,
		getDocumentContentMutated,
		getBuilderBrickStructureMutated,
	};

	return brickStore;
};

const brickStore = createBrickStore();
export default brickStore;
