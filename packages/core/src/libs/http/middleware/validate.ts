import type { Env, Input, MiddlewareHandler, ValidationTargets } from "hono";
import { validator } from "hono/validator";
import type { LucidHonoVariables } from "../../../types/hono.js";
import { LucidError } from "../../../utils/errors/index.js";
import { copy } from "../../i18n/index.js";
import type { StandardSchemaV1 } from "../../standard-schema/types.js";
import validateSchema from "../../standard-schema/validate-schema.js";

type HasUndefined<T> = undefined extends T ? true : false;

/**
 * Validates a Hono request target with any Standard Schema and exposes the output through
 * `c.req.valid(target)`. Invalid input raises a formatted Lucid validation error.
 * @remarks Headers aren't supported, as Hono lowercases their names before validation.
 */
const validate = <
	Schema extends StandardSchemaV1,
	Target extends Exclude<keyof ValidationTargets, "header">,
	E extends Env & { Variables: LucidHonoVariables },
	P extends string,
	In = StandardSchemaV1.InferInput<Schema>,
	Out = StandardSchemaV1.InferOutput<Schema>,
	I extends Input = {
		in: HasUndefined<In> extends true
			? {
					[K in Target]?: In extends ValidationTargets[K]
						? In
						: { [K2 in keyof In]?: ValidationTargets[K][K2] };
				}
			: {
					[K in Target]: In extends ValidationTargets[K]
						? In
						: { [K2 in keyof In]: ValidationTargets[K][K2] };
				};
		out: { [K in Target]: Out };
	},
>(
	target: Target,
	schema: Schema,
): MiddlewareHandler<E, P, I> =>
	// @ts-expect-error Hono can't relate the validated output to the declared input type
	validator(target, async (value) => {
		const result = await validateSchema(schema, value);
		if (result.issues) {
			throw new LucidError({
				type: "validation",
				message: copy("server:core.errors.validation.message"),
				issues: result.issues,
			});
		}

		return result.value;
	});

export default validate;
