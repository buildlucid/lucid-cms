import { describe, expect, test, vi } from "vitest";
import { STORED_RENDER_TIMEOUT_MS } from "../constants.js";
import coalesceRenders from "./coalesce-renders.js";

const page = { body: "<h1>Home</h1>", contentType: "text/html", tokens: {} };

describe("coalesceRenders", () => {
	test("renders a page once while requests for it overlap, then again afterwards", async () => {
		const finishes: Array<() => void> = [];
		const render = vi.fn(
			() =>
				new Promise<typeof page>((resolve) => {
					finishes.push(() => resolve(page));
				}),
		);

		const first = coalesceRenders("home", render);
		const second = coalesceRenders("home", render);
		const other = coalesceRenders("about", render);
		expect(render).toHaveBeenCalledTimes(2);

		for (const finish of finishes) finish();
		await expect(first).resolves.toBe(page);
		await expect(second).resolves.toBe(page);
		await expect(other).resolves.toBe(page);

		coalesceRenders("home", render);
		expect(render).toHaveBeenCalledTimes(3);
	});

	test("lets every waiting request see a failed render, then tries again", async () => {
		const render = vi
			.fn<() => Promise<typeof page>>()
			.mockRejectedValueOnce(new Error("Boom"))
			.mockResolvedValueOnce(page);

		const first = coalesceRenders("blog", render);
		const second = coalesceRenders("blog", render);
		await expect(first).rejects.toThrow("Boom");
		await expect(second).rejects.toThrow("Boom");

		await expect(coalesceRenders("blog", render)).resolves.toBe(page);
	});

	test("aborts and fails a render that runs out of time, then tries again", async () => {
		vi.useFakeTimers();
		try {
			const signals: AbortSignal[] = [];
			const render = vi.fn((signal: AbortSignal) => {
				signals.push(signal);
				return new Promise<typeof page>(() => {});
			});

			const failed = expect(coalesceRenders("slow", render)).rejects.toThrow(
				"took longer",
			);
			await vi.advanceTimersByTimeAsync(STORED_RENDER_TIMEOUT_MS);
			await failed;
			expect(signals[0]?.aborted).toBe(true);

			coalesceRenders("slow", render);
			expect(render).toHaveBeenCalledTimes(2);
		} finally {
			vi.useRealTimers();
		}
	});

	test("renders again when an earlier render outlived its time limit without failing", () => {
		vi.useFakeTimers();
		try {
			const render = vi.fn(() => new Promise<typeof page>(() => {}));

			coalesceRenders("stranded", render);
			// The clock moves on but its timer never runs, as when Workers stop the request that started it.
			vi.setSystemTime(Date.now() + STORED_RENDER_TIMEOUT_MS);
			coalesceRenders("stranded", render);

			expect(render).toHaveBeenCalledTimes(2);
		} finally {
			vi.useRealTimers();
		}
	});
});
