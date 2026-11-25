import { DocumentSidebarSection } from "@lucidcms/admin/components";
import { useTranslation } from "@lucidcms/admin/hooks";
import { request } from "@lucidcms/admin/services";
import type { SlotComponent } from "@lucidcms/admin/types";
import { useQuery } from "@tanstack/solid-query";
import { TbOutlineMail } from "solid-icons/tb";
import { For, Show } from "solid-js";
import { routes } from "../../../constants.js";
import parsePluginEmails from "../../utils/parse-plugin-emails.js";
import type pluginEmailsConfig from "./config.js";

/**
 * Tells editors who every form's submissions are also emailed to, so nobody adds a recipient the
 * config already covers. Shows once the recipients are read.
 */
const PluginEmails: SlotComponent<ReturnType<typeof pluginEmailsConfig>> = (
	props,
) => {
	// ----------------------------------
	// State & Hooks
	const { t } = useTranslation();

	// ----------------------------------
	// Queries
	const emails = useQuery(() => ({
		queryKey: ["plugin.forms.emails"],
		queryFn: () => request({ url: routes.emails, parse: parsePluginEmails }),
	}));

	// ----------------------------------
	// Render
	return (
		<Show when={emails.data}>
			{(data) => (
				<DocumentSidebarSection
					title={t("plugin.forms.plugin.emails.title")}
					icon={<TbOutlineMail size={12} />}
					preferenceKey={props.preferenceKey}
				>
					<p class="mb-3 text-xs text-muted">
						{t("plugin.forms.plugin.emails.description")}
					</p>
					<ul class="text-xs text-body" data-testid="form-plugin-emails">
						<For each={data().recipients}>
							{(recipient) => <li class="break-all">{recipient}</li>}
						</For>
					</ul>
				</DocumentSidebarSection>
			)}
		</Show>
	);
};

export default PluginEmails;
