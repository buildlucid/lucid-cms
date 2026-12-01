import { flush, snapshot } from "solid-js";
import { describe, expect, test } from "vitest";
import type { CollectionLeafFieldConfig } from "@/types/collection-config";
import { createBrickStore } from "./brickStore";

const titleConfig: CollectionLeafFieldConfig = {
	type: "text",
	key: "title",
	details: { label: { type: "lucid.literal", value: "Title" } },
	localized: true,
};

/** A store holding one builder brick with a localized title and a repeater of links. */
const createStore = () => {
	const store = createBrickStore();
	store.set((state) => {
		state.collectionLocalized = true;
		state.bricks = [
			{
				key: "collection-pseudo-brick",
				ref: "collection-pseudo-brick",
				type: "collection-fields",
				open: false,
				order: -1,
				fields: [],
			},
			{
				key: "hero",
				ref: "hero",
				type: "builder",
				open: true,
				order: 0,
				fields: [
					{ key: "title", type: "text", translations: { en: "Original" } },
					{
						key: "links",
						type: "repeater",
						groups: [
							{
								ref: "link-1",
								order: 0,
								open: true,
								fields: [{ key: "label", type: "text", value: "Docs" }],
							},
						],
					},
				],
			},
		];
	});
	store.get.captureInitialSnapshot();
	flush();
	return store;
};

const setTitle = (store: ReturnType<typeof createStore>, value: string) => {
	store.get.setFieldValue({
		brickIndex: 1,
		key: "title",
		fieldConfig: titleConfig,
		value,
		contentLocale: "en",
	});
	flush();
};

const title = (store: ReturnType<typeof createStore>) =>
	store.get.bricks[1]?.fields[0]?.translations?.en;

test("comparison content, dirty state and locks are independent of the editable pane", () => {
	const left = createBrickStore();
	const right = createBrickStore("comparison-");
	const brick = {
		key: "hero",
		ref: "hero",
		type: "builder" as const,
		open: true,
		order: 0,
		fields: [{ key: "title", type: "text" as const, value: "Original" }],
	};
	left.set((state) => {
		state.bricks = [structuredClone(brick)];
	});
	right.set((state) => {
		state.bricks = [structuredClone(brick)];
	});
	left.get.captureInitialSnapshot();
	right.get.captureInitialSnapshot();
	right.set((state) => {
		state.locked = true;
	});
	left.set((state) => {
		state.bricks[0].fields[0].value = "Changed";
	});
	flush();
	expect(left.getDocumentMutated()).toBe(true);
	expect(right.getDocumentMutated()).toBe(false);
	expect(right.get.bricks[0]?.fields[0]?.value).toBe("Original");
	expect(left.get.locked).toBe(false);
	right.get.reset();
	flush();
	expect(left.get.bricks[0]?.fields[0]?.value).toBe("Changed");
});

