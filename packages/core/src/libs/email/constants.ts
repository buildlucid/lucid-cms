import type { EmailHeaders, EmailPriority } from "./types.js";

/** Priority headers shared by email adapters. */
export const EMAIL_PRIORITY_HEADERS = {
	low: {
		Importance: "low",
		Priority: "non-urgent",
		"X-Priority": "5",
	},
	normal: {},
	high: {
		Importance: "high",
		Priority: "urgent",
		"X-Priority": "1",
	},
} as const satisfies Record<EmailPriority, EmailHeaders>;
