import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, requires, test } from "#harness/playwright";
import {
	CONTACT_FORM_KEY,
	FORMS_EVERY_EMAIL,
} from "#shared/config/fragments/forms";
import { createDocument } from "#shared/helpers/documents";
import {
	contactAnswers,
	FORMS_KEY,
	findSubmission,
	formBuilder,
	formPath,
	type FormResponse,
	SUBMISSIONS_KEY,
	submitForm,
	uniqueFormKey,
} from "#shared/helpers/forms";

test.describe("forms in the admin", () => {
	requires("plugin:forms");

	test("shows a submission's answers under their fields' labels", async ({
		page,
		lucid,
	}) => {
		const admin = await lucid.admin();
		const answers = contactAnswers({ message: "Is the workshop still on?" });
		await submitForm(lucid, CONTACT_FORM_KEY, answers);
		const submission = await findSubmission(admin, answers.email as string);

		await page.goto(
			`/admin/collections/${SUBMISSIONS_KEY}/latest/${submission?.id}`,
		);

		const answer = (label: string) =>
			page.locator("dl > div").filter({
				has: page.locator("dt", { hasText: new RegExp(`^${label}$`) }),
			});
		await expect(answer("Your name")).toContainText("Ada Lovelace");
		await expect(answer("Message")).toContainText("Is the workshop still on?");
		await expect(answer("Topic")).toContainText("sales");
	});

	test("previews the form being built, with its fields picked on the page", async ({
		page,
		lucid,
	}) => {
		const admin = await lucid.admin();
		const build = formBuilder(lucid);
		const id = await createDocument(
			admin,
			FORMS_KEY,
			build.form({
				key: uniqueFormKey("previewed"),
				bricks: [
					build.field(0, "text", { key: "first", label: "First name" }),
					build.field(1, "select", {
						key: "plan",
						label: "Plan",
						settings: [build.choices(["free", "paid"])],
					}),
				],
			}),
		);

		await page.goto(`/admin/collections/${FORMS_KEY}/latest/${id}`);
		await expect(page.getByRole("button", { name: "Add Field" })).toBeVisible();
		//* closed bricks say which field they are, rather than only its type
		await expect(page.getByTestId("form-field-summary")).toHaveText([
			"First name",
			"Plan",
		]);
		await page.getByRole("tab", { name: /^Preview/ }).click();

		//* the page stands in for the website's own form, so the builder offers no link to it
		await expect(page.getByRole("button", { name: "Refresh" })).toHaveCount(0);
		const preview = page.frameLocator('iframe[name="lucid-preview"]');
		await expect(preview.getByLabel("First name")).toBeVisible();
		await expect(preview.getByLabel("Plan")).toContainText("PAID");
		await expect(preview.getByRole("button", { name: "Send" })).toBeVisible();
		//* each field is marked as the brick it comes from, which is what lets the page pick and move it
		await expect(preview.locator("[data-field][data-lucid-edit]")).toHaveCount(
			2,
		);
	});

	test("previews in the admin's theme, following it when it changes", async ({
		page,
		lucid,
	}) => {
		const admin = await lucid.admin();
		const build = formBuilder(lucid);
		const id = await createDocument(
			admin,
			FORMS_KEY,
			build.form({
				key: uniqueFormKey("themed"),
				bricks: [build.field(0, "text", { key: "first", label: "First name" })],
			}),
		);

		//* the admin follows the device's theme until someone picks one
		await page.emulateMedia({ colorScheme: "light" });
		await page.goto(`/admin/collections/${FORMS_KEY}/latest/${id}`);
		await page.getByRole("tab", { name: /^Preview/ }).click();

		const preview = page.frameLocator('iframe[name="lucid-preview"]');
		await expect(preview.locator("html")).toHaveAttribute(
			"data-theme",
			"light",
		);
		await page.emulateMedia({ colorScheme: "dark" });
		await expect(preview.locator("html")).toHaveAttribute("data-theme", "dark");
		await expect(preview.getByLabel("First name")).toBeVisible();
	});

	test("says in a form's sidebar who the config also emails, and offers a submission link per email", async ({
		page,
		lucid,
	}) => {
		const admin = await lucid.admin();
		const build = formBuilder(lucid);
		const id = await createDocument(
			admin,
			FORMS_KEY,
			build.form({
				key: uniqueFormKey("emailed"),
				bricks: [build.field(0, "email", { key: "email", required: true })],
				fields: [
					{
						key: "emails",
						type: "repeater",
						groups: [
							{
								ref: "email-0",
								order: 0,
								fields: [
									{ key: "to", type: "text", value: "team@example.com" },
									build.text("subject", "New inquiry"),
								],
							},
						],
					},
				],
			}),
		);

		await page.goto(`/admin/collections/${FORMS_KEY}/latest/${id}`);

		//* the sidebar gives way to the preview, which forms open with
		await page.getByRole("tab", { name: "Fields Only" }).click();
		await page.getByRole("tab", { name: "Emails" }).click();

		await expect(page.getByTestId("form-plugin-emails")).toHaveText(
			FORMS_EVERY_EMAIL,
		);
		await page.getByRole("button", { name: "Expand", exact: true }).click();
		await expect(
			page.getByText("Include a link to the submission"),
		).toBeVisible();
	});

	test("sends in place with @lucidclient/forms, showing the server's refusals beside their fields", async ({
		page,
		lucid,
	}) => {
		const read = await lucid
			.session()
			.request<FormResponse>({ path: formPath(CONTACT_FORM_KEY) });
		//* the package's built files, served beside the page so its module imports resolve
		const client = path.dirname(
			fileURLToPath(import.meta.resolve("@lucidclient/forms")),
		);
		await page.route("**/__forms/**", (route) =>
			route.fulfill({
				path: path.join(
					client,
					path.basename(new URL(route.request().url()).pathname),
				),
			}),
		);
		const form = read.body.data;
		const field = (name: string, label: string, control: string) =>
			`<div data-form--field="${name}"><label for="contact-${name}">${label}</label>${control}<p data-form--error="${name}"></p></div>`;
		//* on the CMS's origin, which the form posts to
		await page.goto(formPath(CONTACT_FORM_KEY));
		//* a website's own markup, without `required`, so the server's checks answer rather than the library's
		await page.setContent(
			`<form data-form="${form.key}" action="${form.action}" method="post"><div data-form--status></div>${field(
				"name",
				"Your name",
				'<input id="contact-name" name="name">',
			)}${field(
				"email",
				"Email",
				'<input id="contact-email" name="email" type="email">',
			)}${field(
				"message",
				"Message",
				'<textarea id="contact-message" name="message"></textarea>',
			)}${field(
				"terms",
				"I agree",
				'<input id="contact-terms" name="terms" type="checkbox">',
			)}<input type="hidden" name="${form.honeypot}"><button>Send</button><div data-form--sent hidden><p>Sent</p></div></form>`,
		);
		await page.addScriptTag({
			type: "module",
			content: 'import forms from "/__forms/index.js"; forms.init();',
		});
		await expect(page.locator("form")).toHaveAttribute("data-form--ready", "");

		await page.getByRole("button", { name: "Send" }).click();
		await expect(page.locator('[data-form--error="name"]')).toBeVisible();
		await expect(page.locator("#contact-name")).toHaveAttribute(
			"aria-invalid",
			"true",
		);

		await page.locator("#contact-name").fill("Ada Lovelace");
		await page
			.locator("#contact-email")
			.fill(`ada-${crypto.randomUUID()}@example.com`);
		await page.locator("#contact-message").fill("Hello from the page");
		await page.locator("#contact-terms").check();
		await page.getByRole("button", { name: "Send" }).click();

		await expect(page.locator("[data-form--sent]")).toBeVisible();
		await expect(page.locator("[data-form--sent]")).toBeFocused();
	});
});
