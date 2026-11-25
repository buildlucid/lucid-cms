import type { FormField } from "../../types.js";

/** The largest file a field takes, in whole bytes: its own `maxBytes`, capped by what the config lets anyone upload. */
const resolveMaxBytes = (
	formField: Extract<FormField, { control: "file" }>,
	uploadBytes: number,
) => Math.min(formField.maxBytes ?? uploadBytes, uploadBytes);

export default resolveMaxBytes;
