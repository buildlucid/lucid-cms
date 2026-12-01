import { createRoot, createSignal, createStore, flush } from "solid-js";
import { expect, test } from "vitest";
import useScopedListState from "./useScopedListState";

const setup = () =>
	createRoot((dispose) => {
		const [scope, setScope] = createSignal("a");
		const [query, setQuery] = createStore({
			dataHash: "a-1",
			isLoading: false,
			isPlaceholderData: false,
			isSuccess: true,
		});
		const list = useScopedListState(query, scope);

		return { dispose, list, setQuery, setScope };
	});

test("rows kept for a new page of the same record are stale", () => {
	const { dispose, list, setQuery } = setup();
	flush();

	setQuery((query) => {
		query.isPlaceholderData = true;
	});
	flush();

	expect(list.stale()).toBe(true);
	expect(list.loading()).toBe(false);
	dispose();
});

test("rows kept from another record count as loading until its own arrive", () => {
	const { dispose, list, setQuery, setScope } = setup();
	flush();

	//* the record changes a moment before the query catches up
	setScope("b");
	flush();
	setQuery((query) => {
		query.isPlaceholderData = true;
	});
	flush();

	expect(list.loading()).toBe(true);
	expect(list.stale()).toBe(false);

	//* the record's own rows arrive
	setQuery((query) => {
		query.dataHash = "b-1";
		query.isPlaceholderData = false;
	});
	flush();
	setQuery((query) => {
		query.isPlaceholderData = true;
	});
	flush();

	expect(list.loading()).toBe(false);
	expect(list.stale()).toBe(true);
	dispose();
});
