import type { OpenAPIV3_1 } from "openapi-types";
import z, { type ZodType } from "zod";
import constants from "../../../constants/constants.js";
import { translate } from "../../i18n/index.js";

/**
 * Drops schema IDs to keep parameters inline and avoid unresolved `$defs` references.
 */
class InlineRegistry extends z.core.$ZodRegistry<z.core.GlobalMeta> {
	override get<S extends z.core.$ZodType>(schema: S) {
		const meta = z.globalRegistry.get(schema);
		if (!meta) return undefined;

		const { id: _id, ...inline } = meta;
		return inline;
	}
}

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
	/** Zod schema for path parameters. */
	params?: ZodType;
	/** Zod schema for query parameters. */
	query?: ZodType;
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

		const json = z.toJSONSchema(value, {
			io: "input",
			unrepresentable: "any",
			metadata: new InlineRegistry(),
		}) as OpenAPIV3_1.SchemaObject;
		for (const [name, property] of Object.entries(json.properties ?? {})) {
			const { description, example, ...schema } =
				property as OpenAPIV3_1.SchemaObject;
			routeParameters.push({
				name,
				in: location,
				//* path parameters are always required. Routes that share a controller drop the ones their path lacks
				required: location === "path" || json.required?.includes(name) === true,
				description,
				example,
				//* openapi-types gives 3.1 parameters the 3.0 schema type
				schema: schema as OpenAPIV3_1.ParameterObject["schema"],
			});
		}
	}

	return routeParameters;
};

export default parameters;
