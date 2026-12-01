import {
	TbOutlineAlertTriangle,
	TbOutlineFile,
	TbOutlineLink,
	TbOutlineMoon,
	TbOutlinePhoto,
	TbOutlineSun,
} from "solid-icons/tb";
import {
	type Accessor,
	type Component,
	createMemo,
	createSignal,
	For,
	lazy,
	Show,
	Loading,
	untrack,
} from "solid-js";
import Button from "@/components/Button/Button";
import DetailsList from "@/components/DetailsList/DetailsList";
import Drawer from "@/components/Drawer/Drawer";
import Pill from "@/components/Pill/Pill";
import Skeleton from "@/components/Skeleton/Skeleton";
import Tabs from "@/components/Tabs/Tabs";
import api from "@/services/api";
import themeStore from "@/store/themeStore/themeStore";
import T from "@/translations";
import dateHelpers from "@/utils/date-helpers";
import {
	buildSafeEmailHtml,
	type EmailColorScheme,
	emailStatusPills,
	formatEmailRecipients,
} from "@/utils/emails";

const JSONPreview = lazy(() => import("@/components/JSONPreview/JSONPreview"));

interface PreviewEmailPanelProps {
	id: Accessor<number | undefined>;
	state: {
		open: boolean;
		setOpen: (_state: boolean) => void;
	};
}

