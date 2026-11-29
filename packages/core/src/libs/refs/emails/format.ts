import type { EmailRecipientKind, EmailRef } from "../../../exports/types.js";
import formatter from "../../formatters/helpers.js";
import type { EmailRefData, EmailRefResolveInput } from "./types.js";

const formatRecipients = (
	recipients: EmailRefData[number]["recipients"],
	kind: EmailRecipientKind,
) =>
	recipients
		.filter((recipient) => recipient.kind === kind)
		.map((recipient) => ({ address: recipient.address, name: recipient.name }));

const formatEmailRefs = (
	rows: EmailRefData,
	context: EmailRefResolveInput["format"],
): EmailRef[] =>
	rows.map((email) => ({
		id: email.id,
		subject: email.subject,
		template: email.template,
		from: {
			address: email.from_address,
			name: email.from_name,
		},
		...(context.delivery
			? {
					to: formatRecipients(email.recipients, "to"),
					cc: formatRecipients(email.recipients, "cc"),
					bcc: formatRecipients(email.recipients, "bcc"),
					currentStatus: email.current_status,
				}
			: {}),
		createdAt: formatter.formatDate(email.created_at),
	}));

export default formatEmailRefs;
