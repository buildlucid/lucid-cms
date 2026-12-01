import { render } from "@solidjs/web";
import { QueryClient } from "@tanstack/solid-query";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { useMutation } from "./useMutation";

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

let dispose: (() => void) | undefined;
afterEach(() => {
	dispose?.();
	dispose = undefined;
	document.body.innerHTML = "";
});

const mount = (onSuccess?: () => void) => {
	const [label, setLabel] = createSignal("open");
	const client = new QueryClient();
	const element = document.createElement("div");
	document.body.append(element);
	let mutation!: ReturnType<typeof useMutation<string>>;
	dispose = render(() => {
		mutation = useMutation(
			() => ({
				mutationFn: async () => {
					await tick(20);
					return "saved";
				},
				onSuccess,
			}),
			() => client,
		);
		return (
			<p>
				{label()} {mutation.isPending ? "pending" : "idle"}{" "}
				{mutation.data ?? "none"}
			</p>
		);
	}, element);
	return { element, setLabel, mutation: () => mutation };
};

describe("useMutation", () => {
	it("lands a write made beside mutate without waiting for the mutation", async () => {
		const { element, setLabel, mutation } = mount();

		setTimeout(() => {
			setLabel("closed");
			void mutation().mutate();
		});
		await tick(5);
		flush();
		expect(element.textContent).toContain("closed pending");

		await tick(40);
		flush();
		expect(element.textContent).toContain("closed idle saved");
	});

	it("lets go of a submission still in flight on reset, skipping the callbacks passed to mutate", async () => {
		let optionCallbacks = 0;
		let callCallbacks = 0;
		const { element, mutation } = mount(() => {
			optionCallbacks++;
		});

		void mutation().mutate(undefined, {
			onSuccess: () => {
				callCallbacks++;
			},
		});
		await tick(5);
		mutation().reset();
		await tick(40);
		flush();

		expect(element.textContent).toContain("idle none");
		expect(optionCallbacks).toBe(1);
		expect(callCallbacks).toBe(0);
	});
});
