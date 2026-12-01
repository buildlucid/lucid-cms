import {
	createMemo,
	createSignal,
	Errored,
	For,
	isPending,
	Loading,
	onSettled,
	Show,
} from "solid-js";

type SearchHit = {
	id: string;
	title?: string;
	path?: string;
};

/** Fetches matching published pages. Route errors go to `Errored`. */
const fetchHits = async (query: string, locale: string) => {
	const url = new URL("/api/v1/content/e/site-search", location.origin);
	url.search = new URLSearchParams({ query, locale }).toString();
	const response = await fetch(url, {
		headers: { Accept: "application/json" },
	});
	if (!response.ok) throw new Error(`Search failed with ${response.status}.`);
	const body: { data: SearchHit[] } = await response.json();
	return body.data;
};

/** Searches published pages via the public `/api/v1/content/e/site-search` route; the form submits `?q=` without JavaScript for the island to read on load. */
export default function Search(props: {
	locale: string;
	labels: {
		field: string;
		submit: string;
		searching: string;
		empty: string;
		failed: string;
	};
}) {
	const [query, setQuery] = createSignal("");
	//* Skip empty searches to keep server rendering synchronous.
	const results = createMemo(() => {
		const value = query();
		return value ? fetchHits(value, props.locale) : undefined;
	});

	onSettled(() => {
		setQuery(new URLSearchParams(location.search).get("q")?.trim() ?? "");
	});

	const submit = (event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
		event.preventDefault();
		const value = String(new FormData(event.currentTarget).get("q")).trim();
		history.replaceState(
			null,
			"",
			value ? `?q=${encodeURIComponent(value)}` : location.pathname,
		);
		setQuery(value);
	};

	return (
		<div class="search">
			<search>
				<form class="search__form" onSubmit={submit}>
					<label class="visually-hidden" for="search-query">
						{props.labels.field}
					</label>
					<input
						id="search-query"
						name="q"
						type="search"
						value={query()}
						placeholder={props.labels.field}
						required
					/>
					<button type="submit">{props.labels.submit}</button>
				</form>
			</search>
			<div aria-live="polite">
				<Errored fallback={<p>{props.labels.failed}</p>}>
					<Loading fallback={<p>{props.labels.searching}</p>}>
						<Show
							when={!isPending(() => results())}
							fallback={<p>{props.labels.searching}</p>}
						>
							<Show when={results()}>
								{(hits) => (
									<Show
										when={hits().length > 0}
										fallback={<p>{props.labels.empty}</p>}
									>
										<ul class="search__results">
											<For each={hits()}>
												{(hit) => (
													<li>
														<a href={hit.path}>{hit.title || hit.path}</a>
													</li>
												)}
											</For>
										</ul>
									</Show>
								)}
							</Show>
						</Show>
					</Loading>
				</Errored>
			</div>
		</div>
	);
}
