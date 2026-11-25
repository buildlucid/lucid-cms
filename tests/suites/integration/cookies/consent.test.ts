import { describe, expect, requires, test } from "#harness/vitest";
import {
	type CookieSettingsResponse,
	cookieRecordsPath,
	cookieSettings,
	cookieSettingsPath,
	saveCookieSettings,
} from "#shared/helpers/cookies";

const exportPath = "/api/v1/cookies/records/export";

describe("cookie consent", () => {
	requires("plugin:cookies");

	test("gives a website the settings editors saved, with defaults for what they left empty", async ({
		lucid,
	}) => {
		await saveCookieSettings(
			await lucid.admin(),
			cookieSettings({
				consentVersion: "2",
				bannerTitle: "Cookies on Example",
			}),
		);

		const read = await lucid
			.session()
			.request<CookieSettingsResponse>({ path: cookieSettingsPath });

		expect(read.status).toBe(200);
		expect(read.body.data?.policy).toMatchObject({
			consentVersion: "2",
			bannerTitle: "Cookies on Example",
			acceptLabel: "Accept all",
			acceptedMessage: "You've accepted all cookies.",
			categories: [{ key: "analytics", label: "Analytics" }],
		});
	});

	test("records a decision against the policy the visitor saw, for people who can read the settings to export", async ({
		lucid,
	}) => {
		const admin = await lucid.admin();
		await saveCookieSettings(
			admin,
			cookieSettings({ consentVersion: "3", bannerTitle: "Cookies" }),
		);
		const settings = await lucid
			.session()
			.request<CookieSettingsResponse>({ path: cookieSettingsPath });
		const consentId = crypto.randomUUID();

		const recorded = await lucid.session().request({
			method: "POST",
			path: cookieRecordsPath,
			body: {
				eventId: crypto.randomUUID(),
				consentId,
				action: "reject",
				categories: { essential: true, analytics: false },
				token: settings.body.data?.recording?.token,
			},
			csrf: false,
		});
		//* reading the settings is all the export asks for
		const reader = await lucid.user({
			permissions: ["documents:cookie-settings:read"],
		});
		const exported = await reader.session.request<{
			data: { fileName: string; csv: string };
		}>({ path: exportPath, query: { days: 30 } });
		const member = await lucid.user({ permissions: [] });
		const refused = await member.session.request({
			path: exportPath,
			query: { days: 30 },
		});

		expect(recorded.status).toBe(204);
		expect(exported.status).toBe(200);
		expect(exported.body.data.fileName).toBe("consent-records.csv");
		const [header, ...rows] = exported.body.data.csv.split("\r\n");
		expect(header).toBe(
			"Recorded,Consent ID,Action,Consent version,Language,Environment,essential,analytics",
		);
		expect(rows.find((row) => row.includes(consentId))).toMatch(
			/,reject,3,[^,]*,latest,yes,no$/,
		);
		expect(refused.status).toBe(403);
	});
});
