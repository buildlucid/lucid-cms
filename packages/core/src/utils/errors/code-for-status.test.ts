import { expect, test } from "vitest";
import codeForStatus from "./code-for-status.js";

test("gives an error response without a code one from its status", () => {
	//* only errors that set `authorization` make the admin refresh its session and retry
	expect(codeForStatus(401)).toBe("invalid_credentials");
	expect(codeForStatus(404)).toBe("not_found");
	expect(codeForStatus(409)).toBe("conflict");
	expect(codeForStatus(416)).toBe("validation");
	expect(codeForStatus(424)).toBe("server_error");
	expect(codeForStatus(503)).toBe("server_error");
});
