import {
	Button,
	DocumentSidebarSection,
	Select,
} from "@lucidcms/admin/components";
import { useTranslation } from "@lucidcms/admin/hooks";
import { request } from "@lucidcms/admin/services";
import type { SlotComponent } from "@lucidcms/admin/types";
import { useMutation } from "@tanstack/solid-query";
import { TbOutlineTableExport } from "solid-icons/tb";
import { createMemo, createSignal } from "solid-js";
import { EXPORT_PATH } from "../../../constants.js";
import parseExport from "../../utils/parse-export.js";
import type exportRecordsConfig from "./config.js";

/** Shorter periods offered beside everything that is kept. */
const PERIODS = [7, 30, 90];

/** Downloads the decisions visitors made in a chosen period as a CSV file. */
const ExportRecords: SlotComponent<ReturnType<typeof exportRecordsConfig>> = (
	props,
) => {
	// ----------------------------------
	// State & Hooks
	const { t } = useTranslation();
	const [days, setDays] = createSignal(
		Math.min(30, props.options.retentionDays),
	);

	// ----------------------------------
	// Memos
	const periods = createMemo(() => [
		...PERIODS.filter((period) => period < props.options.retentionDays).map(
			(period) => ({
				value: period,
				label: t("plugin.cookies.export.period.days", { days: period }),
			}),
		),
		{
			value: props.options.retentionDays,
			label: t("plugin.cookies.export.period.all", {
				days: props.options.retentionDays,
			}),
		},
	]);

	// ----------------------------------
	// Mutations
	const exportCsv = useMutation(() => ({
		mutationFn: () =>
			request({
				url: `${EXPORT_PATH}?days=${days()}`,
				parse: parseExport,
				displayErrorToast: true,
			}),
		onSuccess: (data) => {
			//* the byte order mark makes spreadsheets read the file as UTF-8
			const url = URL.createObjectURL(
				new Blob([`﻿${data.csv}`], { type: "text/csv;charset=utf-8" }),
			);
			const link = document.createElement("a");
			link.href = url;
			link.download = data.fileName;
			link.click();
			//* some browsers cancel the download if the URL goes before it starts
			window.setTimeout(() => URL.revokeObjectURL(url));
		},
	}));

	// ----------------------------------
	// Render
	return (
		<DocumentSidebarSection
			title={t("plugin.cookies.export.title")}
			icon={<TbOutlineTableExport size={12} />}
			preferenceKey={props.preferenceKey}
		>
			<p class="mb-3 text-xs text-muted">
				{t("plugin.cookies.export.description")}
			</p>
			<Select
				id="cookies-export-period"
				name="period"
				label={t("plugin.cookies.export.period")}
				size="sm"
				value={days()}
				onChange={(value) => {
					if (typeof value === "number") setDays(value);
				}}
				options={periods()}
				placeholder={false}
				class="mb-3"
			/>
			<Button
				variant="outline"
				size="sm"
				loading={exportCsv.isPending}
				onClick={() => exportCsv.mutate()}
			>
				{t("plugin.cookies.export.action")}
			</Button>
		</DocumentSidebarSection>
	);
};

export default ExportRecords;
