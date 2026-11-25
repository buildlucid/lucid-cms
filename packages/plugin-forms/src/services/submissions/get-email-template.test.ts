import { describe, expect, test } from "vitest";
import getEmailTemplate from "./get-email-template.js";

describe("a form's email template", () => {
	test("is its own when the project has one, or else the shared one", () => {
		const config = {
			email: {
				simulate: true,
				resendWindowDays: 0,
				templates: {
					"forms-submission": "",
					"forms-submission-contact": "",
				},
			},
		};

		expect(getEmailTemplate(config, "contact")).toBe(
			"forms-submission-contact",
		);
		expect(getEmailTemplate(config, "newsletter")).toBe("forms-submission");
	});
});
