import type { QueryObserverResult } from "@tanstack/solid-query";
import {
	type Accessor,
	createEffect,
	createMemo,
	createSignal,
	onCleanup,
} from "solid-js";
import { memoFields } from "@/utils/memo-fields";

/** Observer methods shared by regular and infinite queries. */
type Observer<TOptions, TResult> = {
	setOptions: (options: TOptions) => void;
	getOptimisticResult: (options: TOptions) => TResult;
	getCurrentQuery: () => { queryHash: string };
	subscribe: (listener: (result: TResult) => void) => () => void;
};

export type ObservedResult<TResult> = TResult & {
	/**
	 * Hash of the key that produced the displayed data, including placeholders. Different keys can
	 * share the same data object.
	 */
	readonly dataHash: string | undefined;
};

/** Exposes observer results as Solid state with one memo per field. */
export const observeQuery = <
	TOptions extends { queryHash: string },
	TResult extends QueryObserverResult<unknown, unknown>,
>(
	observer: Observer<TOptions, TResult>,
	options: Accessor<TOptions>,
) => {
	// ----------------------------------------
	// State & Hooks
	//* Observer notifications can arrive during Solid computation.
	const [version, setVersion] = createSignal(0, { ownedWrite: true });
	//* Track the last real result key for placeholder data, including updates Solid batches.
	let lastResultHash: string | undefined;

	// ----------------------------------------
	// Memos
	const view = createMemo((): ObservedResult<TResult> => {
		version();
		const current = options();
		//* Read the result for the new options before the observer switches.
		const result = observer.getOptimisticResult(current);
		if (result.data !== undefined && !result.isPlaceholderData) {
			lastResultHash = current.queryHash;
		}
		return {
			...result,
			dataHash:
				result.data === undefined
					? undefined
					: result.isPlaceholderData
						? lastResultHash
						: current.queryHash,
		};
	});

	// ----------------------------------------
	// Effects
	onCleanup(
		observer.subscribe((result) => {
			if (result.data !== undefined && !result.isPlaceholderData) {
				lastResultHash = observer.getCurrentQuery().queryHash;
			}
			setVersion((value) => value + 1);
		}),
	);
	createEffect(
		options,
		(next) => {
			observer.setOptions(next);
		},
		{ defer: true },
	);

	// ----------------------------------------
	// Return
	return memoFields(view);
};
