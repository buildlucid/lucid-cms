import type { Deploy } from "@types";
import {
	type Accessor,
	createEffect,
	createMemo,
	createSignal,
} from "solid-js";

/**
 * The time deploy summaries are worked out from. It ticks each second while a deploy runs, for
 * its elapsed clock and progress ring, and each half minute otherwise, for relative times.
 */
export const useDeployClock = (
	deploys: Accessor<Deploy[]>,
): Accessor<number> => {
	const [now, setNow] = createSignal(Date.now());
	const deploying = createMemo(() =>
		deploys().some((deploy) => deploy.runningRun !== null),
	);

	createEffect(deploying, (running) => {
		const interval = setInterval(
			() => setNow(Date.now()),
			running ? 1_000 : 30_000,
		);
		setNow(Date.now());
		return () => {
			clearInterval(interval);
		};
	});

	return now;
};
