import { LucidError } from "@lucidcms/core/runtime";
import type { LucidInvocation } from "@lucidcms/core/types";

const invocationSymbol = Symbol.for("@lucidcms/astro:invocation");

type InvocationLocals = {
	[invocationSymbol]?: Promise<LucidInvocation>;
};

/** Finished requests cannot start new invocations. */
const finished = new WeakSet<object>();

/**
 * Cleans up invocations when Astro discards a response without reading or cancelling it, such as
 * on an i18n redirect.
 */
const dropped =
	typeof FinalizationRegistry === "function"
		? new FinalizationRegistry<Promise<LucidInvocation>>((invocation) => {
				invocation.then((started) => started.destroy()).catch(() => {});
			})
		: undefined;

/** Creates or reuses the toolkit invocation on `Astro.locals`, keeping live resources within the current request. */
export const getRequestInvocation = (
	locals: object,
	create: () => Promise<LucidInvocation>,
) => {
	const target = locals as InvocationLocals;
	const existing = target[invocationSymbol];
	if (existing) return existing;
	if (finished.has(locals)) {
		return Promise.reject(
			new LucidError({
				message:
					"This request's response has finished, so it can no longer use Lucid's toolkit.",
			}),
		);
	}

	const invocation = create();
	Object.defineProperty(target, invocationSymbol, {
		value: invocation,
		configurable: true,
	});
	dropped?.register(locals, invocation, locals);
	// A failed start isn't kept, so a later call in the request can try again.
	invocation.catch(() => {
		dropped?.unregister(locals);
		delete target[invocationSymbol];
	});

	return invocation;
};

/** Returns whether the current Astro request created an invocation. */
export const hasRequestInvocation = (locals: object) =>
	invocationSymbol in locals;

/** Destroys the invocation the current Astro request created, if any. */
export const destroyRequestInvocation = async (locals: object) => {
	const target = locals as InvocationLocals;
	const invocation = target[invocationSymbol];
	if (!invocation) return;

	dropped?.unregister(locals);
	delete target[invocationSymbol];
	await (await invocation.catch(() => undefined))?.destroy();
};

/** Destroys the request's invocation once its response has finished, and stops components still rendering from starting another. */
export const finishRequestInvocation = (locals: object) => {
	finished.add(locals);
	return destroyRequestInvocation(locals);
};
