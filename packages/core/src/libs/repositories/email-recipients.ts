import type { LucidDatabase } from "../db/client/index.js";
import { emailRecipientsTable } from "../db/tables/email-recipients.js";
import type { EmailDeliveryStatus } from "../email/types.js";
import StaticRepository from "./parents/static-repository.js";

export default class EmailRecipientsRepository extends StaticRepository<"lucid_email_recipients"> {
	constructor(db: LucidDatabase) {
		super(db, emailRecipientsTable);
	}
	/**
	 * Records newer events for matching recipients. A tie can replace a deferral.
	 * Returns whether any recipient changed.
	 */
	async recordEvent(props: {
		emailId: number;
		addresses: string[];
		status: EmailDeliveryStatus;
		message?: string | null;
		occurredAt: string;
	}) {
		const query = this.db
			.updateTable("lucid_email_recipients")
			.set({
				delivery_status: props.status,
				...(props.message !== undefined && { message: props.message }),
				last_event_at: props.occurredAt,
				updated_at: new Date().toISOString(),
			})
			.where("email_id", "=", props.emailId)
			.where((eb) =>
				eb(
					eb.fn<string>("lower", ["address"]),
					"in",
					props.addresses.map((address) => address.toLowerCase()),
				),
			)
			.where((eb) =>
				eb.or([
					eb("last_event_at", "is", null),
					eb("last_event_at", "<", props.occurredAt),
					...(props.status === "delayed"
						? []
						: [
								eb.and([
									eb("last_event_at", "=", props.occurredAt),
									eb("delivery_status", "=", "delayed"),
								]),
							]),
				]),
			)
			.returning("id");

		const exec = await this.executeQuery(() => query.execute(), {
			method: "recordEvent",
		});
		if (exec.response.error) return exec.response;

		return { error: undefined, data: exec.response.data.length > 0 };
	}
}
