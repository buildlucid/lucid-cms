import { SUBMISSIONS_COLLECTION_KEY } from "../constants.js";

/** Where a stored submission opens in the admin, beneath the CMS's address. */
const submissionPath = (submissionId: number) =>
	`/admin/collections/${SUBMISSIONS_COLLECTION_KEY}/latest/${submissionId}`;

export default submissionPath;
