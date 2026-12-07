import type { OpenAPIV3_1 } from "openapi-types";
import constants from "../../../constants/constants.js";
import isPlainObject from "../../../utils/helpers/is-plain-object.js";
import { translate } from "../../i18n/index.js";
import type { StandardSchemaV1 } from "../../standard-schema/types.js";
import findSchemaKeywords from "./find-schema-keywords.js";
import inputJsonSchema from "./input-json-schema.js";
import referenceKeywords from "./reference-keywords.js";

/** Documents path, query and header parameters. Inputs with defaults remain optional. */
const parameters = (props: {
	headers?: {
		/** Include the CSRF header. True marks it required; omission leaves it out. */
		csrf?: boolean;
		/** Include the idempotency header. True marks it required. */
		idempotencyKey?: boolean;
		/** Include the captcha token header. False marks it optional, as protection depends on config. */
		captcha?: boolean;
	};
	/** Schema for path parameters. */
	params?: StandardSchemaV1;
	/** Schema for query parameters. */
	query?: StandardSchemaV1;
}) => {
	const routeParameters: OpenAPIV3_1.ParameterObject[] = [];

	if (props.headers?.csrf !== undefined) {
		routeParameters.push({
			in: "header",
			name: constants.headers.csrf,
			required: props.headers.csrf,
			description: translate("server:core.openapi.csrf.header.description"),
			schema: {
				type: "string",
			},
		});
	}
	if (props.headers?.captcha !== undefined) {
		routeParameters.push({
			in: "header",
			name: constants.headers.captcha,
			required: props.headers.captcha,
			description: translate("server:core.openapi.captcha.header.description"),
			schema: {
				type: "string",
			},
		});
	}
	if (props.headers?.idempotencyKey !== undefined) {
		routeParameters.push({
			in: "header",
			name: constants.headers.idempotencyKey,
			required: props.headers.idempotencyKey,
			description: translate(
				"server:core.openapi.idempotency.key.header.description",
			),
			schema: {
				type: "string",
			},
		});
	}

	for (const [location, value] of [
		["path", props.params],
		["query", props.query],
	] as const) {
		if (!value) continue;

		const json = inputJsonSchema(value);
		for (const [name, property] of Object.entries(json.properties ?? {})) {
			const { description, example, ...schema }: OpenAPIV3_1.SchemaObject =
				isPlainObject(property) ? property : {};
			routeParameters.push({
				name,
				in: location,
				//* path parameters are always required. Routes that share a controller drop the ones their path lacks
				required:
					location === "path" ||
					(Array.isArray(json.required) && json.required.includes(name)),
				description,
				example,
				//* Parameters can't carry the definitions a `$ref` needs, so those accept any value.
				//* openapi-types gives 3.1 parameters the 3.0 schema type
				schema: (findSchemaKeywords(schema, referenceKeywords).length > 0
					? {}
					: schema) as OpenAPIV3_1.ParameterObject["schema"],
			});
		}
	}

	return routeParameters;
};

export default parameters;
