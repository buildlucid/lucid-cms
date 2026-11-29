import type { EmailAddress } from "@lucidcms/core/types";

/** The binding takes a named address as an object and a bare one as a string. */
const toBindingAddress = ({ email, name }: EmailAddress) =>
	name ? { email, name } : email;

export default toBindingAddress;
