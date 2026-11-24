import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderForm } from "@lucidcms/forms";
import { expect, requires, test } from "#harness/playwright";
import { CONTACT_FORM_KEY } from "#shared/config/fragments/forms";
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
					build.field(0, "text", { name: "first", label: "First name" }),
					build.field(1, "select", {
						name: "plan",
						label: "Plan",
						settings: [build.choices(["free", "paid"])],
					}),
				],
			}),
		);

		await page.goto(`/admin/collections/${FORMS_KEY}/latest/${id}`);
		await expect(page.getByRole("button", { name: "Add Field" })).toBeVisible();
		await page.getByTitle(/^Preview/).click();

		const preview = page.frameLocator('iframe[name="lucid-preview"]');
		await expect(preview.getByLabel("First name")).toBeVisible();
		await expect(preview.getByLabel("Plan")).toContainText("PAID");
		await expect(preview.getByRole("button", { name: "Send" })).toBeVisible();
		//* each field is marked as the brick it comes from, which is what lets the page pick and move it
		await expect(
			preview.locator("[data-form--field][data-lucid-edit]"),
		).toHaveCount(2);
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
				bricks: [
					build.field(0, "text", { name: "first", label: "First name" }),
				],
			}),
		);

		//* the admin follows the device's theme until someone picks one
		await page.emulateMedia({ colorScheme: "light" });
		await page.goto(`/admin/collections/${FORMS_KEY}/latest/${id}`);
		await page.getByTitle(/^Preview/).click();

		const preview = page.frameLocator('iframe[name="lucid-preview"]');
		await expect(preview.locator("html")).toHaveAttribute(
			"data-theme",
			"light",
		);
		await page.emulateMedia({ colorScheme: "dark" });
		await expect(preview.locator("html")).toHaveAttribute("data-theme", "dark");
		await expect(preview.getByLabel("First name")).toBeVisible();
	});

	test("shows the markup websites get for a form", async ({ page, lucid }) => {
		const admin = await lucid.admin();
		const build = formBuilder(lucid);
		const key = uniqueFormKey("markup");
		const id = await createDocument(
			admin,
			FORMS_KEY,
			build.form({
				key,
				bricks: [
					build.field(0, "text", { name: "first", label: "First name" }),
				],
			}),
		);

		await page.goto(`/admin/collections/${FORMS_KEY}/latest/${id}`);
		await page.getByTitle(/^Preview/).click();
		await page.getByRole("button", { name: "Form markup" }).click();

		const modal = page.getByRole("dialog");
		await expect(modal.locator("[data-code-block]")).toContainText(
			`data-form="${key}"`,
		);
		await modal.getByRole("tab", { name: "Send it" }).click();
		await expect(modal.locator("[data-code-block]")).toContainText(
			"forms.init();",
		);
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
		//* on the CMS's origin, which the form posts to
		await page.goto(formPath(CONTACT_FORM_KEY));
		await page.setContent(
			renderForm(read.body.data as Parameters<typeof renderForm>[0]),
		);
		//* past the library's own checks, to reach the server's
		await page.locator("[required]").evaluateAll((controls) => {
			for (const control of controls) control.removeAttribute("required");
		});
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
