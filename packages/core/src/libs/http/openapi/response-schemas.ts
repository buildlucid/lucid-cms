import z from "zod";
import constants from "../../../constants/constants.js";

/** The pagination list responses return beside their data. */
export const paginationResponseSchema = z.object({
	currentPage: z.number().meta({ example: constants.query.page }),
	lastPage: z.number().meta({ example: 200 / constants.query.perPage }),
	perPage: z.number().meta({ example: constants.query.perPage }),
	total: z.number().meta({ example: 200 }),
});

/** The body of every Lucid error response. */
export const errorResponseSchema = z.object({
	status: z.number().meta({ example: 404 }),
	name: z.string().optional(),
	message: z.string().optional(),
	code: z.string().optional().meta({
		description:
			"A stable code for errors clients act on, such as `csrf`, `not_found` or `reauthentication_required`",
	}),
	key: z.string().optional(),
	errors: z.record(z.string(), z.unknown()).optional().meta({
		description: "Validation errors, keyed by the input that failed",
	}),
});
