import { copy } from "../../../libs/i18n/index.js";
import issueCode from "../../../libs/standard-schema/issue-code.js";
import validateSchema from "../../../libs/standard-schema/validate-schema.js";
import type { ServiceFn } from "../../../utils/services/types.js";

/**
 * Reports the first schema issue on `field`. Run before consuming tokens or writing changes.
 */
const checkPasswordRules: ServiceFn<
	[
		{
			password: string;
			/** Request body key for validation errors. */
			field: string;
		},
	],
	undefined
> = async (context, data) => {
	const result = await validateSchema(
		context.config.auth.password.schema,
		data.password,
	);

	if (result.issues) {
		//* Use a fallback message when the schema gives no issues.
		const issue = result.issues[0];
		return {
			error: {
				type: "basic",
				message: copy("server:core.input.password.invalid"),
				status: 400,
				errors: {
					[data.field]: {
						code: issue ? issueCode(issue) : undefined,
						message: issue
							? copy.literal(issue.message)
							: copy("server:core.input.password.invalid"),
					},
				},
			},
			data: undefined,
		};
	}

	return {
		error: undefined,
		data: undefined,
	};
};

export default checkPasswordRules;
