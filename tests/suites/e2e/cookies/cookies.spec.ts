import { expect, requires, test } from "#harness/playwright";
import {
	COOKIE_SETTINGS_KEY,
	cookieSettings,
	saveCookieSettings,
} from "#shared/helpers/cookies";

test.describe("cookie consent in the admin", () => {
	requires("plugin:cookies");

	test("previews the banner and the preferences together, with their text picked on the page", async ({
		page,
		lucid,
	}) => {
		const id = await saveCookieSettings(
			await lucid.admin(),
			cookieSettings({
				consentVersion: "1",
				bannerTitle: "Cookies on Example",
			}),
		);

		await page.goto(`/admin/collections/${COOKIE_SETTINGS_KEY}/latest/${id}`);
		//* recording is on, so the settings offer its records
		await expect(
			page.getByRole("button", { name: "Export CSV" }),
		).toBeVisible();
		await page.getByRole("tab", { name: /^Preview/ }).click();

		//* the page stands in for the website's own banner, so the builder offers no link to it
		await expect(page.getByRole("button", { name: "Refresh" })).toHaveCount(0);
		await expect(
			page.getByRole("button", { name: "Edit on page" }),
		).toHaveCount(0);
		const preview = page.frameLocator('iframe[name="lucid-preview"]');
		await expect(
			preview.getByRole("heading", { name: "Cookies on Example" }),
		).toBeVisible();
		await expect(
			preview.getByRole("button", { name: "Accept all" }),
		).toBeVisible();
		//* the preferences are drawn open beneath the banner, as nothing here opens them
		await expect(
			preview.getByRole("button", { name: "Save preferences" }),
		).toBeVisible();
		await expect(preview.getByLabel("Analytics")).toBeVisible();
		await expect(
			preview.getByText("You've accepted all cookies."),
		).toBeVisible();
		//* each heading is marked as the field it comes from, and each category as its item, which is what lets the page pick them
		await expect(preview.locator("h2[data-lucid-edit]")).toHaveCount(2);
		await expect(
			preview.locator("[data-category][data-lucid-edit]"),
		).toHaveCount(1);

		//* the preview follows what is typed, before it is saved
		await page.getByLabel("Banner title").fill("Your cookie choices");
		await expect(
			preview.getByRole("heading", { name: "Your cookie choices" }),
		).toBeVisible();

		//* and text picked on the page selects the field it comes from
		await preview.getByRole("heading", { name: "Cookie settings" }).click();
		await expect(
			page.getByRole("button", { name: "Edit Preferences title" }),
		).toBeVisible();
	});
});
