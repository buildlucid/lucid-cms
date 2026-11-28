import { expect, test } from "vitest";
import parseAddressList from "./parse-address-list.js";

test("splits address lists, keeping display names and commas inside them", () => {
	expect(
		parseAddressList(
			'"Doe, Jane" <jane@example.com>, team@example.com, Support <support@example.com>, "Jo \\"JJ, Jr" <jo@example.com>,',
		),
	).toEqual([
		{ email: "jane@example.com", name: "Doe, Jane" },
		"team@example.com",
		{ email: "support@example.com", name: "Support" },
		{ email: "jo@example.com", name: 'Jo "JJ, Jr' },
	]);
});
