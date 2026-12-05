import { createRoot, createSignal, flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import brickStore from "@/store/brickStore/brickStore";
import { useDocumentAutoSave } from "./useDocumentAutoSave";

type AutoSaveProps = Parameters<typeof useDocumentAutoSave>[0];

describe("draft validation after reverting edits", () => {
	let dispose = () => {};
	beforeEach(() => {
		vi.useFakeTimers();
		brickStore.get.reset();
		brickStore.set((state) => {
			state.bricks = [
				{
					key: "seo",
					ref: "seo",
					type: "fixed",
					open: true,
					order: 0,
					fields: [{ key: "metadata", type: "repeater", groups: [] }],
				},
			];
		});
		brickStore.get.captureInitialSnapshot();
	});
	afterEach(() => {
		dispose();
		brickStore.get.reset();
		vi.useRealTimers();
	});

	it.each([true, false])(
		"rechecks a removed invalid group with autosave %s",
		async (autoSaveActive) => {
			const check = vi
				.fn<AutoSaveProps["checkSingleVersionMutation"]["action"]["mutate"]>()
				.mockRejectedValueOnce(new Error("Invalid repeater group"))
				.mockResolvedValue({
					data: { fields: [], bricks: [] },
				});
			const save =
				vi.fn<
					AutoSaveProps["updateSingleVersionMutation"]["action"]["mutate"]
				>();
			createRoot((cleanup) => {
				dispose = cleanup;
				useDocumentAutoSave({
					checkSingleVersionMutation: {
						action: { isPending: false, mutate: check },
					},
					updateSingleVersionMutation: {
						action: { isPending: false, mutate: save },
					},
					collection: () => ({ key: "page" }),
					document: () => ({ id: 1, versionId: 1 }),
					hasDraftSyncPermission: () => true,
					autoSaveActive: () => autoSaveActive,
					isSaving: () => false,
				});
			});
			await vi.advanceTimersByTimeAsync(1000);
			expect(check).not.toHaveBeenCalled();

			brickStore.get.addRepeaterGroup({
				brickIndex: 0,
				key: "metadata",
				fieldConfig: [],
				locales: [],
			});
			await vi.advanceTimersByTimeAsync(1000);
			expect(check).toHaveBeenCalledTimes(1);
			expect(save).not.toHaveBeenCalled();
			await vi.advanceTimersByTimeAsync(1000);
			expect(check).toHaveBeenCalledTimes(1);

			const group = brickStore.get.bricks[0]?.fields[0]?.groups?.[0];
			if (!group) throw new Error("Expected the new repeater group");
			brickStore.get.removeRepeaterGroup({
				brickIndex: 0,
				repeaterKey: "metadata",
				targetRef: group.ref,
			});
			flush();
			expect(brickStore.getDocumentMutated()).toBe(false);
			await vi.advanceTimersByTimeAsync(1000);
			expect(check).toHaveBeenCalledTimes(2);
			expect(
				check.mock.lastCall?.[0].body.bricks?.[0]?.fields[0]?.groups,
			).toEqual([]);
			expect(save).not.toHaveBeenCalled();
			await vi.advanceTimersByTimeAsync(1000);
			expect(check).toHaveBeenCalledTimes(2);
		},
	);
	it("pauses an in-flight validation during alignment and resumes autosave when cancelled", async () => {
		const response = {
			data: { fields: [], bricks: [] },
		};
		let complete: (() => void) | undefined;
		const check = vi
			.fn<AutoSaveProps["checkSingleVersionMutation"]["action"]["mutate"]>()
			.mockImplementationOnce(
				() =>
					new Promise((resolve) => {
						complete = () => resolve(response);
					}),
			)
			.mockResolvedValue(response);
		const save =
			vi.fn<AutoSaveProps["updateSingleVersionMutation"]["action"]["mutate"]>();
		createRoot((cleanup) => {
			dispose = cleanup;
			useDocumentAutoSave({
				checkSingleVersionMutation: {
					action: { isPending: false, mutate: check },
				},
				updateSingleVersionMutation: {
					action: { isPending: false, mutate: save },
				},
				collection: () => ({ key: "page" }),
				document: () => ({ id: 1, versionId: 1 }),
				hasDraftSyncPermission: () => true,
				autoSaveActive: () => true,
				isSaving: () => false,
			});
		});
		brickStore.get.addRepeaterGroup({
			brickIndex: 0,
			key: "metadata",
			fieldConfig: [],
			locales: [],
		});
		await vi.advanceTimersByTimeAsync(1000);
		expect(check).toHaveBeenCalledTimes(1);
		brickStore.set((state) => {
			state.autoSavePaused = true;
		});
		if (!complete) throw new Error("Expected draft validation to start");
		complete();
		await vi.advanceTimersByTimeAsync(0);
		expect(save).not.toHaveBeenCalled();
		brickStore.set((state) => {
			state.autoSavePaused = false;
		});
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).toHaveBeenCalledTimes(1);
	});
	it("waits for a manual save, then syncs edits made during it to the version it made", async () => {
		const check = vi
			.fn<AutoSaveProps["checkSingleVersionMutation"]["action"]["mutate"]>()
			.mockResolvedValue({ data: { fields: [], bricks: [] } });
		const save =
			vi.fn<AutoSaveProps["updateSingleVersionMutation"]["action"]["mutate"]>();
		const [isSaving, setIsSaving] = createSignal(true);
		const [versionId, setVersionId] = createSignal(1);
		createRoot((cleanup) => {
			dispose = cleanup;
			useDocumentAutoSave({
				checkSingleVersionMutation: {
					action: { isPending: false, mutate: check },
				},
				updateSingleVersionMutation: {
					action: { isPending: false, mutate: save },
				},
				collection: () => ({ key: "page" }),
				document: () => ({ id: 1, versionId: versionId() }),
				hasDraftSyncPermission: () => true,
				autoSaveActive: () => true,
				isSaving,
			});
		});
		brickStore.get.addRepeaterGroup({
			brickIndex: 0,
			key: "metadata",
			fieldConfig: [],
			locales: [],
		});
		await vi.advanceTimersByTimeAsync(1000);
		expect(check).not.toHaveBeenCalled();

		//* Autosave waits for the saved version to load.
		setVersionId(2);
		setIsSaving(false);
		flush();
		await vi.advanceTimersByTimeAsync(1000);
		expect(save).toHaveBeenCalledTimes(1);
		expect(save.mock.lastCall?.[0].versionId).toBe(2);
	});
});
