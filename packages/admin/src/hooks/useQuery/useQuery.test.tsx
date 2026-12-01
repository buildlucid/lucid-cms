import { render } from "@solidjs/web";
import { hashKey, keepPreviousData, QueryClient } from "@tanstack/solid-query";
import { createEffect, createRoot, createSignal, flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { useQuery } from "./useQuery";

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

let dispose: (() => void) | undefined;
afterEach(() => {
	dispose?.();
	dispose = undefined;
	document.body.innerHTML = "";
});

/** Renders a sibling to detect whether the data read suspends. */
const mount = (options: Parameters<typeof useQuery<string>>[0]) => {
	const client = new QueryClient();
	const element = document.createElement("div");
	document.body.append(element);
	let query!: ReturnType<typeof useQuery<string>>;
	dispose = render(() => {
		query = useQuery(options, () => client);
		return (
			<p>
				sibling {query.data ?? "none"} {query.isPlaceholderData ? "kept" : ""}
				{query.isLoading || query.isFetching ? "busy" : "idle"}
			</p>
		);
	}, element);
	return { element, query: () => query };
};

describe("useQuery", () => {
	it("reads a disabled query with nothing cached as idle and empty, without holding the render", async () => {
		const { element } = mount(() => ({
			queryKey: ["disabled"],
			queryFn: async () => "loaded",
			enabled: false,
		}));
		await tick();
		flush();

		expect(element.textContent).toContain("sibling none");
		expect(element.textContent).toContain("idle");
	});

	it("shows a refetch in flight beside the result it keeps", async () => {
		let version = 0;
		const { element, query } = mount(() => ({
			queryKey: ["refetch"],
			queryFn: async () => {
				await tick(20);
				version++;
				return `version ${version}`;
			},
		}));
		await tick(40);
		flush();
		expect(element.textContent).toContain("sibling version 1");

		void query().refetch();
		await tick(5);
		flush();
		expect(element.textContent).toContain("sibling version 1");
		expect(element.textContent).toContain("busy");

		await tick(40);
		flush();
		expect(element.textContent).toContain("sibling version 2");
		expect(element.textContent).toContain("idle");
	});

	it("lands a write made beside an invalidation without waiting for the refetch", async () => {
		const [label, setLabel] = createSignal("open");
		const client = new QueryClient();
		const element = document.createElement("div");
		document.body.append(element);
		let version = 0;
		dispose = render(() => {
			const query = useQuery(
				() => ({
					queryKey: ["invalidated"],
					queryFn: async () => {
						await tick(20);
						return `version ${++version}`;
					},
				}),
				() => client,
			);
			return (
				<p>
					{label()} {query.data ?? "none"}
				</p>
			);
		}, element);
		await tick(40);
		flush();

		setTimeout(() => {
			setLabel("closed");
			void client.invalidateQueries({ queryKey: ["invalidated"] });
		});
		await tick(5);
		flush();
		expect(element.textContent).toContain("closed version 1");

		await tick(40);
		flush();
		expect(element.textContent).toContain("closed version 2");
	});

	it("keeps the last result as placeholder data while a new key loads", async () => {
		const [page, setPage] = createSignal(1);
		const { element, query } = mount(() => ({
			queryKey: ["page", page()],
			queryFn: async () => {
				await tick(10);
				return `page ${page()}`;
			},
			placeholderData: keepPreviousData,
		}));
		await tick(30);
		flush();
		expect(element.textContent).toContain("sibling page 1");

		setPage(2);
		await tick();
		flush();
		expect(element.textContent).toContain("sibling page 1 kept");
		//* Check that placeholder rows keep their source key.
		expect(query().dataHash).toBe(hashKey(["page", 1]));

		await tick(30);
		flush();
		expect(element.textContent).toContain("sibling page 2");
		expect(element.textContent).not.toContain("kept");
	});

	it("only reruns readers of data when the data changes, not as a refetch starts and lands", async () => {
		const client = new QueryClient();
		let runs = 0;
		let query!: ReturnType<typeof useQuery<string>>;
		createRoot((rootDispose) => {
			dispose = rootDispose;
			query = useQuery(
				() => ({
					queryKey: ["unchanged"],
					queryFn: async () => {
						await tick(10);
						return "same";
					},
				}),
				() => client,
			);
			createEffect(
				() => query.data,
				() => {
					runs++;
				},
			);
		});
		await tick(30);
		flush();
		const settledRuns = runs;

		void query.refetch();
		await tick(30);
		flush();

		expect(runs).toBe(settledRuns);
	});

	it("uses the client's default query function", async () => {
		const client = new QueryClient({
			defaultOptions: { queries: { queryFn: async () => "from defaults" } },
		});
		let query!: ReturnType<typeof useQuery<string>>;
		createRoot((rootDispose) => {
			dispose = rootDispose;
			query = useQuery(
				() => ({ queryKey: ["defaulted"] }),
				() => client,
			);
		});
		await tick(10);
		flush();

		expect(query.data).toBe("from defaults");
	});

	it("keeps every field, dataHash included, when the result is spread", async () => {
		const { query } = mount(() => ({
			queryKey: ["spread"],
			queryFn: async () => "loaded",
		}));
		await tick(10);
		flush();

		const spread = { ...query() };
		expect(spread.data).toBe("loaded");
		expect(spread.dataHash).toBe(hashKey(["spread"]));
	});
});
