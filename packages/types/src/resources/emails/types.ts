export type EmailDeliveryStatus =
	| "sent"
	| "delivered"
	| "delayed"
	| "complained"
	| "bounced"
	| "clicked"
	| "failed"
	| "opened"
	| "scheduled";

export type EmailType = "external" | "internal";
export type EmailPriority = "low" | "normal" | "high";
export type EmailAttachment = {
	type: "url";
	url: string;
	filename: string;
	contentType: string | null;
	disposition: "attachment" | "inline";
	contentId: string | null;
};

/** A sent email recipient and their delivery status. */
export interface SentEmailRecipient {
	address: string;
	name: string | null;
	deliveryStatus: EmailDeliveryStatus;
	/** Provider reason for the status, such as a bounce response. */
	message: string | null;
}

export interface EmailTransaction {
	id: number;
	emailId: number;
	deliveryStatus: EmailDeliveryStatus;
	message: string | null;
	strategyIdentifier: string;
	strategyData: Record<string, unknown> | null;
	simulate: boolean;
	externalMessageId: string | null;
	createdAt: string | null;
	updatedAt: string | null;
}

export interface Email {
	id: number;
	mailDetails: {
		from: {
			address: string;
			name: string;
		};
		to: SentEmailRecipient[];
		subject: string;
		cc: SentEmailRecipient[];
		bcc: SentEmailRecipient[];
		template: string;
		priority: EmailPriority;
	};
	data: Record<string, unknown> | null;
	attachments: EmailAttachment[];
	type: EmailType;
	currentStatus: EmailDeliveryStatus;
	attemptCount: number;
	lastAttemptedAt: string | null;
	html: string | null;
	resend: {
		enabled: boolean;
		reason?: "outsideResendWindow" | "unstoredData";
	};
	createdAt: string | null;
	updatedAt?: string | null;
}

/** A referenced email's recipient, without delivery details. */
export type EmailRefRecipient = Pick<SentEmailRecipient, "address" | "name">;

/** Referenced sent email without template data or HTML, with recipients and delivery status omitted from content API reads. */
export interface EmailRef {
	id: number;
	subject: string;
	template: string;
	from: {
		address: string;
		name: string;
	};
	to?: EmailRefRecipient[];
	cc?: EmailRefRecipient[];
	bcc?: EmailRefRecipient[];
	currentStatus?: EmailDeliveryStatus;
	createdAt: string | null;
}
