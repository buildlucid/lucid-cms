import z from "zod";
import { generationInputSchema } from "../schema.js";

export const inputSchema = generationInputSchema;

export const outputSchema = z.object({ model: z.string(), text: z.string() });
