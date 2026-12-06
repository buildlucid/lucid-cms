import { LucidError } from "@lucidcms/core";
import { contentCacheTags } from "@lucidcms/core/extension";
import type { Form } from "@lucidcms/forms";
import { defineSiteFunction } from "@lucidcms/site";

/** Reads a form from the forms plugin in the page's locale, for `components/form`: `{% include "components/form" with { form: form("contact") } %}`. Null when no form has the key. */
const form = defineSiteFunction(
	async (
		{ toolkit, locale, version, tagCache },
		key: string,
	): Promise<Form | null> => {
		if (!toolkit.forms) return null;

		//* so stored pages are drawn again when editors change forms
		tagCache(contentCacheTags.collection("forms"));
		const read = await toolkit.forms.getSingle(
			{ key, locale, version: version("forms") ?? undefined },
			toolkit.documents,
		);
		if (read.error) throw new LucidError(read.error);

		return read.data;
	},
);

export default form;
