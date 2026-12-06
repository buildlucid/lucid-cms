# Lucid CMS - Forms Plugin

> The official forms plugin for Lucid

> **Experimental:** this package is new and may have breaking changes in any release, including minor ones. Check the changelog before you upgrade.

Adds forms your website can show and send. Define them in code or let editors build them. Each submission is checked on the server, protected from spam, emailed, stored and announced to your team.

## Installation

```bash
npm install @lucidcms/forms
```

## Setup

Add the plugin to your Lucid config. With no options it adds a Forms collection for editors and a Submissions collection.

```typescript
import { defineConfig } from "@lucidcms/core";
import { defineForm, formField, forms } from "@lucidcms/forms";
import { node } from "@lucidcms/node";
import { sqlite } from "@lucidcms/sqlite";

const contact = defineForm({
  key: "contact",
  label: "Contact",
  fields: [
    formField.text("name", { label: "Name", required: true, width: 6 }),
    formField.email("email", { label: "Email", required: true, width: 6 }),
    formField.textarea("message", { label: "Message", required: true }),
  ],
  emails: [
    {
      to: "team@example.com",
      subject: "Inquiry from {{name}}",
      replyTo: "{{email}}",
    },
  ],
});

export default defineConfig({
  runtime: node,
  db: sqlite,
  config: () => ({
    url: "https://cms.example.com",
    plugins: [forms({ definitions: [contact] })],
  }),
});
```

The plugin registers its admin components, translations and email template automatically. Run `lucidcms migrate` after adding it.

## Configuration

| Property                    | Type                                           | Description                                                                         |
| --------------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| `definitions`               | `FormDefinition[]`                             | Forms defined in code with `defineForm`.                                            |
| `builder`                   | `boolean \| FormsBuilderOptions`               | The collection editors build forms in. On by default. `false` turns it off.         |
| `builder.localized`         | `CollectionLocalizationConfig`                 | Translate labels, messages and choices. Defaults to `false`.                        |
| `builder.publishing`        | `CollectionPublishingOptions`                  | Environments, review and workflow for forms, as on any collection.                  |
| `builder.version`           | `string`                                       | The version websites get. Defaults to the last environment, or `latest`.            |
| `builder.group`             | `CollectionGroupOptions`                       | Navigation group. Defaults to a Forms group shared with submissions.                |
| `submissions`               | `boolean \| FormsSubmissionsOptions`           | The collection submissions are stored in. On by default. `false` never stores them. |
| `submissions.retentionDays` | `number \| false`                              | Days to keep submissions unless a form sets its own. Defaults to `false`.           |
| `submissions.group`         | `CollectionGroupOptions`                       | Navigation group. Defaults to a Forms group shared with forms.                      |
| `fieldTypes`                | `FormFieldTypeDefinition[]`                    | Your own field types, made with `defineFormFieldType`.                              |
| `rateLimit`                 | `false \| { limit: number; windowMs: number }` | Submissions per IP address. Defaults to 10 a minute. Needs a KV adapter.            |
| `emails`                    | `FormEmailInput[]`                             | Emails sent for every form's submissions, beside each form's own.                   |
| `messages`                  | `Record<string, LocalizedText>`                | Your own wording for refused answers, by error code, such as `required`.            |

## Forms and fields

A form is a list of fields. Each has a `key`, which identifies its answer in submissions and is its token in emails, such as `{{email}}`, and a `width` of 12, 8, 6, 4 or 3 columns. The built-in types cover text, email, phone, web address, number, date, dropdown, radio buttons, checkboxes, file upload and hidden values. In the Forms collection each field is a builder brick, and the builder's preview shows the form as editors change it.

Text in a code-defined form is one string or one per locale, such as `label: { en: "Your name", fr: "Votre nom" }`. Builder forms translate once `builder.localized` is on.

## Showing a form

Forms are data, and your website writes their markup. Read a form with `toolkit.forms.getSingle({ key, locale })` on your server, or `GET /api/v1/content/e/forms/<key>?locale=<locale>` from anywhere. It gives the fields, where the form posts and what its spam checks need. Narrow each field on `control` for what that control adds, such as a select's `options` or a file field's `accept` and `maxBytes`:

```typescript
const { data: form } = await toolkit.forms.getSingle({
  key: "contact",
  locale: "en",
});

for (const field of form?.fields ?? []) {
  if (field.control === "select") console.log(field.label, field.options);
}
```

Post answers to `form.action`, as JSON or as a plain HTML form, using `multipart/form-data` when the form has a file field. Add a hidden input named `form.honeypot` that stays empty, and send a captcha token in `form.captcha.field` or the `Lucid-Captcha-Token` header. JSON requests get the `confirmation` back, or refused answers in `errors` by field key. Browsers posting the form themselves are sent back with `?form=<key>&status=sent` or `status=error`. When your website and Lucid are on different origins, name the page in a hidden `_return` input, such as `/contact#inquiry`.

To send forms in place, with errors beside their fields, use [`@lucidclient/forms`](https://www.npmjs.com/package/@lucidclient/forms) with your own markup, or write your own script.

## Submissions and emails

Each submission is stored as a document in the Submissions collection, and people who can read the collection are notified. A form's sidebar exports its submissions as CSV, and `retentionDays` deletes old ones once a day. Turn storing or notifying off for a form with `store: false` or `notify: false`.

A form sends each of its `emails` for every submission, with the answers beneath an optional message. `to`, `subject`, `message` and `replyTo` take a token for each field key, such as `{{name}}`, and `{{form}}` is the form's label. Set `to` to a token such as `{{email}}` to email the visitor. The plugin's own `emails` are sent for every form:

```typescript
forms({
  emails: [
    {
      to: "team@example.com",
      subject: "New {{form}} submission",
      submissionLink: true,
    },
  ],
});
```

`submissionLink` adds a button that opens the stored submission in the admin. Files from an upload field with `public: true` are linked in emails, and private files are only named.

Emails use the `forms-submission` template. To change it, add `emails/forms-submission.kiln` to your project, or `emails/forms-submission-<key>.kiln` for one form. A template is given `title`, `paragraphs` and `rows`, and `submissionLink` for emails that ask for it.

## Spam protection

Every form has a honeypot field, and the submit route is rate limited per IP address. When your project has a captcha adapter, forms check a token too. A form turns either off with `honeypot: false` or `captcha: false`.

## Hooks

`forms.beforeSubmit` runs once a submission passes its checks, and can change its values or refuse it. `forms.afterSubmit` runs once it is accepted:

```typescript
defineHook({
  service: "forms",
  event: "afterSubmit",
  handler: async ({ meta, data }) => {
    if (meta.form.key === "newsletter") await subscribe(data.values.email);
  },
});
```
