import type { EmailAddress } from "@lucidcms/core/types";

/** Nodemailer takes a named address as `{ name, address }` and a bare one as a string. */
const toNodemailerAddress = ({ email, name }: EmailAddress) =>
	name ? { name, address: email } : email;

export default toNodemailerAddress;
