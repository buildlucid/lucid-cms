import z from "zod";

/** Any JSON value. One shared instance, so the OpenAPI document describes it once as `JsonValue`. */
export const jsonValueSchema = z.json();
