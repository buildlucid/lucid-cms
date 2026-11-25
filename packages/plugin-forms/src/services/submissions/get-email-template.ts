import type { ResolvedLucidConfig } from "@lucidcms/core/types";
import { EMAIL_TEMPLATE } from "../../constants.js";

/** Picks a form's own `forms-submission-<key>` template when the project has one, or else the shared one. */
const getEmailTemplate = (
	config: Pick<ResolvedLucidConfig, "email">,
	formKey: string,
) => {
	const own = `${EMAIL_TEMPLATE}-${formKey}`;
	return config.email.templates?.[own] === undefined ? EMAIL_TEMPLATE : own;
};

export default getEmailTemplate;
