import type { ServiceContext } from "@lucidcms/core/types";

const isSendEmailBinding = (value: unknown): value is SendEmail =>
	typeof value === "object" &&
	value !== null &&
	"send" in value &&
	typeof value.send === "function";

export const resolveBinding = (
	context: ServiceContext,
	bindingName: string,
): SendEmail | undefined => {
	const binding = context.env?.[bindingName];
	return isSendEmailBinding(binding) ? binding : undefined;
};
