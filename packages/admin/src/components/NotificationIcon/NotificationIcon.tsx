import { Dynamic } from "@solidjs/web";
import type { Notification } from "@types";
import classnames from "classnames";
import type { IconTypes } from "solid-icons";
import {
	TbOutlineBell,
	TbOutlineExternalLink,
	TbOutlineMessages,
	TbOutlineProgress,
	TbOutlineRocket,
	TbOutlineSettings,
	TbOutlineSpeakerphone,
} from "solid-icons/tb";
import type { Component } from "solid-js";

export interface NotificationIconProps {
	notification: Notification;
	class?: string;
}

const categoryIcons: Record<string, IconTypes> = {
	system: TbOutlineSettings,
	requests: TbOutlineExternalLink,
	workflows: TbOutlineProgress,
	deploys: TbOutlineRocket,
	agents: TbOutlineMessages,
	lucid: TbOutlineSpeakerphone,
};

/** The plain icon for a notification's category, with a bell for categories plugins add. */
const NotificationIcon: Component<NotificationIconProps> = (props) => {
	// ----------------------------------------
	// Render
	return (
		<Dynamic
			component={
				categoryIcons[props.notification.category.key] ?? TbOutlineBell
			}
			size={14}
			class={classnames("shrink-0", props.class)}
			aria-hidden="true"
		/>
	);
};

export default NotificationIcon;
