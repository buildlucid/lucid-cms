import { expect, test } from "vitest";
import createLimiter from "./create-limiter.js";

test("runs at most max tasks at once, in the order they arrive", async () => {
	const limit = createLimiter(2);
	const started: number[] = [];
	const finish = [0, 1, 2, 3].map(() => Promise.withResolvers<void>());

	const runs = finish.map((task, index) =>
		limit(async () => {
			started.push(index);
			await task.promise;
		}),
	);
	await new Promise((resolve) => setTimeout(resolve));
	expect(started).toEqual([0, 1]);

	finish[1]?.resolve();
	await new Promise((resolve) => setTimeout(resolve));
	expect(started).toEqual([0, 1, 2]);

	for (const task of finish) task.resolve();
	await Promise.all(runs);
	expect(started).toEqual([0, 1, 2, 3]);
});

test("frees the slot when a task fails", async () => {
	const limit = createLimiter(1);

	await expect(
		limit(async () => {
			throw new Error("failed");
		}),
	).rejects.toThrow("failed");

	expect(await limit(async () => "ran")).toBe("ran");
});
