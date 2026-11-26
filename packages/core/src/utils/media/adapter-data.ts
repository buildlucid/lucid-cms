import z from "zod";
import { jsonValueSchema } from "../../schemas/shared/json-value.js";
import type { MediaAdapterData } from "../../types/response.js";

const mediaAdapterDataSchema: z.ZodType<MediaAdapterData> = z.record(
	z.string(),
	jsonValueSchema,
);

export default mediaAdapterDataSchema;
