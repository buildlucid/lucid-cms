import type { LucidHonoContext } from "@lucidcms/core/types";
import type { FormConfirmation } from "../types.js";

const parse = (value: string | undefined, base?: string): URL | null => {
	try {
		return new URL(value ?? "", base);
	} catch {
		return null;
	}
};

/**
 * Uses a same-origin `_return` URL, including its fragment, to recover the referring page when
 * cross-origin submissions only send an origin. Falls back to the referrer.
 */
const readReturnPage = (
	hono: LucidHonoContext,
	returnUrl: string | null,
): URL | null => {
	const referer = parse(hono.req.header("referer"));
	const origin = parse(hono.req.header("origin"))?.origin ?? referer?.origin;
	if (returnUrl !== null && origin !== undefined) {
		const page = parse(returnUrl, origin);
		if (page?.origin === origin) return page;
	}

	return referer;
};

/**
 * Resolves the configured success redirect against the return page, or adds the form key and
 * sent/error status to that page. Returns null when no destination can be resolved.
 */
const resolveReturnUrl = (
	hono: LucidHonoContext,
	props: {
		key: string;
		returnUrl: string | null;
		outcome: { confirmation: FormConfirmation } | { error: true };
	},
): string | null => {
	const page = readReturnPage(hono, props.returnUrl);
	const { outcome } = props;
	if ("confirmation" in outcome && outcome.confirmation.type === "redirect") {
		return (
			parse(outcome.confirmation.url, page?.toString())?.toString() ?? null
		);
	}
	if (page === null) return null;

	page.searchParams.set("form", props.key);
	page.searchParams.set("status", "error" in outcome ? "error" : "sent");
	return page.toString();
};

export default resolveReturnUrl;
