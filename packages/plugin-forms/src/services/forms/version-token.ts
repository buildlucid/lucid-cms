import { createHmac, timingSafeEqual } from "node:crypto";
import type { ToolkitContext } from "@lucidcms/core/types";

/** The builder form a token is for. */
type VersionRead = { key: string; version: string };

/**
 * Signs a form key and version so server-rendered forms can submit to versions outside public
 * access.
 */
export const signVersion = (context: ToolkitContext, read: VersionRead) =>
	createHmac("sha256", context.config.secrets.encryption)
		.update("lucid-forms:version:v1\0")
		.update(`${read.key}\0${read.version}`)
		.digest("base64url");

/** Whether a token is the one signed for the form's key and version. */
export const isVersionToken = (
	context: ToolkitContext,
	read: VersionRead & { token: string },
): boolean => {
	const expected = Buffer.from(signVersion(context, read));
	const actual = Buffer.from(read.token);
	return expected.length === actual.length && timingSafeEqual(expected, actual);
};
