import { expect, test } from "vitest";
import resolveReturnUrl from "./resolve-return-url.js";

test("returns a browser to the page the form names, keeping its fragment", () => {
	const headers: Record<string, string> = {
		origin: "https://example.com",
		referer: "https://example.com/",
	};
	const hono = { req: { header: (name: string) => headers[name] } } as never;
	const back = (returnUrl: string | null) =>
		resolveReturnUrl(hono, {
			key: "contact",
			returnUrl,
			outcome: { confirmation: { type: "message", message: "Thanks" } },
		});

	expect(back(null)).toBe("https://example.com/?form=contact&status=sent");
	//* browsers never send a fragment, so only the form's own `_return` can land on the form
	expect(back("/contact#enquiry")).toBe(
		"https://example.com/contact?form=contact&status=sent#enquiry",
	);
});