describe("undo and redo", () => {
	test("a field edit steps back to the value it replaced, in its language, and forward again", () => {
		const store = createStore();
		setTitle(store, "Changed");
		expect(store.edits.canUndo()).toBe(true);
		expect(store.getDocumentMutated()).toBe(true);

		const undone = store.edits.undo();
		flush();
		expect(undone).toMatchObject({
			kind: "field",
			target: { brickRef: "hero", key: "title", locale: "en" },
		});
		expect(title(store)).toBe("Original");
		expect(store.getDocumentMutated()).toBe(false);
		expect(store.edits.canRedo()).toBe(true);

		store.edits.redo();
		flush();
		expect(title(store)).toBe("Changed");
		expect(store.edits.canRedo()).toBe(false);
	});

	test("undoing an edit clears its stale validation error and counts as an edit for autosave", () => {
		const store = createStore();
		setTitle(store, "Changed");
		store.set((state) => {
			state.brickErrors = [
				{
					ref: "hero",
					key: "hero",
					order: 0,
					fields: [
						{
							key: "title",
							localeCode: "en",
							message: { type: "lucid.literal", value: "Too long" },
						},
					],
				},
			];
		});
		flush();
		const counter = store.get.autoSaveCounter;

		store.edits.undo();
		flush();
		expect(store.get.brickErrors).toEqual([]);
		expect(store.get.autoSaveCounter).toBe(counter + 1);
	});

	test("removing a brick steps back to it in its place, keeping groups open as they are now", () => {
		const store = createStore();
		store.get.removeBrick(1);
		flush();
		expect(store.get.bricks).toHaveLength(1);

		store.edits.undo();
		flush();
		expect(store.get.bricks[1]).toMatchObject({
			ref: "hero",
			type: "builder",
			order: 0,
		});
		expect(title(store)).toBe("Original");
		expect(store.get.bricks[1]?.fields[1]?.groups?.[0]?.ref).toBe("link-1");

		store.edits.redo();
		flush();
		expect(store.get.bricks).toHaveLength(1);
	});

	test("a repeater item added and removed again comes back through undo", () => {
		const store = createStore();
		store.get.addRepeaterGroup({
			brickIndex: 1,
			fieldConfig: [],
			key: "links",
			locales: ["en"],
		});
		flush();
		const groups = () => store.get.bricks[1]?.fields[1]?.groups ?? [];
		expect(groups()).toHaveLength(2);
		store.get.removeRepeaterGroup({
			brickIndex: 1,
			repeaterKey: "links",
			targetRef: "link-1",
		});
		flush();
		expect(groups()).toHaveLength(1);

		store.edits.undo();
		flush();
		expect(groups().map((group) => group.ref)).toEqual([
			"link-1",
			groups()[1]?.ref,
		]);
		store.edits.undo();
		flush();
		expect(groups()).toHaveLength(1);
		expect(store.edits.canUndo()).toBe(false);
	});

	test("the agent's content applies as one step carrying its run", () => {
		const store = createStore();
		store.get.applyContent({
			content: {
				fields: [],
				bricks: [
					{
						id: -1,
						ref: "hero",
						key: "hero",
						order: 0,
						type: "builder",
						open: false,
						fields: [
							{ key: "title", type: "text", translations: { en: "Rewritten" } },
							{ key: "links", type: "repeater", groups: [] },
						],
					},
				],
			},
			refs: {},
			runId: "run-1",
		});
		flush();
		expect(title(store)).toBe("Rewritten");
		expect(store.edits.peekUndo()).toMatchObject({
			kind: "bricks",
			source: { type: "agent", runId: "run-1" },
		});

		store.edits.undo();
		flush();
		expect(title(store)).toBe("Original");
		expect(store.get.bricks[1]?.fields[1]?.groups).toHaveLength(1);
	});

	test("edits made in a batch undo as one step, and none when they were reverted", () => {
		const store = createStore();
		store.edits.beginBatch();
		setTitle(store, "Draft");
		store.get.addRepeaterGroup({
			brickIndex: 1,
			fieldConfig: [],
			key: "links",
			locales: ["en"],
		});
		store.edits.endBatch();
		flush();
		expect(store.get.bricks[1]?.fields[1]?.groups).toHaveLength(2);

		store.edits.undo();
		flush();
		expect(title(store)).toBe("Original");
		expect(store.get.bricks[1]?.fields[1]?.groups).toHaveLength(1);
		expect(store.edits.canUndo()).toBe(false);

		store.edits.beginBatch();
		setTitle(store, "Draft");
		setTitle(store, "Original");
		store.edits.endBatch();
		expect(store.edits.canUndo()).toBe(false);
	});

	test("a batch that only opened or closed repeater items records nothing", () => {
		const store = createStore();
		store.edits.beginBatch();
		store.get.toggleGroupOpen({
			brickIndex: 1,
			repeaterKey: "links",
			ref: "link-1",
			parentRepeaterKey: undefined,
			parentRef: undefined,
		});
		store.edits.endBatch();

		expect(store.edits.canUndo()).toBe(false);
	});

	test("the agent's content applied during a batch stays its own step, and the batch carries on", () => {
		const store = createStore();
		store.edits.beginBatch();
		setTitle(store, "Draft");
		store.get.applyContent({
			content: {
				fields: [],
				bricks: [
					{
						id: 1,
						ref: "hero",
						key: "hero",
						order: 0,
						type: "builder",
						open: false,
						fields: [
							{ key: "title", type: "text", translations: { en: "Draft" } },
							{ key: "links", type: "repeater", groups: [] },
						],
					},
				],
			},
			refs: {},
			runId: "run-1",
		});
		setTitle(store, "Final");
		store.edits.endBatch();

		expect(store.edits.undo()).toMatchObject({ source: { type: "user" } });
		flush();
		expect(title(store)).toBe("Draft");
		expect(store.edits.undo()).toMatchObject({
			source: { type: "agent", runId: "run-1" },
		});
		expect(store.edits.undo()).toMatchObject({ source: { type: "user" } });
		flush();
		expect(title(store)).toBe("Original");
	});

	test("a reset ends a batch left open, so later edits are recorded", () => {
		const store = createStore();
		store.edits.beginBatch();
		store.get.reset();
		const { bricks } = createStore().get;
		store.set((state) => {
			state.collectionLocalized = true;
			state.bricks = structuredClone(snapshot(bricks));
		});

		setTitle(store, "Changed");
		expect(store.edits.canUndo()).toBe(true);
	});

	test("redoing the agent's step pauses autosave again until the person reviews it", () => {
		const store = createStore();
		store.get.applyContent({
			content: { fields: [], bricks: [] },
			refs: {},
			runId: "run-1",
		});
		store.edits.undo();
		store.set((state) => {
			state.reviewPending = false;
		});

		store.edits.redo();
		flush();
		expect(store.get.reviewPending).toBe(true);
	});

	test("redoing the agent's step after it was saved keeps autosave on", () => {
		const store = createStore();
		store.get.applyContent({
			content: { fields: [], bricks: [] },
			refs: {},
			runId: "run-1",
		});
		store.get.captureInitialSnapshot();
		store.set((state) => {
			state.reviewPending = false;
		});
		store.edits.undo();

		store.edits.redo();
		flush();
		expect(store.get.reviewPending).toBe(false);
	});

	test("filling in translations pauses autosave until the person reviews them", () => {
		const store = createStore();
		store.get.applyTranslations(
			[
				{
					brick: "hero",
					path: ["title"],
					locale: "fr",
					value: "Bonjour",
					source: { source: "source-hash", origin: "ai", output: "output" },
				},
			],
			{ bricks: structuredClone(snapshot(store.get.bricks)), fields: [] },
		);
		flush();

		expect(store.get.bricks[1]?.fields[0]?.translations?.fr).toBe("Bonjour");
		expect(store.get.reviewPending).toBe(true);
	});

	test("saved content syncing back keeps the steps, while loading a document or locking the pane leaves nothing to undo", () => {
		const store = createStore();
		setTitle(store, "Changed");
		store.get.syncBricks({
			fields: [],
			bricks: [
				{
					id: 1,
					ref: "hero",
					key: "hero",
					order: 0,
					type: "builder",
					open: false,
					fields: [
						{ key: "title", type: "text", translations: { en: "Changed" } },
					],
				},
			],
		});
		expect(store.edits.canUndo()).toBe(true);

		store.get.setBricks();
		expect(store.edits.canUndo()).toBe(false);

		const { bricks } = createStore().get;
		store.set((state) => {
			state.bricks = structuredClone(snapshot(bricks));
		});
		setTitle(store, "Changed");
		store.set((state) => {
			state.locked = true;
		});
		expect(store.edits.undo()).toBeUndefined();
		flush();
		expect(title(store)).toBe("Changed");
	});
});