const PreviewEmailDrawer: Component<PreviewEmailPanelProps> = (props) => {
	// ------------------------------
	// State
	const [activeTab, setActiveTab] = createSignal<
		"details" | "recipients" | "data"
	>("details");
	//* Use the admin theme as the preview's initial scheme.
	const [colorScheme, setColorScheme] = createSignal<EmailColorScheme>(
		untrack(() => themeStore.resolved()),
	);

	// ---------------------------------
	// Queries
	const email = api.email.useGetSingle({
		queryParams: {
			location: {
				emailId: props.id,
			},
		},
		enabled: () => !!props.id(),
	});

	// ---------------------------------
	// Memos
	const previewHtml = createMemo(() =>
		buildSafeEmailHtml(email.data?.data.html || "", colorScheme()),
	);
	const attachments = createMemo(() => email.data?.data.attachments || []);
	const hasInlineAttachments = createMemo(() =>
		attachments().some((attachment) => attachment.disposition === "inline"),
	);
	const recipients = createMemo(() => {
		const details = email.data?.data.mailDetails;
		if (!details) return [];

		return (["to", "cc", "bcc"] as const).flatMap((line) =>
			details[line].map((recipient) => ({
				...recipient,
				line: T()(`common.${line}`),
			})),
		);
	});

	// ---------------------------------
	// Render
	return (
		<Drawer.Root
			open={props.state.open}
			onOpenChange={props.state.setOpen}
			loading={email.isLoading}
			error={email.isError ? T()("errors.generic.message") : undefined}
		>
			<Drawer.Header border={false}>
				<Drawer.Title>{T()("panels.email.preview.title")}</Drawer.Title>
			</Drawer.Header>
			<Drawer.Body class="flex flex-col gap-3">
				<div class="relative border border-border rounded-md overflow-hidden">
					<iframe
						class="w-full h-96 bg-white"
						style={{ "color-scheme": colorScheme() }}
						srcdoc={previewHtml()}
						title="Preview"
						sandbox="allow-same-origin"
						referrerpolicy="no-referrer"
						tabindex={-1}
					/>
					<div class="absolute top-3 right-3 z-10">
						<Tabs.Root
							size="xs"
							iconOnly
							label={T()("email.preview.color.scheme")}
							value={colorScheme()}
							onChange={setColorScheme}
							items={[
								{
									value: "light",
									label: T()("settings.interface.cms.appearance.light"),
									icon: <TbOutlineSun size={12} />,
								},
								{
									value: "dark",
									label: T()("settings.interface.cms.appearance.dark"),
									icon: <TbOutlineMoon size={12} />,
								},
							]}
						/>
					</div>
					<Show when={hasInlineAttachments()}>
						<div class="absolute bottom-3 left-3 z-10 pointer-events-none max-w-[calc(100%-1.5rem)]">
							<Pill
								variant="warning-subtle"
								class="items-center gap-1.5 max-w-full shadow-raised"
							>
								<TbOutlineAlertTriangle size={10} />
								<span class="truncate">
									{T()("email.preview.inline.attachments.warning")}
								</span>
							</Pill>
						</div>
					</Show>
				</div>
				<Show when={attachments().length > 0}>
					<div class="grid grid-cols-1 gap-2">
						<For each={attachments()}>
							{(attachment) => (
								<div class="min-w-0 bg-card border border-border rounded-md p-3 flex gap-3">
									<div class="size-9 min-w-9 rounded-md bg-input flex items-center justify-center text-icon">
										<Show
											when={attachment.disposition === "inline"}
											fallback={<TbOutlineFile size={14} />}
										>
											<TbOutlinePhoto size={14} />
										</Show>
									</div>
									<div class="min-w-0 flex-1">
										<p class="text-sm font-medium text-title truncate">
											{attachment.filename}
											<span class="text-muted font-normal">
												{" "}
												· {attachment.disposition}
											</span>
										</p>
										<div class="mt-1 flex items-center gap-2 min-w-0">
											<a
												class="min-w-0 text-xs text-muted hover:text-primary hover:underline inline-flex items-center gap-1"
												href={attachment.url}
												target="_blank"
												rel="noreferrer noopener"
											>
												<TbOutlineLink class="shrink-0" size={10} />
												<span class="truncate">{attachment.url}</span>
											</a>
											<Show
												when={
													attachment.disposition === "inline" &&
													attachment.contentId
												}
											>
												<span class="shrink-0 text-xs text-muted">
													CID: {attachment.contentId}
												</span>
											</Show>
										</div>
									</div>
								</div>
							)}
						</For>
					</div>
				</Show>
				<Drawer.Tabs
					items={[
						{ value: "details", label: T()("common.details") },
						{ value: "recipients", label: T()("common.recipients") },
						{ value: "data", label: T()("common.data") },
					]}
					value={activeTab()}
					onChange={setActiveTab}
				/>
				<Show when={activeTab() === "details"}>
					<DetailsList
						layout="columns"
						class="mb-6 last:mb-0"
						items={[
							{
								label: T()("common.subject"),
								value: email.data?.data.mailDetails.subject ?? undefined,
							},
							{
								label: T()("email.templates.singular"),
								value: email.data?.data.mailDetails.template ?? undefined,
							},
							{
								label: T()("common.priority"),
								value: email.data?.data.mailDetails.priority ?? undefined,
							},
							{
								label: T()("common.to"),
								value:
									formatEmailRecipients(email.data?.data.mailDetails.to) ||
									undefined,
							},
							{
								label: T()("common.from"),
								value: email.data?.data.mailDetails.from.address ?? undefined,
							},
							{
								label: T()("common.status"),
								value: email.data?.data.currentStatus ?? undefined,
							},
							{
								label: T()("common.type"),
								value: email.data?.data.type ?? undefined,
							},
							{
								label: T()("common.attempt.count"),
								value: email.data?.data.attemptCount ?? 0,
							},
							{
								label: T()("common.last.attempt.at"),
								value: dateHelpers.formatDate(email.data?.data.lastAttemptedAt),
							},
						]}
					/>
				</Show>
				<Show when={activeTab() === "recipients"}>
					<div class="grid grid-cols-1 gap-2">
						<For each={recipients()}>
							{(recipient) => (
								<div class="min-w-0 bg-card border border-border rounded-md p-3 flex items-start justify-between gap-3">
									<div class="min-w-0 flex-1">
										<p class="text-sm font-medium text-title truncate">
											{recipient.name ?? recipient.address}
											<span class="text-muted font-normal">
												{" "}
												· {recipient.line}
											</span>
										</p>
										<Show when={recipient.name}>
											<p class="mt-1 text-xs text-muted truncate">
												{recipient.address}
											</p>
										</Show>
										<Show when={recipient.message}>
											<p class="mt-1 text-xs text-muted">{recipient.message}</p>
										</Show>
									</div>
									<Pill
										class="shrink-0"
										variant={emailStatusPills[recipient.deliveryStatus]}
									>
										{recipient.deliveryStatus}
									</Pill>
								</div>
							)}
						</For>
					</div>
				</Show>
				<Show when={activeTab() === "data"}>
					<div>
						<Loading
							fallback={
								<Skeleton>
									<span class="skeleton block h-40 w-full" />
								</Skeleton>
							}
						>
							<JSONPreview json={email.data?.data.data || {}} />
						</Loading>
					</div>
				</Show>
			</Drawer.Body>
			<Drawer.Footer>
				<Drawer.Actions>
					<Button
						size="md"
						variant="outline"
						onClick={() => props.state.setOpen(false)}
					>
						{T()("common.close")}
					</Button>
				</Drawer.Actions>
			</Drawer.Footer>
		</Drawer.Root>
	);
};

export default PreviewEmailDrawer;
