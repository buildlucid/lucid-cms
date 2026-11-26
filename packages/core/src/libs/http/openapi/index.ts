import describeRoute from "./describe-route.js";
import parameters from "./parameters.js";
import requestBody from "./request-body.js";
import responses, { errorResponse } from "./responses.js";
import schema from "./schema.js";
import security from "./security.js";

/** OpenAPI route, parameter, body, schema, response and security helpers. */
const openAPI = {
	describeRoute,
	parameters,
	requestBody,
	responses,
	errorResponse,
	schema,
	security,
};

export default openAPI;
