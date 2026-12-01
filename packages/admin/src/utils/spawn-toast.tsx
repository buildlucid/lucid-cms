import { toaster } from "@kobalte/core/toast";
import { onCleanup } from "solid-js";
import type { ActionIconName } from "@/components/ActionIcon/ActionIcon";
import CustomToast from "@/components/CustomToast/CustomToast";

interface SpawnToastProps {
	title: string;
	message?: string;
	/** @default "info" */
	status?: "success" | "error" | "warning" | "info";
	/** In milliseconds. */
	duration?: number;
	/** Shown in place of the status glyph, for toasts about something specific, such as a link. */
	icon?: ActionIconName;
	/** A button under the message that runs `onClick` and closes the toast, such as undoing what it reports. */
	action?: { label: string; icon?: ActionIconName; onClick: () => void };
}

/** The content of each open toast, so repeating a toast that is still open doesn't stack a copy. */
const openToasts = new Set<string>();

/**
 * Shows a toast notification.
 *
 * @example
 * ```ts
 * import { useTranslation } from "@lucidcms/admin/hooks";
 * import { toast } from "@lucidcms/admin/utils";
 *
 * const { t } = useTranslation();
 *
 * toast({ title: t("redirects.saved"), status: "success" });
 * ```
 */
const spawnToast = (props: SpawnToastProps) => {
	const key = `${props.title}-${props.message}-${props.status}`;
	if (openToasts.has(key)) return;

	openToasts.add(key);
	toaster.show((toast) => {
		onCleanup(() => {
			openToasts.delete(key);
		});
		return (
			<CustomToast
				toastId={toast.toastId}
				title={props.title}
				message={props.message}
				type={props.status || "info"}
				duration={props.duration}
				icon={props.icon}
				action={props.action}
			/>
		);
	});
};

export default spawnToast;
