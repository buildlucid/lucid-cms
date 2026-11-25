import { expect, test } from "vitest";
import wordError from "./word-error.js";

test("words a refused answer the project's way, in the form's locale or the default one", () => {
	const error = { code: "required", message: "This field is required." };
	const messages = {
		required: { en: "Please fill this in.", fr: "Veuillez remplir ce champ." },
		format: "Check this answer.",
	};
	const locale = (current?: string) => ({ current, default: "en" });

	expect(wordError(error, messages, locale("fr"))).toBe(
		"Veuillez remplir ce champ.",
	);
	expect(wordError(error, messages, locale("de"))).toBe("Please fill this in.");
	expect(wordError({ ...error, code: "format" }, messages, locale("fr"))).toBe(
		"Check this answer.",
	);
	//* codes the project doesn't word keep Lucid's message, as do names every object has
	expect(wordError({ ...error, code: "step" }, messages, locale())).toBe(
		error.message,
	);
	expect(wordError({ ...error, code: "constructor" }, messages, locale())).toBe(
		error.message,
	);
	expect(wordError(error, messages, locale("constructor"))).toBe(
		"Please fill this in.",
	);
});
