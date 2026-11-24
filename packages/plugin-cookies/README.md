# @lucidcms/cookies

Manage the cookie banner, preferences and declared cookies in Lucid. The plugin renders plain HTML and uses the standalone cookie controller in the browser.

## Add the plugin

```ts
import { cookies } from "@lucidcms/cookies";

export default defineConfig({
  // ...
  config: () => ({
    // ...
    plugins: [cookies()],
  }),
});
```

Run your project's migrations and fill in **Cookie Consent**, under **Privacy** in the navigation (pass `group` to `cookies()` to move it). Use stable category keys like `analytics`, and `essential` for cookies that are always active. Under each category, list the cookies, who sets them, what they do and how long they last. Editors can translate the copy and declarations in each project locale.

Increment **Consent version** when changing the purposes or providers that visitors agreed to. The browser asks for a fresh decision and keeps optional categories off until then. You can correct copy while keeping the same consent version. If your site uses publishing environments, pass `publishing` to `cookies()` as you would to a collection.

## Add the controller to your site

Use `@lucidclient/cookie-controller` **v1.2.0 or later**.

```ts
import { cookiesSite } from "@lucidcms/cookies/site";

site({ kiln: { extensions: [cookiesSite()] } });
```

Call `{{ cookieController() }}` once in the base layout. It uses the page's locale and the site's environment. Place the controller wherever it suits your design and style its `data-cookie--*` attributes with your own CSS. The layout also gets a button to reopen preferences. To place your own button, pass `cookiesSite({ trigger: false })` and add a button with `data-cookie--action="details"`.

In your site's browser entry, which can be a Vite TypeScript module, start the controller with the settings the page was drawn with. `readCookieConfig` returns `null` when the page has no controller, such as in previews.

```ts
import cookieController from "@lucidclient/cookie-controller";
import { readCookieConfig, recordConsent } from "@lucidcms/cookies/browser";

const config = readCookieConfig();

if (config) {
  cookieController.init({
    policyVersion: config.policyVersion,
    cookies: config.cookies,
    onConsentChange: (decision) => {
      recordConsent(config, decision).catch(console.error);

      const consent = cookieController.getConsent();
      setAnalyticsEnabled(consent.analytics === true);
    },
  });
}
```

The callback runs on load and after Accept, Reject, Save or a category button. Use it to start optional integrations only when their category is allowed and to stop and clear them when permission is withdrawn. The cookie list describes the cookies your integrations use. Your integration code controls when it sets and removes them. Keep Accept and Reject equally easy to find when styling the banner. The controller keeps preferences for 180 days by default. Pass `storage` to change the lifetime or scope.

The controller's category buttons and consent-gated scripts and media work with this markup, using the same category keys. For example, `<script type="text/plain" data-cookie--category="analytics" src="…"></script>` only runs once analytics is allowed.

If you publish a separate browser module, `cookiesSite({ script: "/cookie-banner.js" })` adds its URL through the site asset helper. Start the controller in that module.

For other frontends, read the same settings through `toolkit.cookies.get({ locale, version })` or `GET /api/v1/content/e/cookies/settings`. Pass the returned `data` to `renderCookieController` from `@lucidcms/cookies/browser`. For custom markup, use `cookieConfigAttributes(settings)` on the banner element and keep the controller's `data-cookie--details`, `data-cookie--category` and `data-cookie--action` attributes. Draw every optional category as a checkbox with its stable key. Keep a native `dialog` for keyboard navigation and focus management.

## Record decisions

Enable recording explicitly. This example retains records for 180 days.

```ts
cookies({ recording: { retentionDays: 180 } });
```

Run migrations after enabling recording. The route limits requests per IP using the configured KV adapter, and logs a warning at startup when there isn't one. Set `recording.rateLimit` to `false` if you apply the limit at your proxy. For a site on another origin, allow the site origin in the CMS CORS settings. Give the runtime a job scheduler so the daily retention job runs.

The browser posts committed choices to `POST /api/v1/content/e/cookies/records`. The private `plugin_cookies_consent_records` table stores a random consent ID, a server timestamp, the choices and a signed policy snapshot verified at submission. Its rows contain no IP addresses or user agents. The snapshot preserves the language and wording shown on the page even after editors publish new copy. `recordConsent` does nothing on load or when recording is off. When a record isn't stored, its promise rejects and the saved preference stays active.
