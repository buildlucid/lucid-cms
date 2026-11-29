import type { EmailDeliveryStatus } from "./types.js";

/** Status precedence, with delivery problems first. */
const precedence: EmailDeliveryStatus[] = [
	"failed",
	"bounced",
	"complained",
	"delayed",
	"scheduled",
	"sent",
	"delivered",
	"opened",
	"clicked",
];

const summarizeDeliveryStatus = (statuses: EmailDeliveryStatus[]) =>
	precedence.find((status) => statuses.includes(status));

export default summarizeDeliveryStatus;