test("a brick added at an order moves the builder bricks from there down", () => {
	const store = createStore();
	const brickConfig = {
		key: "cta",
		fields: [],
	} as unknown as Parameters<typeof store.get.addBrick>[0]["brickConfig"];
	const last = store.get.addBrick({ brickConfig, locales: ["en"] });
	const first = store.get.addBrick({ brickConfig, locales: ["en"], order: 0 });
	flush();

	const orders = Object.fromEntries(
		store.get.bricks.map((brick) => [brick.ref, brick.order]),
	);
	expect(orders).toEqual({
		"collection-pseudo-brick": -1,
		[first]: 0,
		hero: 1,
		[last]: 2,
	});
});

test("bricks and repeater groups move to a position, and groups can be added at one", () => {
	const store = createStore();
	const labelConfig: CollectionLeafFieldConfig = {
		type: "text",
		key: "label",
		details: { label: { type: "lucid.literal", value: "Label" } },
	};
	const linkRefs = () =>
		store.get.bricks
			.find((brick) => brick.ref === "hero")
			?.fields[1]?.groups?.map((group) => [group.ref, group.order]);

	const first = store.get.addRepeaterGroup({
		brickIndex: 1,
		fieldConfig: [labelConfig],
		key: "links",
		locales: ["en"],
		index: 0,
	});
	flush();
	expect(linkRefs()).toEqual([
		[first, 0],
		["link-1", 1],
	]);
	store.get.moveRepeaterGroup({
		brickIndex: 1,
		repeaterKey: "links",
		groupRef: "link-1",
		index: 0,
	});
	flush();
	expect(linkRefs()).toEqual([
		["link-1", 0],
		[first, 1],
	]);

	const brickConfig = {
		key: "cta",
		fields: [],
	} as unknown as Parameters<typeof store.get.addBrick>[0]["brickConfig"];
	const cta = store.get.addBrick({ brickConfig, locales: ["en"] });
	store.get.moveBrick({ brickRef: cta, index: 0 });
	flush();
	expect(
		store.get.bricks
			.filter((brick) => brick.type === "builder")
			.map((brick) => [brick.ref, brick.order]),
	).toEqual([
		[cta, 0],
		["hero", 1],
	]);
});
