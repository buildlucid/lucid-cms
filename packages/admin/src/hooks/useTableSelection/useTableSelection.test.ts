import { createRoot, flush } from "solid-js";
import { describe, expect, it } from "vitest";
import { useTableSelection } from "./useTableSelection";

const pageOne = [{ id: 1 }, { id: 2 }];
const pageTwo = [{ id: 3 }, { id: 4 }];

describe("useTableSelection", () => {
	it("keeps rows from other pages when a page is selected or cleared", () => {
		const { selection, dispose } = createRoot((dispose) => ({
			selection: useTableSelection<{ id: number }>(),
			dispose,
		}));

		selection.toggle(pageOne[0]);
		selection.set(pageTwo, true);
		flush();
		expect(selection.rows().map((row) => row.id)).toEqual([1, 3, 4]);

		selection.set(pageTwo, false);
		flush();
		expect(selection.rows().map((row) => row.id)).toEqual([1]);

		selection.toggle(pageOne[0]);
		flush();
		expect(selection.count()).toBe(0);
		dispose();
	});
});
